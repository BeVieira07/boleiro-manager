/* ================= estádio e público (#550) =================
   O estádio vem de core/dados-estadios.mjs, pelo id do clube (fora do save: saves antigos já têm estádio).
   O público de cada jogo é calculado uma vez, antes da partida, só com o estado de antes dela e um sorteio próprio
   (nunca o rnd() da rodada, que mudaria os resultados). Fica em g.pub: o ao vivo mostra e a liga recebe o mesmo número.
   #552: o técnico escolhe o preço do ingresso e reforma o estádio; a bilheteria sai do público (rendaDoJogo). */
import { emReais } from './base.mjs';
import { ESTADIOS } from './dados-estadios.mjs';
import { S, addFin, addNews, clubById, divOf, userClub } from './estado.mjs';
import { clamp, hashStr, money, mulberry32 } from './utils.mjs';

// torcedores num jogo comum: ~3 mil na força 55 (Série D), ~18 mil na 72, ~70 mil na 85 (topo da Europa)
const torcidaDe = c => 3000 * Math.exp(0.105 * ((c?.strength ?? 60) - 55));
export const fotoEstadio = id => (id ? `https://media.api-sports.io/football/venues/${id}.png` : null);
// #563: foto do Wikimedia Commons, só com caminho no formato do Commons (a/ab/Arquivo.jpg); miniatura de 960 px nas grandes
const COMMONS = 'https://upload.wikimedia.org/wikipedia/commons/';
export function fotoCommons([caminho, credito, miniatura] = []) {
  if (!/^[0-9a-f]\/[0-9a-f]{2}\/[^/"'<>\s?#]+$/.test(caminho || '')) return null;
  const arquivo = caminho.split('/')[2];
  return { foto: COMMONS + (miniatura ? `thumb/${caminho}/960px-${arquivo}` : caminho), credito, pagina: `https://commons.wikimedia.org/wiki/File:${arquivo}` };
}

/** {nome, cidade, cap, foto, credito, pagina} do clube (credito e pagina só na foto do Commons). Sem dado, um estádio de reserva
 *  pelo tamanho do clube. */
export function estadioDe(c) {
  const e = ESTADIOS[c?.id];
  if (e) { const cm = fotoCommons(e[4]); return { nome: e[0], cidade: e[1], cap: e[2], foto: cm?.foto ?? fotoEstadio(e[3]), credito: cm?.credito ?? null, pagina: cm?.pagina ?? null } }
  return { nome: `Estádio do ${c?.name ?? 'clube'}`, cidade: '', cap: Math.round(clamp(torcidaDe(c) * 1.6, 3000, 50000) / 500) * 500, foto: null, credito: null, pagina: null };
}

/* ---------- #552: preço do ingresso e reformas ----------
   c.ingresso (sem o campo: normal) muda quanta gente vem e quanto cada um paga. c.estadioNivel (sem o campo: 1, o estádio
   como veio) dá lugares, renda por torcedor (camarotes, bares) e atração de público; custo e manutenção por temporada em
   rodadas de receita do clube, como a base (#490). Sem campo novo obrigatório: saves antigos ficam como antes. */
export const INGRESSOS = {
  popular: { nome: 'Popular', publico: 1.25, preco: 0.7, desc: 'Mais torcida no estádio, menos renda por torcedor.' },
  normal: { nome: 'Normal', publico: 1, preco: 1, desc: 'Equilíbrio entre público e renda.' },
  caro: { nome: 'Caro', publico: 0.75, preco: 1.4, desc: 'Menos torcida; rende mais por torcedor, e muito mais quando o estádio lota mesmo assim.' },
};
export const ingressoDe = c => INGRESSOS[c?.ingresso] || INGRESSOS.normal;
export const NIVEIS_ESTADIO = [
  { nome: 'Original', lugares: 0, renda: 0, atrai: 0, custo: 0, manut: 0 },
  { nome: 'Reformado', lugares: 0.05, renda: 0.08, atrai: 0.03, custo: 4, manut: 0.5 },
  { nome: 'Camarotes', lugares: 0.1, renda: 0.18, atrai: 0.05, custo: 8, manut: 1 },
  { nome: 'Coberto', lugares: 0.18, renda: 0.25, atrai: 0.1, custo: 13, manut: 1.5 },
  { nome: 'Arena moderna', lugares: 0.3, renda: 0.35, atrai: 0.15, custo: 20, manut: 2.5 },
];
export const nivelEstadio = c => clamp(c?.estadioNivel || 1, 1, NIVEIS_ESTADIO.length);
export const regraEstadio = (c, n = nivelEstadio(c)) => NIVEIS_ESTADIO[n - 1];
/** Lugares de hoje, com as reformas. */
export const capacidade = (c, n = nivelEstadio(c)) => Math.round(estadioDe(c).cap * (1 + regraEstadio(c, n).lugares));
export const custoReforma = c => (nivelEstadio(c) >= NIVEIS_ESTADIO.length ? null : emReais(c, NIVEIS_ESTADIO[nivelEstadio(c)].custo));
export const manutencaoEstadio = (c, n = nivelEstadio(c)) => emReais(c, NIVEIS_ESTADIO[n - 1].manut);

/** Regra: o técnico muda o preço do ingresso (vale a partir do próximo jogo em casa). Devolve {erro} ou {ok, msg}. */
export function escolherIngresso(id) {
  if (!Object.hasOwn(INGRESSOS, id)) return { erro: 'Preço de ingresso desconhecido.' };
  const uc = userClub();
  if (ingressoDe(uc) === INGRESSOS[id]) return { erro: 'O ingresso já está nesse preço.' };
  if (id === 'normal') delete uc.ingresso; else uc.ingresso = id;
  return { ok: true, msg: `Ingresso ${INGRESSOS[id].nome.toLowerCase()} a partir do próximo jogo em casa.` };
}
/** Regra: o técnico paga a próxima reforma do estádio, que vale na hora. Devolve {erro} ou {ok, msg}. */
export function reformarEstadio() {
  const uc = userClub(), custo = custoReforma(uc);
  if (custo == null) return { erro: 'O estádio já está no nível máximo.' };
  if (uc.balance < custo) return { erro: `Faltam ${money(custo - uc.balance)} no caixa para a reforma.` };
  const n = nivelEstadio(uc) + 1, r = NIVEIS_ESTADIO[n - 1];
  addFin(`Reforma do estádio (${r.nome})`, -custo, uc); uc.estadioNivel = n;
  addNews(`🏟️ ${uc.name} reformou o estádio (${r.nome}), que passa a ter ${capacidade(uc).toLocaleString('pt-BR')} lugares.`, uc.id);
  return { ok: true, msg: `Estádio reformado: ${r.nome}. Manutenção de ${money(manutencaoEstadio(uc))} por temporada, cobrada na virada.` };
}
/** Virada de temporada: cada clube paga a manutenção das reformas que fez. */
export function cobrarManutencaoEstadios() {
  for (const c of S.clubs) { const m = manutencaoEstadio(c); if (m > 0) addFin(`Manutenção do estádio (${regraEstadio(c).nome})`, -m, c) }
}

// peso do tipo de jogo: estadual enche menos; mata-mata e final, mais
const PESO = { liga: 1, estadual: 0.6, mata: 1.3, final: 1.7 };
export function tipoDoJogo(g) {
  if (g.final || /final/i.test(g.copa?.nome || g.playoff || '')) return 'final';
  if (g.copa || g.playoff || g.continental) return 'mata';
  return g.uf ? 'estadual' : 'liga';
}
// pontos por jogo do clube nos últimos n jogos da liga (null sem jogos)
function pontosRecentes(id, n = 5) {
  let pts = 0, j = 0;
  for (let r = Math.min(S.round, S.fixtures?.length ?? 0) - 1; r >= 0 && j < n; r--) {
    const g = S.fixtures[r]?.find(x => x.h === id || x.a === id);
    if (!g || g.hg == null) continue;
    const pro = g.h === id ? g.hg : g.ag, contra = g.h === id ? g.ag : g.hg;
    pts += pro > contra ? 3 : pro === contra ? 1 : 0; j++;
  }
  return j ? pts / j : null;
}

export function classicoLocal(H, A) {
  if (!H || !A) return false;
  const cidade = estadioDe(H).cidade;
  return Boolean(cidade && cidade === estadioDe(A).cidade);
}

/** Público do jogo g ({h, a} e o tipo: copa, playoff, final, uf, continental). Nunca passa da capacidade do mandante.
 *  rodada: só para a prévia de um jogo futuro (o sorteio próprio depende da rodada). */
export function publicoDoJogo(g, H = clubById(g.h), A = clubById(g.a), rodada = S.round) {
  const tipo = tipoDoJogo(g), ppg = pontosRecentes(H.id), cap = capacidade(H);
  const fase = ppg == null ? 1 : 0.8 + 0.4 * ppg / 3; // 0,8 em má fase a 1,2 ganhando tudo
  const adversario = clamp(1 + 0.015 * ((A.strength ?? 60) - (H.strength ?? 60)), 0.85, 1.3);
  const classico = classicoLocal(H, A) ? 1.4 : H.uf && H.uf === A.uf ? 1.1 : 1;
  const sorte = 0.92 + 0.16 * mulberry32(hashStr(`${S.seed}|${S.season}|${rodada}|${g.h}|${g.a}|${tipo}|pub`))();
  const clube = ingressoDe(H).publico * (1 + regraEstadio(H).atrai); // #552: preço do ingresso e reformas
  return clamp(Math.round(torcidaDe(H) * PESO[tipo] * fase * adversario * classico * sorte * clube), Math.min(200, cap), cap);
}

/** #552: bilheteria de um jogo em casa. base = a bilheteria de antes (com o bônus pela posição, quando houver). Vezes o
 *  público sobre o esperado para um jogo desse tipo com ingresso normal e estádio original (assim a média da temporada
 *  fica igual à de antes), vezes o preço do ingresso e a renda das reformas. Jogo sem público (de antes da #550): a base. */
export function rendaDoJogo(H, g, base) {
  if (!g?.pub) return Math.max(0, base);
  const esperado = Math.max(1, Math.min(estadioDe(H).cap, torcidaDe(H) * PESO[tipoDoJogo(g)]));
  return Math.max(0, base) * g.pub / esperado * AJUSTE_RENDA * ingressoDe(H).preco * (1 + regraEstadio(H).renda);
}
// média de público ÷ esperado com ingresso normal (fase, adversário, clássico e lotação), medida numa temporada simulada
const AJUSTE_RENDA = 0.99;

/* #553: mando de campo pelo público. 1 = a vantagem de sempre (chances × 1,12 em casa e × 0,9 fora); estádio vazio dá metade
   dela e um bem cheio até 1,5 vez, comparado com o normal da divisão: na Premier League quase todo estádio lota, na Série D
   quase nenhum. Assim a média do fator fica perto de 1 em cada liga e a calibração de gols não muda.
   Jogo sem público (de fora, ou de antes da #550): 1. */
// ocupação de um jogo comum nos estádios da divisão (torcida ÷ lugares originais, até 1), na média dos clubes
export function ocupacaoDaDivisao(d) {
  const cs = S.clubs.filter(c => divOf(c) === d);
  return cs.length ? cs.reduce((s, c) => s + Math.min(1, torcidaDe(c) / estadioDe(c).cap), 0) / cs.length : 0.45;
}
export const fatorCasa = (g, H = clubById(g?.h)) => (g?.pub && H ? clamp(0.5 + 0.5 * g.pub / capacidade(H) / (ocupacaoDaDivisao(divOf(H)) || 1), 0.5, 1.5) : 1); // || 1: clube só de copa (#578), sem divisão no jogo
