/* ================= olheiros da base (#531) =================
   c.olheiros = [{id, nome, n, pos, liga, fim, faltam}]: até OLHEIROS_MAX por clube de técnico. n = estrelas (1 a 5), pos =
   ['geral'] ou posições ('G','D','M','A'), liga = id de ligasOlheiro(), fim = {s, r} em que o contrato acaba, faltam = rodadas
   até o próximo relatório. c.relatorio = jovens achados, cada um {id, chave, olheiro, liga, n, pos, nome, idade, ovr, faixa,
   taxa, ate}: SEM o potencial exato (a liga online manda o estado ao navegador); "trazer" recria o jovem pela chave.
   Sorteio próprio (mulberry32 pela chave), sem gastar o do jogo. Save antigo: sem os campos = sem olheiros. */
import { BASE_MAX, emReais, estrelasPot } from './base.mjs';
import { CAMPEONATOS } from './campeonatos.mjs';
import { CONTRATO_NOVO } from './contratos.mjs';
import { fakePlayer, refreshEconomics, valueOf } from './dados.mjs';
import { P, S, addFin, addNews, ehHumano, userClub } from './estado.mjs';
import { clamp, hashStr, money, mulberry32, pick, ri } from './utils.mjs';

export const OLHEIROS_MAX = 3, RELATORIO_A_CADA = 6, RELATORIO_VALIDO = 6, RELATORIO_MAX = 12;
// porTemp: preço por temporada em rodadas de receita; jovens por relatório; potMax: teto em estrelas; largura da faixa
export const NIVEIS_OLHEIRO = [
  { n: 1, nome: 'Iniciante', porTemp: 1, jovens: [1, 2], potMax: 3, largura: 2, craque: 0, alcance: 'Brasil: Séries C e D' },
  { n: 2, nome: 'Regional', porTemp: 2, jovens: [1, 2], potMax: 4, largura: 2, craque: 0, alcance: 'Todo o Brasil' },
  { n: 3, nome: 'Experiente', porTemp: 4, jovens: [2, 3], potMax: 4, largura: 1, craque: 0.02, alcance: 'Brasil e 2ª divisão da Europa' },
  { n: 4, nome: 'Internacional', porTemp: 7, jovens: [2, 3], potMax: 5, largura: 1, craque: 0.04, alcance: 'Todas as ligas' },
  { n: 5, nome: 'Lenda', porTemp: 12, jovens: [3, 4], potMax: 5, largura: 0, craque: 0.08, alcance: 'Todas as ligas, mais chance de craque' },
];
// contrato mais longo sai mais barato por temporada
export const CONTRATOS_OLHEIRO = { 1: 1, 2: 1.8, 3: 2.5 };
export const POS_OLHEIRO = { geral: 'Geral', G: 'Goleiro', D: 'Defesa', M: 'Meio', A: 'Ataque' };
// perfil de cada país: posições mais comuns e o quanto os jovens valem lá fora
const PERFIL = {
  Brasil: { pos: 'GDDMMAA', taxa: [1, 0.7, 0.5, 0.3], pot: [2, 1, 0, -1] },
  Inglaterra: { pos: 'GDDDMMA', taxa: [1.6, 1], pot: [4, 2] },
  Espanha: { pos: 'GDMMMMA', taxa: [1.5, 1], pot: [4, 2] },
  'Itália': { pos: 'GGDDDMA', taxa: [1.4, 0.9], pot: [4, 2] },
  'França': { pos: 'GDMMAAA', taxa: [1.4, 0.9], pot: [4, 2], craque: 0.03 },
  Portugal: { pos: 'GDDMMAA', taxa: [1.1, 0.7], pot: [4, 2] },
};
/** As ligas que um olheiro pode observar: as do jogo (Séries A a D e as europeias de CAMPEONATOS). div 1 = a principal. */
// montada na primeira chamada: na carga, CAMPEONATOS ainda pode não existir (ciclo de imports)
let ligas;
export const ligasOlheiro = () => ligas ??= [
  ...['A', 'B', 'C', 'D'].map((id, i) => ({ id, nome: `Brasileirão Série ${id}`, pais: 'Brasil', div: i + 1 })),
  ...Object.entries(CAMPEONATOS).flatMap(([pais, ligas]) => Object.entries(ligas).map(([id, l], i) => ({ id, nome: l.nome, pais, div: i + 1 }))),
];
export const ligaOlheiro = id => ligasOlheiro().find(l => l.id === id);
/** O olheiro de n estrelas alcança a liga? */
export function alcanca(n, liga) {
  if (n >= 4) return true;
  if (liga.pais === 'Brasil') return n >= 2 || liga.div >= 3;
  return n === 3 && liga.div === 2;
}
export const precoOlheiro = (c, n, temporadas) => emReais(c, NIVEIS_OLHEIRO[n - 1].porTemp * CONTRATOS_OLHEIRO[temporadas]);
const venceu = a => S.season > a.s || (S.season === a.s && S.round >= a.r);
const NOMES = ['Marcos Teixeira', 'Júlio Andrade', 'Rafael Couto', 'Sérgio Paiva', 'André Lobo', 'Cláudio Reis', 'Paulo Viana',
  'Renato Brito', 'Hélio Matos', 'Fábio Prates', 'Nuno Seixas', 'Jorge Amaral'];

/** Regra: contrata um olheiro. a = {n, temporadas, pos, liga}; tudo conferido (vem do navegador). Devolve {erro} ou {ok, msg}. */
export function contratarOlheiro(a = {}, c = userClub()) {
  const n = Number(a.n), t = Number(a.temporadas), liga = ligaOlheiro(String(a.liga));
  if (!Number.isInteger(n) || n < 1 || n > 5) return { erro: 'Nível de olheiro inválido.' };
  if (!Object.hasOwn(CONTRATOS_OLHEIRO, t)) return { erro: 'O contrato é de 1, 2 ou 3 temporadas.' };
  const pos = Array.isArray(a.pos) ? [...new Set(a.pos.map(String))] : [];
  if (!pos.length || !pos.every(p => Object.hasOwn(POS_OLHEIRO, p)) || (pos.includes('geral') && pos.length > 1)) return { erro: 'Escolha Geral ou as posições.' };
  if (!liga) return { erro: 'Liga desconhecida.' };
  if (!alcanca(n, liga)) return { erro: `Um olheiro de ${n} estrela${n > 1 ? 's' : ''} não alcança a ${liga.nome}.` };
  const lista = c.olheiros || [];
  if (lista.length >= OLHEIROS_MAX) return { erro: `Você já tem ${OLHEIROS_MAX} olheiros.` };
  const custo = precoOlheiro(c, n, t);
  if (c.balance < custo) return { erro: `Faltam ${money(custo - c.balance)} no caixa para contratar.` };
  const id = 'o' + hashStr(`${c.id}|${S.season}|${S.round}|${lista.length}|${n}|${liga.id}`).toString(36);
  const usados = new Set(lista.map(o => o.nome));
  const nome = NOMES.map((_, i) => NOMES[(hashStr(id) + i) % NOMES.length]).find(x => !usados.has(x)) || NOMES[0];
  addFin(`Olheiro de ${n} estrela${n > 1 ? 's' : ''} (${t} temporada${t > 1 ? 's' : ''})`, -custo, c);
  c.olheiros = [...lista, { id, nome, n, pos, liga: liga.id, fim: { s: S.season + t, r: S.round }, faltam: RELATORIO_A_CADA }];
  addNews(`🔭 ${nome} (${n}★) começou a observar a ${liga.nome}. Primeiro relatório em ${RELATORIO_A_CADA} rodadas.`, c.id);
  return { ok: true, msg: `${nome} contratado por ${money(custo)}. Ele observa a ${liga.nome}.` };
}

/* um jovem achado: tudo sai da chave e dos dados guardados no relatório, então "trazer" recria o mesmo jogador */
function jovem(e) {
  const r = mulberry32(hashStr(e.chave)), liga = ligaOlheiro(e.liga), perfil = PERFIL[liga.pais], nv = NIVEIS_OLHEIRO[e.n - 1];
  const pos = pick(e.pos.includes('geral') ? [...perfil.pos] : e.pos, r);
  const p = fakePlayer({ id: 'olh', players: [] }, 0, pos, r, [15, 17]);
  p.id = 'o' + hashStr(e.chave).toString(36) + e.chave.length.toString(36);
  const bonus = perfil.pot[liga.div - 1] ?? 0, teto = 55 + 8 * nv.potMax;
  p.ovr = clamp(46 + bonus * 2 + ri(-6, 8, r), 40, 72);
  const craque = r() < nv.craque + (perfil.craque || 0);
  p.pot = clamp(craque ? 80 + ri(2, 12, r) : p.ovr + ri(6, 16, r) + bonus, p.ovr + 4, teto);
  p.goals = 0; p.listed = false; p.contrato = CONTRATO_NOVO; refreshEconomics(p);
  return p;
}
function faixa(pot, largura, chave) {
  const real = estrelasPot({ pot }); if (!largura) return null;
  let lo = Math.max(1, real - ri(0, largura, mulberry32(hashStr(chave + '|faixa')))), hi = lo + largura;
  if (hi > 5) { lo -= hi - 5; hi = 5 }
  return [lo, hi];
}
/** O relatório de um olheiro: de jovens[0] a jovens[1] jovens da liga dele, sem o potencial exato. */
export function relatorioDoOlheiro(c, o) {
  const nv = NIVEIS_OLHEIRO[o.n - 1], liga = ligaOlheiro(o.liga);
  const base = `${c.id}|${o.id}|${S.season}|${S.round}`, quantos = ri(nv.jovens[0], nv.jovens[1], mulberry32(hashStr(base)));
  const mult = PERFIL[liga.pais].taxa[liga.div - 1] ?? 0.5;
  return Array.from({ length: quantos }, (_, i) => {
    const e = { chave: `${base}|${i}`, olheiro: o.nome, liga: o.liga, n: o.n, pos: o.pos };
    const p = jovem(e);
    const f = faixa(p.pot, nv.largura, e.chave) || (s => [s, s])(estrelasPot(p));
    return { ...e, id: p.id, nome: p.name, idade: p.age, posicao: p.pos, pd: p.pd, ovr: p.ovr, faixa: f,
      taxa: Math.round(Math.max(0.05, valueOf(p)) * mult * 100) / 100, ate: { s: S.season, r: S.round + RELATORIO_VALIDO } };
  });
}

/** A cada rodada (concluirRodada): olheiros trabalham, contratos e relatórios vencem. Clube sem técnico perde os olheiros. */
export function rodadaOlheiros() {
  for (const c of S.clubs) {
    if (!c.olheiros && !c.relatorio) continue;
    if (!ehHumano(c)) { delete c.olheiros; delete c.relatorio; continue }
    if (c.relatorio) c.relatorio = c.relatorio.filter(e => !venceu(e.ate));
    const ficam = [];
    for (const o of c.olheiros || []) {
      if (venceu(o.fim)) { addNews(`🔭 Acabou o contrato do olheiro ${o.nome}.`, c.id); continue }
      ficam.push(o);
      if (--o.faltam > 0) continue;
      o.faltam = RELATORIO_A_CADA;
      const achados = relatorioDoOlheiro(c, o);
      c.relatorio = [...achados, ...(c.relatorio || [])].slice(0, RELATORIO_MAX);
      addNews(`🔭 ${o.nome} mandou o relatório da ${ligaOlheiro(o.liga).nome}: ${achados.length} jove${achados.length > 1 ? 'ns' : 'm'}. Veja na aba Base.`, c.id);
    }
    if (c.olheiros) c.olheiros = ficam;
    if (c.relatorio && !c.relatorio.length) delete c.relatorio;
  }
}

const doRelatorio = (c, id) => (c.relatorio || []).find(e => e.id === id);
/** Regra: traz para a base um jovem do relatório (paga a taxa). Devolve {erro} ou {ok, msg}. */
export function trazerDoRelatorio(id, c = userClub()) {
  const e = doRelatorio(c, String(id)); if (!e) return { erro: 'Jovem não encontrado no relatório.' };
  if ((c.base || []).length >= BASE_MAX) return { erro: `A base está cheia (${BASE_MAX}). Promova, venda ou dispense alguém antes.` };
  if (c.balance < e.taxa) return { erro: `Faltam ${money(e.taxa - c.balance)} no caixa para trazer ${e.nome}.` };
  const p = jovem(e);
  if (P[p.id] || (c.base || []).some(x => x.id === p.id)) return { erro: 'Esse jovem já está no jogo.' };
  if (e.faixa[0] < e.faixa[1]) p.faixa = [...e.faixa];
  p.clubId = c.id;
  c.base = [...(c.base || []), p];
  c.relatorio = c.relatorio.filter(x => x !== e);
  addFin(`Taxa do jovem ${p.name} (olheiro)`, -e.taxa, c);
  return { ok: true, msg: `${p.name} chegou à base.` };
}
/** Regra: tira um jovem do relatório. */
export function dispensarDoRelatorio(id, c = userClub()) {
  const e = doRelatorio(c, String(id)); if (!e) return { erro: 'Jovem não encontrado no relatório.' };
  c.relatorio = c.relatorio.filter(x => x !== e);
  return { ok: true, msg: `${e.nome} saiu do relatório.` };
}
