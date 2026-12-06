/* ================= Copa do Brasil (#51) e copas nacionais europeias (#578) =================
   Mata-mata com os clubes mais fortes do jogo (potência de 2, no máximo 64; clube com técnico sempre entra). No Brasil, ida e volta
   em todas as fases. Nos países europeus, a copa de verdade simplificada (COPAS): todos os clubes do país, mais os de divisões que
   só jogam a copa (#577: League One e League Two na FA Cup...), jogo único (semifinal em ida e volta onde é assim) e final em
   campo neutro; quando faltam clubes para a potência de 2, os mais fortes folgam na primeira fase (par com a = null).
   S.copa = {temporada, datas, fases, campeao, pernas?, finalNeutra?, convidados?}. datas[k] = rodada da liga em que o jogo k da
   copa é disputado (espalhados pela temporada). pernas[f] = jogos da fase f (sem o campo: 2). fases[f].jogos = [{h, a, ida, volta,
   pen, v}]: ida e volta = {h, a} (gols de cada clube naquele jogo; a ida é na casa de h, a volta e o jogo único na casa de a),
   pen = a disputa de pênaltis (core/penaltis.mjs), v = quem passou. O vencedor do confronto 2i pega o do 2i+1 na fase seguinte,
   então o chaveamento inteiro sai do sorteio da primeira fase. convidados = ids dos clubes de fora de S.clubs nesta copa: clubById
   os encontra (core/estado.mjs), mas eles não entram no save nem nas tabelas.
   Os jogos têm lances e são simulados na rodada da liga. A fase só avança depois de confirmado o placar final.
   Estado de antes da #51 (ou save europeu de antes da #578) não tem S.copa: a copa começa na temporada seguinte. */
import { registrarTitulo } from './carreira.mjs';
import { BRASIL } from './campeonatos.mjs';
import { rendaDoJogo } from './estadio.mjs';
import { S, addFin, addNews, addNewsTodos, bilheteriaBase, clubById, divOf, divisions, ehHumano, rodadasDaDivisao, tecDoClube } from './estado.mjs';
import { clubesEuropa } from './europa.mjs';
import { atualizarForma } from './forma.mjs';
import { creditarGolCopa, noticiaAutores, penaltisDaVolta, placarDaPerna } from './gols-copa.mjs';
import { simulate } from './motor.mjs';
import { nosPenaltis } from './penaltis.mjs';
import { premioPorDivisao } from './premiacoes.mjs';
import { money, mulberry32, semente, shuffle } from './utils.mjs';

/* #578: a copa de cada país. baixo = ligas só de copa que mandam clubes; vagas = quantos deles (sem o campo: até completar 64);
   semi = semifinal em ida e volta; casaDoMenor = jogo único na casa do clube da divisão mais baixa; fases = nome pelo número
   de confrontos, quando difere do padrão. */
export const COPAS = {
  [BRASIL]: { nome: 'Copa do Brasil' },
  Inglaterra: { nome: 'FA Cup', baixo: ['GB3', 'GB4'], fases: { 32: 'Terceira fase', 16: 'Quarta fase', 8: 'Quinta fase' } },
  Espanha: { nome: 'Copa del Rey', baixo: ['ES3'], semi: 2, casaDoMenor: true },
  Itália: { nome: 'Coppa Italia', baixo: ['IT3'], vagas: 4, semi: 2 },
  França: { nome: 'Coupe de France', baixo: ['FR3'] },
  Portugal: { nome: 'Taça de Portugal', baixo: ['PO3'], semi: 2 }
};
const regraCopa = () => COPAS[S?.pais || BRASIL] || COPAS[BRASIL];
export const COPA = COPAS[BRASIL].nome, COPA_MAX = 64;
/** Nome da copa do jogo atual (Copa do Brasil, FA Cup...). */
export const nomeCopa = () => regraCopa().nome;
// pelo número de confrontos da fase: 1 = final, 2 = semifinal...
const NOMES = { 1: 'Final', 2: 'Semifinal', 4: 'Quartas de final', 8: 'Oitavas de final', 16: 'Segunda fase', 32: 'Primeira fase' };
export const nomeFase = f => regraCopa().fases?.[f.jogos.length] || NOMES[f.jogos.length] || 'Fase preliminar';
// premiação por passar de fase, pelo número de confrontos dela (em milhões); a da final é a do título
const PREMIO_COPA = { 1: 1.4, 2: 0.65, 4: 0.38, 8: 0.25, 16: 0.16, 32: 0.11 };
export const premioCopa = (n, div) => premioPorDivisao(PREMIO_COPA[n] ?? 0.08, div);
const confronto = (h, a) => ({ h, a, ida: null, volta: null, pen: null, v: a ? null : h }); // a = null: folga, h passa direto
const pares = ids => Array.from({ length: ids.length / 2 }, (_, i) => confronto(ids[2 * i], ids[2 * i + 1]));
/** Confronto com jogo (não é folga). */
export const temJogo = j => !!(j.h && j.a);
/** Jogos da fase f: 1 (jogo único) ou 2 (ida e volta). */
export const pernasDaFase = f => S.copa?.pernas?.[f] ?? 2;
const inicioDaFase = f => Array.from({ length: f }, (_, i) => pernasDaFase(i)).reduce((s, n) => s + n, 0);
/** Rodadas (da liga, de 0 em diante) da fase f: {ida, volta}; no jogo único, ida = null e volta = a data do jogo. */
export function datasDaFase(f) {
  const k = inicioDaFase(f), n = pernasDaFase(f);
  return { ida: n === 2 ? S.copa.datas[k] : null, volta: S.copa.datas[k + n - 1] };
}

/** Sorteia a copa da temporada (jogo novo e começo de cada temporada). Sem clubes ou rodadas suficientes, não há copa. */
export function criarCopa() {
  if ((S.pais || BRASIL) !== BRASIL) return criarCopaEuropeia();
  const n = 2 ** Math.floor(Math.log2(Math.min(COPA_MAX, S.clubs.length))), fases = Math.log2(n), R = S.fixtures.length;
  if (n < 4 || R < 2 * fases + 1) { S.copa = null; return }
  const fortes = S.clubs.filter(c => !ehHumano(c)).sort((a, b) => b.strength - a.strength || (a.id < b.id ? -1 : 1));
  const ids = shuffle([...S.clubs.filter(ehHumano), ...fortes].slice(0, n).map(c => c.id));
  S.copa = { temporada: S.season, datas: Array.from({ length: 2 * fases }, (_, k) => Math.floor((k + 1) * R / (2 * fases + 1))), fases: [{ jogos: pares(ids) }], campeao: null, gols: {} };
}
// nível do clube para o mando na Espanha: 1ª divisão = 1, 2ª = 2, clube só de copa = 3
const nivel = id => Number(clubById(id)?.division?.slice(2)) || 3;
// Copa del Rey: o jogo único é na casa de a, então a fica com o clube da divisão mais baixa (em todas as fases)
function mandoDoMenor(jogos) {
  if (regraCopa().casaDoMenor) for (const j of jogos) if (temJogo(j) && nivel(j.h) > nivel(j.a)) [j.h, j.a] = [j.a, j.h];
  return jogos;
}
/* #578: a copa de um país europeu. Sorteio próprio (fixo pela temporada), que não mexe no do jogo (S.rng): as rodadas e os testes
   das ligas europeias continuam iguais. As datas vão até o fim da 1ª divisão. */
function criarCopaEuropeia() {
  const regra = regraCopa(), r = mulberry32(semente(S.seed, S.season, 'copa'));
  const ordem = (a, b) => b.strength - a.strength || (a.id < b.id ? -1 : 1);
  const doPais = [...S.clubs].sort(ordem);
  const fora = clubesEuropa().filter(c => regra.baixo?.includes(c.liga)).sort((a, b) => (a.id < b.id ? -1 : 1));
  const convidados = shuffle(fora, r).slice(0, Math.min(fora.length, regra.vagas ?? Math.max(0, COPA_MAX - doPais.length)));
  const todos = [...doPais.filter(ehHumano), ...doPais.filter(c => !ehHumano(c)), ...convidados].slice(0, COPA_MAX);
  const n = 2 ** Math.ceil(Math.log2(todos.length)), fases = Math.log2(n);
  const pernas = Array.from({ length: fases }, (_, f) => f === fases - 2 ? regra.semi ?? 1 : 1);
  const total = pernas.reduce((s, k) => s + k, 0), R = rodadasDaDivisao(divisions()[0]);
  if (n < 4 || R < total + 1) { S.copa = null; return }
  const fortes = [...todos].sort(ordem), folgas = fortes.slice(0, n - todos.length); // quem folga: os mais fortes
  const jogam = shuffle(fortes.slice(folgas.length).map(c => c.id), r);
  const jogos = mandoDoMenor(shuffle([...folgas.map(c => confronto(c.id, null)), ...pares(jogam)], r));
  S.copa = { temporada: S.season, datas: Array.from({ length: total }, (_, k) => Math.floor((k + 1) * R / (total + 1))), pernas,
    finalNeutra: true, convidados: convidados.map(c => c.id), fases: [{ jogos }], campeao: null, gols: {} };
}
/** Jogo k da copa: {fase (índice), volta (bool), unico (bool)}. A rodada da liga dele é S.copa.datas[k]. */
export function jogoDaData(k) {
  let fase = 0, ini = 0;
  while (ini + pernasDaFase(fase) <= k) ini += pernasDaFase(fase++);
  const n = pernasDaFase(fase);
  return { fase, volta: k - ini === n - 1, unico: n === 1 };
}
/** O que a copa tem na rodada r da liga: {fase, volta, unico, nome} ou null. */
export function copaNaRodada(r) {
  const k = S.copa ? S.copa.datas.indexOf(r) : -1; if (k < 0) return null;
  const { fase, volta, unico } = jogoDaData(k), n = S.copa.fases[0].jogos.length / 2 ** fase;
  return { fase, volta, unico, nome: regraCopa().fases?.[n] || NOMES[n] || 'Fase preliminar' };
}
/** " (ida)" / " (volta)" depois do nome da fase; nada no jogo único. */
export const pernaTxt = q => (q.unico ? '' : ` (${q.volta ? 'volta' : 'ida'})`);
/** Total de gols de cada clube no confronto (o que já foi jogado). */
export const agregado = j => ({ h: (j.ida ? j.ida.h : 0) + (j.volta ? j.volta.h : 0), a: (j.ida ? j.ida.a : 0) + (j.volta ? j.volta.a : 0) });

/** Disputa de pênaltis do jogo de volta g, a partir do placar final e de quem terminou em campo (null sem empate). */
export const penaltiDaCopa = (g, rodada) => penaltisDaVolta(g, g.copa.ida, semente(S.seed, S.season, 'copa', rodada, g.a, g.h));

/** Simula a data da copa e devolve os jogos na ordem do chaveamento (sem as folgas). */
export function jogarCopa(r, adiar = false, cansacoNoJogo = true) {
  const quando = copaNaRodada(r), copa = S.copa; if (!quando || copa.campeao) return [];
  const fase = copa.fases[quando.fase]; if (!fase) return [];
  const perna = quando.volta ? 'volta' : 'ida', reais = fase.jogos.filter(temJogo);
  if (reais.every(j => j[perna])) return [];
  if (copa.pendente?.rodada === r) return copa.pendente.jogos;
  const neutro = copa.finalNeutra && reais.length === 1 && quando.volta;
  const jogos = reais.map(j => simulate({
    h: quando.volta ? j.a : j.h, a: quando.volta ? j.h : j.a, ...(neutro && { neutro: true }),
    copa: { ...quando, ida: quando.volta ? { h: j.ida?.a ?? 0, a: j.ida?.h ?? 0 } : null }
  }, { cansacoNoJogo }));
  copa.pendente = { rodada: r, jogos };
  if (!adiar) concluirCopa();
  return jogos;
}

/** Fecha a data uma vez, a partir dos lances que sobraram depois das decisões ao vivo. */
export function concluirCopa() {
  const copa = S.copa, pendente = copa?.pendente;
  if (!pendente) return;
  delete copa.pendente;
  const { rodada, jogos } = pendente, quando = jogos[0].copa, fase = copa.fases[quando.fase];
  const nome = nomeFase(fase), n = fase.jogos.length;
  for (const [i, j] of fase.jogos.filter(temJogo).entries()) { // jogarCopa simulou os confrontos nesta ordem, sem as folgas
    const H = clubById(j.h), A = clubById(j.a);
    const partida = jogos[i], casa = clubById(partida.h);
    partida.autores = { h: [], a: [] };
    for (const e of partida.ev) if (e.t === 'gol') {
      partida.autores[e.side].push(e.pid);
      creditarGolCopa(copa, partida[e.side], { id: e.pid, name: e.name });
    }
    atualizarForma([partida], id => partida.escalacoes[id === partida.h ? 'h' : 'a'].xi.filter(Boolean));
    const jogo = placarDaPerna(partida, quando.volta);
    if (!quando.volta) j.ida = jogo;
    else {
      j.volta = jogo;
      const t = agregado(j);
      j.pen = penaltiDaCopa(partida, rodada);
      j.v = t.h > t.a ? j.h : t.a > t.h ? j.a : j.pen.v;
      partida.copa.pen = j.pen;
    }
    for (const c of [H, A]) {
      const t = tecDoClube(c.id); if (!t) continue;
      const adv = c === H ? A : H, meus = c === H ? jogo.h : jogo.a, dele = c === H ? jogo.a : jogo.h;
      if (c === casa && !partida.neutro) addFin(`Bilheteria ${nomeCopa()} vs ${adv.name}`, Math.round(rendaDoJogo(c, partida, bilheteriaBase(c)) * 100) / 100, c, rodada);
      addNews(`🏆 ${nomeCopa()}, ${nome.toLowerCase()}${pernaTxt(quando)}: ${c.name} ${meus} x ${dele} ${adv.name}.${noticiaAutores(partida)}`, c.id, rodada);
      if (!quando.volta) continue;
      const passou = j.v === c.id, penaltis = nosPenaltis(j.pen, j.v, j.v === j.h ? j.a : j.h);
      if (passou) {
        const premio = premioCopa(n, divOf(c));
        addFin(`${nomeCopa()}: ${n === 1 ? 'título' : 'classificação (' + nome.toLowerCase() + ')'}`, premio, c, rodada);
        addNews(n === 1 ? `🏆 ${c.name} é campeão da ${nomeCopa()}${penaltis}! Premiação: ${money(premio,3)}.` : `✅ ${c.name} passou de fase na ${nomeCopa()}${penaltis}. Premiação: ${money(premio,3)}.`, c.id, rodada);
      } else addNews(`❌ ${c.name} foi eliminado da ${nomeCopa()} pelo ${adv.name}${penaltis}.`, c.id, rodada);
      // diretoria (#11): pesa na confiança desta rodada (atualizarConfianca lê e apaga t.copaFat)
      t.copaFat = passou ? { t: n === 1 ? `Título da ${nomeCopa()}` : `Classificação na ${nomeCopa()}`, v: n === 1 ? 5 : adv.strength > c.strength ? 1.5 : 1 }
        : { t: `Eliminação na ${nomeCopa()}`, v: n === 1 ? -0.3 : adv.strength + 3 <= c.strength ? -1.5 : adv.strength <= c.strength ? -0.8 : -0.3 };
    }
  }
  if (quando.volta) {
    if (n === 1) {
      const vencedor = fase.jogos[0].v;
      if (!copa.campeao) registrarTitulo('copa', nomeCopa(), vencedor);
      copa.campeao = vencedor;
      addNewsTodos(`🏆 ${clubById(copa.campeao).name} é o campeão da ${nomeCopa()} ${S.season}.`, rodada);
    }
    else copa.fases.push({ jogos: mandoDoMenor(pares(fase.jogos.map(j => j.v))) });
  }
}
/** Confronto de um clube na fase mais recente (para a tela), ou null se ele não está mais na copa. */
export function confrontoDe(clubeId) {
  if (!S.copa) return null;
  const f = S.copa.fases[S.copa.fases.length - 1];
  return f.jogos.find(j => j.h === clubeId || j.a === clubeId) || null;
}
