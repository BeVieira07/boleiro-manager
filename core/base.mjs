/* ================= categorias de base e potencial (#50) =================
   p.pot = potencial: até onde a idade e a forma levam o overall (nunca menor que o overall de quando foi calculado).
   A tela mostra o potencial só como faixa (estrelas), nunca o número.
   c.base = jovens da base (sub-20) de um clube com técnico, fora do elenco principal (não entram em P, na folha nem no mercado).
   Todo ano a base cresce, quem passa da idade é dispensado e chegam jovens novos. Os clubes da IA continuam usando ensureSquad. */
import { CONTRATO_NOVO } from './contratos.mjs';
import { fakePlayer, refreshEconomics, valueOf } from './dados.mjs';
import { clubesEuropa } from './europa.mjs';
import { P, S, addFin, addNews, bilheteriaBase, clubById, ehHumano, tec, tecnicos, tvQuota, userClub } from './estado.mjs';
import { numeroLivre, POSD, sorteiaPosD } from './posicoes.mjs';
import { clamp, hashStr, money, mulberry32, pick, ri, rnd } from './utils.mjs';

export const BASE_IDADE_MAX = 20, BASE_NOVOS = 4, BASE_MAX = 12, CRAQUE_RARO = 0.06, ELENCO_MAX = 32;
// #520: elenco do técnico de 16 a 40, sem mínimo por posição; clubes da IA até 32 (posições completadas por ensureSquad)
export const ELENCO_MIN = 16, ELENCO_MAX_TECNICO = 40;
export const elencoMax = c => (ehHumano(c) ? ELENCO_MAX_TECNICO : ELENCO_MAX);
// margem de crescimento por idade: [até a idade, mínimo, máximo]
const MARGEM = [[19, 5, 14], [21, 3, 10], [23, 2, 7], [26, 1, 4], [99, 0, 2]];
/** Potencial de um jogador que ainda não tem: sorteio fixo por jogador, a partir da idade e do overall. */
export function potInicial(p) {
  const r = mulberry32(hashStr(p.id + '|pot')), [, a, b] = MARGEM.find(m => (p.age || 25) <= m[0]);
  return clamp(p.ovr + ri(a, b, r), p.ovr, 95);
}
export function darPotencial(clubs) { for (const c of clubs) for (const p of [...c.players, ...(c.base || [])]) if (p.pot == null) p.pot = potInicial(p) }
/** Teto do overall para a evolução (idade e forma). Sem potencial (estado de antes da #50): sem teto. */
export const tetoOvr = p => (p.pot == null ? 95 : Math.max(p.pot, 40));
/** Faixa do potencial, de 1 a 5 estrelas. */
export const estrelasPot = p => clamp(Math.ceil(((p.pot ?? p.ovr) - 55) / 8), 1, 5);

/* ---------- investimento nas categorias de base (#490) ----------
   c.baseNivel = 1 a 5 (sem o campo: 1, o comportamento de antes). Cada nível: jovens por temporada, chance de craque,
   pontos a mais no potencial, crescimento na virada [mín, máx], custo para chegar nele e manutenção por temporada.
   Custo e manutenção em rodadas de receita do clube (cota de TV + meia bilheteria), para pesar igual em clube grande e pequeno. */
export const NIVEIS_BASE = [
  { novos: BASE_NOVOS, craque: CRAQUE_RARO, pot: 0, cresce: [1, 4], custo: 0, manut: 0 },
  { novos: 4, craque: 0.08, pot: 1, cresce: [1, 4], custo: 3, manut: 0.5 },
  { novos: 5, craque: 0.10, pot: 2, cresce: [1, 5], custo: 6, manut: 1 },
  { novos: 5, craque: 0.12, pot: 3, cresce: [2, 5], custo: 10, manut: 2 },
  { novos: 6, craque: 0.15, pot: 4, cresce: [2, 5], custo: 16, manut: 3 },
];
export const nivelBase = c => clamp(c?.baseNivel || 1, 1, NIVEIS_BASE.length);
export const regraBase = c => NIVEIS_BASE[nivelBase(c) - 1];
const receitaDaRodada = c => tvQuota(c) + bilheteriaBase(c) / 2;
export const emReais = (c, rodadas) => Math.round(receitaDaRodada(c) * rodadas * 100) / 100;
/** Quanto custa subir ao próximo nível (null no máximo). */
export const custoProximoNivel = c => nivelBase(c) >= NIVEIS_BASE.length ? null : emReais(c, NIVEIS_BASE[nivelBase(c)].custo);
export const manutencaoBase = (c, nivel = nivelBase(c)) => emReais(c, NIVEIS_BASE[nivel - 1].manut);
/** Regra: o técnico investe na base e sobe um nível. Devolve {erro} ou {ok, msg}. */
export function investirBase() {
  const uc = userClub(), custo = custoProximoNivel(uc);
  if (custo == null) return { erro: 'A base já está no nível máximo.' };
  if (uc.balance < custo) return { erro: `Faltam ${money(custo - uc.balance)} no caixa para investir na base.` };
  const n = nivelBase(uc) + 1;
  addFin(`Investimento na base (nível ${n})`, -custo, uc); uc.baseNivel = n;
  addNews(`🏗️ ${uc.name} investiu ${money(custo)} nas categorias de base, que chegam ao nível ${n}.`, uc.id);
  return { ok: true, msg: `Base no nível ${n}. Manutenção: ${money(manutencaoBase(uc))} por temporada.` };
}

/* ---------- região de captação dos olheiros (#491) ----------
   c.baseRegiao: de onde vêm os jovens da virada. pos: quantas fichas de cada posição no sorteio (sem pos: o de antes),
   pot: pontos a mais no potencial, craque: chance a mais de craque. Fora do Brasil, só com a base no nível REGIAO_FORA_NIVEL.
   Trocar custa meia rodada de receita (uma no exterior) e só uma vez por temporada. */
export const REGIAO_FORA_NIVEL = 4;
export const REGIOES_BASE = {
  brasil: { nome: 'Todo o Brasil', desc: 'Equilibrado' },
  sudeste: { nome: 'Sudeste', desc: 'Mais meias', pos: 'GDDMMMA' },
  nordeste: { nome: 'Nordeste', desc: 'Mais atacantes', pos: 'GDMMAAA' },
  sul: { nome: 'Sul', desc: 'Mais goleiros e defensores', pos: 'GGDDDMMA' },
  norte: { nome: 'Norte e Centro-Oeste', desc: 'Mais chance de craque', craque: 0.05 },
  argentina: { nome: 'Argentina', desc: 'Meias e atacantes, mais potencial', pos: 'GDDMMMAA', pot: 1, fora: true },
  uruguai: { nome: 'Uruguai', desc: 'Defensores, mais potencial', pos: 'GDDDMMA', pot: 1, fora: true },
  africa: { nome: 'África', desc: 'Atacantes, mais potencial', pos: 'GDDMMAAA', pot: 1, fora: true },
};
export const regiaoBase = c => REGIOES_BASE[c?.baseRegiao] || REGIOES_BASE.brasil;
export const custoRegiao = (c, id) => emReais(c, REGIOES_BASE[id]?.fora ? 1 : 0.5);
/** Regra: o técnico manda os olheiros para outra região. Devolve {erro} ou {ok, msg}. */
export function escolherRegiaoBase(id) {
  const uc = userClub(), rg = REGIOES_BASE[id];
  if (!Object.hasOwn(REGIOES_BASE, id)) return { erro: 'Região desconhecida.' };
  if (regiaoBase(uc) === rg) return { erro: 'Os olheiros já estão nessa região.' };
  if (rg.fora && nivelBase(uc) < REGIAO_FORA_NIVEL) return { erro: `Captação no exterior só com a base no nível ${REGIAO_FORA_NIVEL}.` };
  if (uc.baseRegiaoEm === S.season) return { erro: 'Você já mudou a região nesta temporada.' };
  const custo = custoRegiao(uc, id);
  if (uc.balance < custo) return { erro: `Faltam ${money(custo - uc.balance)} no caixa para mudar a região.` };
  addFin(`Olheiros: captação em ${rg.nome}`, -custo, uc); uc.baseRegiao = id; uc.baseRegiaoEm = S.season;
  addNews(`🔭 Os olheiros do ${uc.name} agora buscam jovens em ${rg.nome}.`, uc.id);
  return { ok: true, msg: `Os jovens da próxima virada vêm de ${rg.nome}.` };
}

const POS_BASE = ['G', 'D', 'D', 'M', 'M', 'A'];
/** Um jovem novo da base: fraco hoje, com potencial ligado à força do clube, ao nível da base e à região e, raramente, de craque. */
export function novoJovem(c, k, r = rnd) {
  const nv = regraBase(c), rg = regiaoBase(c);
  const p = fakePlayer({ id: c.id, players: c.base || [] }, k, pick(rg.pos ? [...rg.pos] : POS_BASE, r), r, [16, 18]), pot = nv.pot + (rg.pot || 0);
  p.id = 'b' + p.id; // não se confunde com os gerados por ensureSquad
  p.ovr = clamp(c.strength - 16 + ri(-4, 6, r), 40, 80);
  p.pot = r() < nv.craque + (rg.craque || 0) ? clamp(c.strength + ri(8, 14, r) + pot, p.ovr + 8, 95) : clamp(p.ovr + ri(5, 14, r) + pot, p.ovr, Math.min(95, c.strength + 6 + pot));
  p.faixa = faixaInicial(p, c); // #492
  p.goals = 0; p.listed = false; p.contrato = CONTRATO_NOVO; refreshEconomics(p); p.clubId = c.id;
  return p;
}
/** Chegam jovens novos à base (até BASE_MAX). r: gerador (padrão: o sorteio do jogo). */
export function gerarBase(c, r = rnd) {
  if (!c.base) c.base = [];
  let k = 500 + (S ? S.season % 100 : 0) * 10 + c.base.length;
  for (let n = 0; n < regraBase(c).novos && c.base.length < BASE_MAX; n++) c.base.push(novoJovem(c, k++, r));
}
/** Virada de temporada (depois da idade do elenco): a base dos clubes com técnico envelhece, evolui até o potencial,
 *  dispensa quem passou de BASE_IDADE_MAX e recebe jovens novos. Clube que perdeu o técnico fica sem base. */
export function virarBase() {
  for (const c of S.clubs) {
    if (!ehHumano(c)) { delete c.base; continue }
    const fica = [], [a, b] = regraBase(c).cresce, manut = manutencaoBase(c);
    if (manut > 0) addFin(`Manutenção da base (nível ${nivelBase(c)})`, -manut, c); // #490
    for (const p of c.base || []) {
      p.age++; p.ovr = Math.min(tetoOvr(p), p.ovr + treinar(p, c, ri(a, b))); refreshEconomics(p); estreitar(p, c);
      if (p.age === IDADE_PROFISSIONAL && !p.salarioPro && !p.pedido) pedirContrato(p, c); // #499
      if (p.age > BASE_IDADE_MAX) addNews(`🚪 ${p.name} passou da idade da base e foi dispensado.`, c.id); else fica.push(p);
    }
    c.base = fica; gerarBase(c);
    addNews(`🌱 Novos jovens chegaram à base. Veja na aba Base.`, c.id);
  }
}
/** Base no começo do jogo (ou num save antigo): sorteio fixo por clube e temporada. */
// ids que já são de alguém no jogo. Lê de S, não de P: nas migrações o índice ainda não foi refeito.
const idsEmUso = () => new Set([
  ...S.clubs.flatMap(c => [...c.players, ...(c.base || [])]),
  ...Object.values(S.continentais?.estrangeiros || {}).flatMap(c => c.players),
  ...Object.values(S.europa?.chegadas || {}).flat(),
].map(p => p.id));
/** Garante a base de um clube (#414): sorteio fixo, sem gastar o da rodada. Quem já tem base não ganha jovens a mais.
 *  O sorteio se repete na mesma temporada: se a base foi apagada (ligas de antes da #414), quem já saiu dela (promovido
 *  ou vendido, e por isso ainda no jogo) não volta nem é substituído. */
export function garantirBase(c) {
  if (!c || c.base) return;
  const usados = idsEmUso();
  gerarBase(c, mulberry32(hashStr(c.id + '|base|' + S.season)));
  c.base = c.base.filter(p => !usados.has(p.id));
}
export function criarBases() { for (const t of tecnicos()) garantirBase(clubById(t.clubId)) }
export function migrarBase(s) { darPotencial(s.clubs); criarBases() }

/* ---------- potencial revelado aos poucos (#492) ----------
   p.faixa = [mín, máx] em estrelas enquanto o potencial do jovem da base não foi revelado; sempre contém estrelasPot(p).
   Chega com 2 estrelas de largura (1 com a base no nível 5), estreita 1 por virada (2 a partir do nível 4) e some ao sair
   da base. Sem o campo: revelado (saves antigos). Sorteio fixo pelo id, sem gastar o do jogo. */
export function faixaInicial(p, c) {
  const real = estrelasPot(p), w = nivelBase(c) >= 5 ? 1 : 2, r = mulberry32(hashStr(p.id + '|faixa'));
  let lo = Math.max(1, real - ri(0, w, r)), hi = lo + w;
  if (hi > 5) { lo -= hi - 5; hi = 5 }
  return [lo, hi];
}
/** A faixa que o técnico vê: [mín, máx] (iguais quando revelado). */
export const faixaPot = p => p.faixa || [estrelasPot(p), estrelasPot(p)];
function estreitar(p, c) {
  if (!p.faixa) return;
  const real = estrelasPot(p); let [lo, hi] = p.faixa;
  for (let k = nivelBase(c) >= 4 ? 2 : 1; k > 0 && lo < hi; k--) {
    const sobeLo = real - lo > hi - real || (real - lo === hi - real && hashStr(p.id + '|' + lo + hi) % 2);
    if (sobeLo) lo++; else hi--;
  }
  if (lo < hi) p.faixa = [lo, hi]; else delete p.faixa;
}

/* ---------- craque revelado (#497) ----------
   Quando um jogador formado no clube de um técnico (p.formadoEm, #496) passa de um patamar de overall, sai uma notícia e a
   carreira do técnico guarda a revelação (t.carreira.revelacoes). p.revelado = o maior patamar já noticiado. */
export const PATAMARES_REVELACAO = [75, 80, 85];
export function checarRevelacoes() {
  for (const t of tecnicos()) {
    if (t.demitido) continue;
    for (const c of S.clubs) for (const p of c.players) {
      if (p.formadoEm !== t.clubId) continue;
      const pat = PATAMARES_REVELACAO.filter(x => p.ovr >= x).pop();
      if (!pat || pat <= (p.revelado || 0)) continue;
      p.revelado = pat;
      addNews(`🌟 Revelação: ${p.name}, cria do ${clubById(t.clubId).name}, chegou a ${p.ovr} de overall!`, t.clubId);
      ((t.carreira ??= {}).revelacoes ??= []).push({ nome: p.name, clube: t.clubId, s: S.season, ovr: p.ovr });
    }
  }
}

/* ---------- propostas por jovens da base (#498) ----------
   Clubes maiores (da IA no país, força 3+ acima, e europeus de força igual ou maior) mandam propostas pelos jovens de 4 ou 5
   estrelas reais da base (os olheiros deles sabem), às vezes acima do valor. Sorteio próprio (semente do jogo, temporada,
   rodada e técnico), sem gastar o da rodada. A proposta ({base: true}) é aceita ou recusada como as do elenco. */
export const CHANCE_PROPOSTA_BASE = 0.05;
export function propostasPelaBase(t, uc, marca = '') {
  const r = mulberry32(hashStr(`${S.seed}|${S.season}|${S.round}|${marca}|base|${t.id}`));
  const grandes = [...S.clubs.filter(c => !ehHumano(c) && c.strength >= uc.strength + 3), ...clubesEuropa().filter(c => c.strength >= uc.strength)];
  for (const p of uc.base || []) {
    if (estrelasPot(p) < 4 || t.offers.some(o => o.pid === p.id) || r() >= CHANCE_PROPOSTA_BASE) continue;
    const valor = Math.round(Math.max(0.1, valueOf(p)) * (1 + r() * 0.8) * 100) / 100;
    const quer = grandes.filter(c => c.balance >= valor && c.players.length < ELENCO_MAX), quem = quer[Math.floor(r() * quer.length)];
    if (!quem) continue;
    t.offers.push({ id: `ob${S.season}_${S.round}_${marca}${p.id}`, pid: p.id, from: quem.id, amount: valor, until: S.round + 3, base: true });
    addNews(`🔎 ${quem.name} quer ${p.name}, da base, e ofereceu ${money(valor)}. Responda no painel do clube.`, uc.id);
  }
}
/** O jogador de uma proposta: da base (proposta da #498) ou do elenco. */
export const jogadorDaOferta = (o, t = tec()) => o.base ? (clubById(t.clubId)?.base || []).find(p => p.id === o.pid) : P[o.pid];

/* ---------- primeiro contrato profissional (#499) ----------
   Na virada em que faz IDADE_PROFISSIONAL anos, o jovem da base pede o primeiro contrato (p.pedido = {salario, ate}); o mais
   promissor pede mais. O técnico tem até a rodada PRAZO_PEDIDO da temporada nova para assinar (assinarContratoBase): assinado,
   p.salarioPro entra na folha (wageBill) enquanto ele estiver na base. Sem assinar no prazo, ele sai de graça para um clube
   da IA (escolhido por sorteio fixo pelo id, sem gastar o da rodada). */
export const IDADE_PROFISSIONAL = 18, PRAZO_PEDIDO = 10;
function pedirContrato(p, c) {
  const n = estrelasPot(p), salario = Math.round(Math.max(0.005, p.wage) * (n >= 5 ? 2 : n >= 4 ? 1.5 : 1) * 1000) / 1000;
  p.pedido = { salario, ate: { s: S.season + 1, r: PRAZO_PEDIDO } };
  addNews(`✍️ ${p.name}, da base, fez ${p.age} anos e pede o primeiro contrato profissional (${money(salario)} por rodada). Assine até a rodada ${PRAZO_PEDIDO}.`, c.id);
}
/** Regra: assina o primeiro contrato profissional pedido por um jovem da base. Devolve {erro} ou {ok, msg}. */
export function assinarContratoBase(id) {
  const p = daBase(id); if (!p) return NAO;
  if (!p.pedido) return { erro: `${p.name} não está pedindo contrato.` };
  p.salarioPro = p.pedido.salario; p.contrato = CONTRATO_NOVO; delete p.pedido;
  addNews(`✍️ ${p.name} assinou o primeiro contrato profissional (${money(p.salarioPro)} por rodada).`);
  return { ok: true, msg: `${p.name} agora é profissional. O salário entra na folha.` };
}
const venceu = a => S.season > a.s || (S.season === a.s && S.round >= a.r);
/** A cada rodada: quem pediu contrato e não foi atendido no prazo sai de graça. */
export function checarPedidosBase() {
  for (const c of S.clubs) for (const p of [...(c.base || [])]) {
    if (!p.pedido || !venceu(p.pedido.ate)) continue;
    const vagas = S.clubs.filter(x => !ehHumano(x) && x.players.length < ELENCO_MAX); if (!vagas.length) continue;
    const b = vagas[hashStr(p.id + '|sai|' + S.season) % vagas.length];
    c.base = c.base.filter(x => x !== p); delete p.pedido; delete p.faixa; p.formadoEm = c.id;
    p.number = numeroLivre(b, p); b.players.push(p); p.clubId = b.id; P[p.id] = p; refreshEconomics(p);
    addNews(`🚪 ${p.name} não recebeu o contrato profissional e saiu de graça da base para o ${b.name}.`, c.id);
  }
}

const daBase = id => (userClub().base || []).find(p => p.id === id);
const NAO = { erro: 'Jogador da base não encontrado.' };

/* ---------- foco de treino (#493) ----------
   p.foco: no que o jovem da base treina. Foco da própria posição: +1 no crescimento da virada. Foco de outra posição
   (só entre defesa, meio e ataque; goleiro só treina como goleiro): cresce 1 a menos, mas a cada virada tem FOCO_TROCA
   de chance (sorteio fixo pelo id e pela temporada, sem gastar o do jogo) de passar a jogar na posição do foco. */
export const FOCO_TROCA = 0.4;
export const FOCOS_BASE = {
  goleiro: { nome: 'Goleiro', pos: 'G' }, defesa: { nome: 'Defesa', pos: 'D' },
  criacao: { nome: 'Passe e criação', pos: 'M' }, finalizacao: { nome: 'Finalização', pos: 'A' },
};
export const focoPermitido = (p, f) => Object.hasOwn(FOCOS_BASE, f) && (FOCOS_BASE[f].pos === 'G') === (p.pos === 'G');
/** Regra: escolhe o foco de treino de um jovem da base (foco vazio: sem foco). Devolve {erro} ou {ok, msg}. */
export function escolherFocoBase(id, foco) {
  const p = daBase(id); if (!p) return NAO;
  if (!foco) { delete p.foco; return { ok: true, msg: `${p.name} treina sem foco.` } }
  if (!focoPermitido(p, foco)) return { erro: 'Goleiro só treina como goleiro, e jogador de linha não treina no gol.' };
  p.foco = foco;
  return { ok: true, msg: `${p.name} agora treina ${FOCOS_BASE[foco].nome.toLowerCase()}.` };
}
// o crescimento d da virada, com o foco; pode mudar a posição do jovem
function treinar(p, c, d) {
  const f = FOCOS_BASE[p.foco]; if (!f) return d;
  if (f.pos === p.pos) return d + 1;
  if (mulberry32(hashStr(p.id + '|foco|' + S.season))() < FOCO_TROCA) {
    p.pos = f.pos; p.pd = sorteiaPosD(f.pos, mulberry32(hashStr(p.id + '|pd|' + S.season)));
    addNews(`🔁 ${p.name}, da base, passou a jogar como ${POSD[p.pd].nome} pelo treino.`, c.id);
  }
  return Math.max(0, d - 1);
}
/** Regra: promove um jovem da base ao elenco principal. Devolve {erro} ou {ok, msg}. */
export function promoverDaBase(id) {
  const uc = userClub(), p = daBase(id); if (!p) return NAO;
  if (uc.players.length >= elencoMax(uc)) return { erro: `Seu elenco já tem ${elencoMax(uc)} jogadores. Venda alguém antes.` };
  uc.base = uc.base.filter(x => x !== p); delete p.faixa; delete p.pedido; p.formadoEm = uc.id; p.number = numeroLivre(uc, p); uc.players.push(p); P[p.id] = p; // #496
  addNews(`⬆️ ${p.name} (${POSD[p.pd].nome}, ${p.age} anos) foi promovido da base.`);
  return { ok: true, msg: `${p.name} agora faz parte do elenco principal.` };
}
export const valorVendaBase = p => Math.round(Math.max(0.1, valueOf(p)) * 0.5 * 100) / 100;
/** Regra: vende um jovem da base (metade do valor de mercado). Ele vai para o elenco de um clube da IA. Devolve {erro} ou {ok, msg}. */
export function venderDaBase(id) {
  const uc = userClub(), p = daBase(id); if (!p) return NAO;
  const vagas = S.clubs.filter(c => !ehHumano(c) && c.players.length < ELENCO_MAX); if (!vagas.length) return { erro: 'Nenhum clube tem vaga para ele agora.' };
  const b = pick(vagas), v = valorVendaBase(p);
  uc.base = uc.base.filter(x => x !== p); delete p.faixa; p.formadoEm = uc.id; p.number = numeroLivre(b, p); b.players.push(p); p.clubId = b.id; P[p.id] = p;
  addFin(`Venda de ${p.name} (base, ${b.name})`, v);
  addNews(`💰 ${p.name}, da base, vendido ao ${b.name} por ${money(v)}.`);
  return { ok: true, msg: `${p.name} vendido ao ${b.name} por ${money(v)}.` };
}
