/* ================= ligas dos outros países (#488) =================
   As ligas que não são do país do save (as europeias dos dados e, num save europeu, as séries do Brasil) jogam turno e
   returno numa simulação à parte: placares, tabela, artilheiros e campeão são calculados na hora, com um sorteio próprio
   fixo pela liga, a temporada e o jogo. Nada vai para o save nem gasta o sorteio do jogo (S.rng), e a liga online não
   precisa da semente secreta (#79). A rodada de cada liga acompanha o andamento da temporada do save.
   A força de cada clube é a dos dados (não muda com as transferências, para o passado não mudar).
   shortcut: sem mata-mata e sem acesso/rebaixamento entre temporadas (as divisões são sempre as dos dados);
   guardar um mapa clube→liga em S se isso for pedido. */
import { BRASIL, regraLiga } from './campeonatos.mjs';
import { S, contarJogo, linhaDaTabela, makeFixtures, rodadasRegulares } from './estado.mjs';
import { chancesDoJogo } from './motor.mjs';
import { POSD } from './posicoes.mjs';
import { hashStr, mulberry32, poisson } from './utils.mjs';

const PESO = { G: 0.02, D: 0.8, M: 2.6, A: 6 }; // como pickScorer
const jogadorEuropa = ([id, name, , pd, ovr]) => ({ id, name, pos: POSD[pd]?.grupo || 'M', ovr });

/** As ligas de fora do país do save: [{id, nome, pais, clubes}]. europa: baseEuropa() ou null; brasil: os clubes
 *  brasileiros dos dados (com division) ou null. */
export function ligasDeFora(europa, brasil) {
  const L = [];
  for (const l of europa?.ligas || []) if (l.pais !== (S.pais || BRASIL) && regraLiga(l.id)) // #577: as ligas só de copa (League One...) não têm tabela
    L.push({ id: l.id, nome: l.nome, pais: l.pais, clubes: europa.clubs.filter(c => c.liga === l.id).map(c => ({ ...c, elenco: c.players.map(jogadorEuropa) })) });
  if (brasil && (S.pais || BRASIL) !== BRASIL) for (const d of [...new Set(brasil.map(c => c.division))].filter(Boolean).sort())
    L.push({ id: 'BR' + d, nome: `Série ${d}`, pais: BRASIL, clubes: brasil.filter(c => c.division === d).map(c => ({ ...c, elenco: c.players })) });
  return L.filter(l => l.clubes.length >= 2);
}

let CACHE = { para: null, mapa: new Map() };
/** A temporada inteira da liga: rodadas de jogos {h, a, hg, ag, gols: [ids dos jogadores]}. Sempre a mesma para o mesmo jogo. */
export function temporadaDeFora(liga) {
  if (CACHE.para !== S) CACHE = { para: S, mapa: new Map() };
  const chave = `${S.season}|${liga.id}`;
  if (CACHE.mapa.has(chave)) return CACHE.mapa.get(chave);
  const r = mulberry32(hashStr(`mundo|${liga.id}|${S.season}|${S.saveId || ''}`));
  const por = Object.fromEntries(liga.clubes.map(c => [c.id, c]));
  const forca = id => { const f = por[id].strength || 60; return { att: f, def: f, mid: f } };
  const autores = (id, n) => {
    const L = por[id].elenco, w = L.map(p => (PESO[p.pos] || 1) * (p.ovr / 70) ** 2), tot = w.reduce((s, x) => s + x, 0);
    return Array.from({ length: tot ? n : 0 }, () => { let x = r() * tot, i = 0; while ((x -= w[i]) > 0 && i < L.length - 1) i++; return L[i].id });
  };
  const rodadas = makeFixtures(liga.clubes.map(c => c.id), r).map(jogos => jogos.map(({ h, a }) => {
    const ch = chancesDoJogo(forca(h), forca(a)), hg = poisson(ch.h, r), ag = poisson(ch.a, r);
    return { h, a, hg, ag, gols: [...autores(h, hg), ...autores(a, ag)] };
  }));
  CACHE.mapa.set(chave, rodadas);
  return rodadas;
}

/** Quantas rodadas a liga já jogou: a mesma fração da temporada do save (toda, com a temporada fechada). */
export function rodadasJogadasDeFora(liga) {
  const total = temporadaDeFora(liga).length, reg = rodadasRegulares();
  if (S.seasonClosed === S.season || !reg) return S.seasonClosed === S.season ? total : 0;
  return Math.min(total, Math.floor(total * Math.min(S.round, reg) / reg));
}
export const jogosDeFora = liga => temporadaDeFora(liga).slice(0, rodadasJogadasDeFora(liga)).flat();

/** Classificação: [{id, J, V, E, D, GP, GC, Pts}], pelos mesmos critérios da tabela do save. */
export function tabelaDeFora(liga) {
  const T = Object.fromEntries(liga.clubes.map(c => [c.id, linhaDaTabela(c.id)])), nome = id => liga.clubes.find(c => c.id === id).name;
  for (const g of jogosDeFora(liga)) contarJogo(T, g.h, g.a, g.hg, g.ag);
  return Object.values(T).sort((x, y) => y.Pts - x.Pts || y.V - x.V || (y.GP - y.GC) - (x.GP - x.GC) || y.GP - x.GP || nome(x.id).localeCompare(nome(y.id)));
}
/** Artilheiros: [{p, clube, gols}], do maior para o menor. */
export function artilheirosDeFora(liga, n = 5) {
  const conta = {};
  for (const g of jogosDeFora(liga)) for (const id of g.gols) conta[id] = (conta[id] || 0) + 1;
  const de = {}; for (const c of liga.clubes) for (const p of c.elenco) de[p.id] = { p, clube: c };
  return Object.entries(conta).filter(([id]) => de[id]).map(([id, gols]) => ({ ...de[id], gols }))
    .sort((a, b) => b.gols - a.gols || b.p.ovr - a.p.ovr).slice(0, n);
}
/** O campeão (o clube), quando a liga já jogou todas as rodadas; senão null. */
export function campeaoDeFora(liga) {
  if (rodadasJogadasDeFora(liga) < temporadaDeFora(liga).length) return null;
  const id = tabelaDeFora(liga)[0].id;
  return liga.clubes.find(c => c.id === id);
}
