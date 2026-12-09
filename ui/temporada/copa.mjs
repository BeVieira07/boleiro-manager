/* ================= Copa do Brasil e copas europeias na tela (#51, #578): chaveamento por fase ================= */
import { agregado, confrontoDe, copaNaRodada, datasDaFase, nomeCopa, nomeFase, pernaTxt, pernasDaFase, premioCopa, temJogo } from '../../core/copa.mjs';
import { S, clubById, divOf, tec } from '../../core/estado.mjs';
import { nomeLigaEuropa } from '../../core/europa.mjs';
import { esc, money } from '../../core/utils.mjs';
import { crest, detalhePenaltis } from '../partida/partida.mjs';

const nomeCurto = c => esc(c.short || c.name);
const perna = (j, k, H, A, unico) => j[k] ? `${k === 'ida' ? 'Ida' : unico ? 'Jogo único' : 'Volta'}: ${k === 'ida' ? `${nomeCurto(H)} ${j.ida.h} x ${j.ida.a} ${nomeCurto(A)}` : `${nomeCurto(A)} ${j.volta.a} x ${j.volta.h} ${nomeCurto(H)}`}` : '';
// no jogo único (#578) o mandante é a (como na volta), então ele vai à esquerda
function confronto(j, me, unico) {
  const H = clubById(j.h), A = clubById(j.a), t = agregado(j), jogou = !!(j.ida || j.volta), meu = j.h === me || j.a === me;
  const cls = id => (j.v ? (j.v === id ? 'venceu' : 'perdeu') : '');
  const detalhe = [perna(j, 'ida', H, A, unico), perna(j, 'volta', H, A, unico), detalhePenaltis(j.pen, H, A)].filter(Boolean).join(' · ');
  const [esq, dir, ge, gd] = unico ? [A, H, t.a, t.h] : [H, A, t.h, t.a];
  return `<li class="jogo${meu ? ' meu' : ''}"><span class="jogo-time casa ${cls(esq.id)}">${esc(esq.name)} ${crest(esq)}</span>
    <span class="jogo-placar">${jogou ? `${ge}<span aria-hidden="true"> x </span><span class="sr"> a </span>${gd}` : '<span class="muted">x</span>'}</span>
    <span class="jogo-time fora ${cls(dir.id)}">${crest(dir)} ${esc(dir.name)}</span>
    <span class="jogo-detalhe">${detalhe || 'A jogar'}</span></li>`;
}
const meusPrimeiro = me => (a, b) => (b.h === me || b.a === me) - (a.h === me || a.a === me);
function listaDaFase(f, i, me) {
  const unico = pernasDaFase(i) === 1, folgas = f.jogos.filter(j => !temJogo(j));
  return `<ul class="jogos">${f.jogos.filter(temJogo).sort(meusPrimeiro(me)).map(j => confronto(j, me, unico)).join('')}</ul>
    ${folgas.length ? `<p class="muted">Folga nesta fase, entram na próxima: ${folgas.map(j => esc(clubById(j.h).name)).join(', ')}.</p>` : ''}`;
}

/** Seção das telas Jogos e Resultados (#130): os confrontos da copa na rodada r, ou '' se a copa não joga nela. */
export function jogosCopa(r) {
  const q = copaNaRodada(r); if (!q || S.copa.fases.length <= q.fase) return '';
  const me = tec().clubId, jogos = S.copa.fases[q.fase].jogos.filter(temJogo).sort(meusPrimeiro(me));
  return `<section class="fase-copa"><div class="card-topo"><h2 class="t3">${esc(nomeCopa())} · ${q.nome}${pernaTxt(q)}</h2><button class="btn fantasma sm" data-acao="verCompeticao|copa">Ver o chaveamento</button></div>
    <ul class="jogos">${jogos.map(j => confronto(j, me, q.unico)).join('')}</ul></section>`;
}

// #578: como a copa é jogada, para o resumo do chaveamento
function formato(copa) {
  if (!copa.pernas) return 'Mata-mata em ida e volta nas datas do calendário da liga. Empate na soma dos dois jogos vai para os pênaltis.';
  const semi = copa.pernas.includes(2), ligas = [...new Set((copa.convidados || []).map(id => nomeLigaEuropa(clubById(id)?.liga)).filter(Boolean))];
  return `Mata-mata em jogo único${semi ? ', com a semifinal em ida e volta,' : ''} nas datas do calendário da liga. Empate vai para os pênaltis${copa.finalNeutra ? ', e a final é em campo neutro' : ''}.`
    + (ligas.length ? ` Também jogam ${copa.convidados.length} clubes da ${ligas.join(' e da ')}.` : '');
}
/** #409: o chaveamento da copa, na página Competições. */
export function conteudoCopa() {
  const copa = S.copa, me = tec().clubId;
  if (!copa) return `<section class="card"><h2 class="t3">${esc(nomeCopa())}</h2><p class="muted">Não há copa nesta temporada. Ela começa na próxima.</p></section>`;
  const meu = confrontoDe(me), vivo = meu && (!meu.v || meu.v === me);
  const situacao = copa.campeao ? `Campeão: <b>${esc(clubById(copa.campeao).name)}</b>.` : vivo ? `Seu clube está na ${nomeFase(copa.fases[copa.fases.length - 1]).toLowerCase()}.` : 'Seu clube não está mais na copa.';
  const fases = copa.fases.map((f, i) => {
    const { ida, volta } = datasDaFase(i), n = f.jogos.length;
    const quando = ida == null ? `Na rodada ${volta + 1}${n === 1 && copa.finalNeutra ? ', em campo neutro' : ''}` : `Ida na rodada ${ida + 1}, volta na rodada ${volta + 1}`;
    const podePremiar = f.jogos.some(j => temJogo(j) && (j.h === me || j.a === me) && !j.volta);
    const premio = podePremiar ? ` · prêmio para seu clube ${n === 1 ? 'pelo título' : 'pela classificação'}: ${money(premioCopa(n, divOf(clubById(me))), 3)}` : '';
    return `<section class="fase-copa"><div class="card-topo"><h2 class="t3">${nomeFase(f)}</h2><span class="muted">${quando}${premio}</span></div>
      ${listaDaFase(f, i, me)}</section>`;
  }).reverse().join('');
  return `<p class="muted resumo">${formato(copa)} ${situacao}</p>${fases}`;
}

// próximo jogo do clube na copa: {volta, unico, adv, rodada} ou null (a rodada é a de calendário da liga, de 1 em diante)
function proximoJogo(me) {
  const j = confrontoDe(me), copa = S.copa; if (!j || j.v || copa.campeao) return null;
  const i = copa.fases.length - 1, unico = pernasDaFase(i) === 1, volta = unico || !!j.ida;
  return { volta, unico, h: volta ? j.a : j.h, a: volta ? j.h : j.a, adv: clubById(j.h === me ? j.a : j.h), rodada: datasDaFase(i)[volta ? 'volta' : 'ida'] + 1 };
}
/** Próximo jogo do seu clube na copa, para o próximo compromisso do técnico (#102; #409). */
export const cartaoCopa = {
  id: 'copa', get nome() { return nomeCopa() },
  cartao() {
    const p = S.copa ? proximoJogo(tec().clubId) : null;
    return { proximo: p && { rot: 'Rod.', n: p.rodada, h: p.h, a: p.a, nomeAdv: p.adv.name, perna: p.unico ? '' : p.volta ? 'volta' : 'ida', ordem: p.rodada } };
  }
};
