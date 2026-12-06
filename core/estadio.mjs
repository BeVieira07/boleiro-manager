/* ================= estádio e público (#550) =================
   O estádio vem de core/dados-estadios.mjs, pelo id do clube (fora do save: saves antigos já têm estádio).
   O público de cada jogo é calculado uma vez, antes da partida, só com o estado de antes dela e um sorteio próprio
   (nunca o rnd() da rodada, que mudaria os resultados). Fica em g.pub: o ao vivo mostra e a liga recebe o mesmo número. */
import { ESTADIOS } from './dados-estadios.mjs';
import { S, clubById } from './estado.mjs';
import { clamp, hashStr, mulberry32 } from './utils.mjs';

// torcedores num jogo comum: ~3 mil na força 55 (Série D), ~18 mil na 72, ~70 mil na 85 (topo da Europa)
const torcidaDe = c => 3000 * Math.exp(0.105 * ((c?.strength ?? 60) - 55));
export const fotoEstadio = id => (id ? `https://media.api-sports.io/football/venues/${id}.png` : null);

/** {nome, cidade, cap, foto} do clube. Sem dado (10 clubes de fora), um estádio de reserva pelo tamanho do clube. */
export function estadioDe(c) {
  const e = ESTADIOS[c?.id];
  if (e) return { nome: e[0], cidade: e[1], cap: e[2], foto: fotoEstadio(e[3]) };
  return { nome: `Estádio do ${c?.name ?? 'clube'}`, cidade: '', cap: Math.round(clamp(torcidaDe(c) * 1.6, 3000, 50000) / 500) * 500, foto: null };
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

/** Público do jogo g ({h, a} e o tipo: copa, playoff, final, uf, continental). Nunca passa da capacidade do mandante. */
export function publicoDoJogo(g, H = clubById(g.h), A = clubById(g.a)) {
  const eh = estadioDe(H), ea = estadioDe(A), tipo = tipoDoJogo(g), ppg = pontosRecentes(H.id);
  const fase = ppg == null ? 1 : 0.8 + 0.4 * ppg / 3; // 0,8 em má fase a 1,2 ganhando tudo
  const adversario = clamp(1 + 0.015 * ((A.strength ?? 60) - (H.strength ?? 60)), 0.85, 1.3);
  const classico = eh.cidade && eh.cidade === ea.cidade ? 1.4 : H.uf && H.uf === A.uf ? 1.1 : 1;
  const sorte = 0.92 + 0.16 * mulberry32(hashStr(`${S.seed}|${S.season}|${S.round}|${g.h}|${g.a}|${tipo}|pub`))();
  return clamp(Math.round(torcidaDe(H) * PESO[tipo] * fase * adversario * classico * sorte), Math.min(200, eh.cap), eh.cap);
}
