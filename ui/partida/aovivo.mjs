/* ================= tela da rodada ao vivo (#135) =================
   Uma página só, sem modal, com tudo andando no mesmo relógio: o seu jogo (com trocas e formação), os outros jogos
   da rodada e a classificação provisória. A rodada já foi calculada (core/motor.mjs); aqui só se mostra até o minuto
   `v.min`. Sair da tela pausa o jogo; "Voltar ao jogo" retoma. Na liga o jogo é um replay do servidor: trocas e
   formação ficam bloqueadas, o painel do campeonato funciona.
   #230: também a data do estadual (v.estadual = a data): jogos por estado e a classificação do grupo no lugar dos da série.
   #267: mata-mata empatado no fim (volta da copa, final do estadual) segue para a disputa de pênaltis, uma cobrança por vez. */
import { estatisticas, minutoDoTempo, placarNoMinuto, tabelaGrupoNoMinuto, tabelaNoMinuto, ultimoLance } from '../../core/aovivo.mjs';
import { nomeData, penaltiDaFinal } from '../../core/estadual.mjs';
import { copaNaRodada, nomeCopa, penaltiDaCopa, pernaTxt, temJogo } from '../../core/copa.mjs';
import { NOMES_ALVOS_PENALTI, baterNaDisputa, batedoresDaVez, forcaPenalti, ladoDaVez, novaDisputa, placarAte, placarPenaltis, resultadoDisputa, vencedorPenaltis } from '../../core/penaltis.mjs';
import { timesDaVolta } from '../../core/gols-copa.mjs';
import { ESTILOS, MODOS, mudarTatica, recobrarPenalti, ressimularDepois, taticaUser } from '../../core/taticas.mjs';
import { DIVS, P, S, clubById, divOf, divisions, hasTwoDivs, userClub } from '../../core/estado.mjs';
import { escalacaoNoMinuto, saidaForcada } from '../../core/lances.mjs';
import { penaltiPlayoff } from '../../core/playoffs.mjs';
import { elencoParaTrocas, mudarFormacaoAoVivo, mudarPosicaoAoVivo, substituir, trocasDe } from '../../core/substituicoes.mjs';
import { esc, hashStr } from '../../core/utils.mjs';
import { avisar } from '../avisos.mjs';
import { chip } from '../componentes.mjs';
import { VELOCIDADES, prefs, verAoVivo } from '../inicio/configuracoes.mjs';
import { jogosCopa } from '../temporada/copa.mjs';
import { save, ui } from '../estado.mjs';
import { mostrarJanelaExpulsao, novaPausa, novoAvisoExpulsao, ocultarJanelaExpulsao, resumoExpulsao, validarRascunhoExpulsao } from './expulsao.mjs';
import { icone } from '../icones.mjs';
import { htmlMapa, limparMapa, pintarMapa } from './mapa.mjs';
import { INTRO_MS, animacoesLigadas, comemorarGol, contarPublico, htmlIntro } from './festa.mjs';
import { linhaPublico } from '../clube/estadio.mjs';
import { DURACAO, EVENTO, crest, itemEvento, marcador, minTela, textoEvento } from './partida.mjs';
import { DURACAO_COBRANCA, htmlCobranca } from './penalti-animacao.mjs';
import { pararSons, prepararSons, tocar, volumeSom } from './som.mjs';
import { go, render } from '../telas.mjs';

const ABAS = { meu: 'Meu jogo', rodada: 'Rodada', classif: 'Classificação' };
const el = id => document.getElementById(id);
const soma = (v, min) => v.jogos.map(g => { const q = placarNoMinuto(g, min); return q.h + ':' + q.a }).join(',');

/** #267: a disputa de pênaltis do jogo, ou null. Com a semente (jogo solo) é refeita com quem terminou em campo, depois
 *  das trocas ao vivo; na liga online a semente fica no servidor e vale a disputa que veio com o jogo. */
export function penaltisDoJogo(g, rodada) {
  if (S.seed == null) return (g.copa ? g.copa.pen : g.pen) ?? null;
  if (g.copa) return penaltiDaCopa(g, rodada);
  if (g.playoff) return penaltiPlayoff(g);
  if (g.final === 'volta' && S.estaduais) return penaltiDaFinal(g);
  return null;
}
// #407: intervalo entre duas cobranças em tempo real (~1,2 s), qualquer que seja a velocidade do relógio
const passoPen = v => Math.max(1, Math.round(1200 / v.msPorMinuto));
// calculada uma vez, quando o tempo normal acaba (as trocas já não mudam nada)
function prepararPenaltis(v) {
  if (v.pen === undefined) {
    v.pen = penaltisDoJogo(v.g, v.rodada); v.cob = 0; v.passo = 0;
    // #293: disputa do seu time, assistindo ao vivo (fora do replay da liga): você escolhe as suas cobranças
    if (v.pen?.cob && !v.replay && v.g.escalacoes && !v.g.penInterativa && prefs().penaltisInterativos !== false && [v.g.h, v.g.a].includes(v.clube.id)) {
      v.disputa = novaDisputa(...timesDaVolta(v.g), hashStr(`${v.g.h}|${v.g.a}|${S.season}|${v.rodada}|disputa`));
      v.pen = { v: null, placar: {}, cob: v.disputa.cob };
    }
  }
  return !!v.pen?.cob;
}
/* ---------- #293: disputa de pênaltis interativa ---------- */
function passoDisputa(v) {
  if (++v.passo % passoPen(v)) return; // um respiro entre as cobranças
  const d = v.disputa, i = ladoDaVez(d);
  if (i == null) { fecharDisputa(v); terminar(v); return }
  if (d.times[i].id === v.clube.id) {
    v.escolhaPen = { disputa: true, i, pid: batedoresDaVez(d, i)[0]?.id };
    pintarCobranca(v);
    const b = document.querySelector && document.querySelector('#av-cobranca [data-acao^="avPenChutar"]'); if (b && b.focus) b.focus();
    return;
  }
  chutarNaDisputa(v, {});
}
function chutarNaDisputa(v, escolha) {
  const x = baterNaDisputa(v.disputa, escolha); if (!x) return;
  v.cob = v.disputa.cob.length - 1; // a lista só mostra a cobrança depois da animação
  animarCobranca(v, { ...x, name: x.nome, side: x.c === v.g.h ? 'h' : 'a', m: DURACAO + 1 });
}
// a disputa jogada vale no jogo e na conclusão da copa/final (penaltisDaVolta devolve g.penInterativa)
function fecharDisputa(v) {
  const d = v.disputa; if (!d) return;
  while (ladoDaVez(d) != null) baterNaDisputa(d); // pular para o fim: o resto é automático
  const pen = resultadoDisputa(d);
  v.g.penInterativa = pen; v.g.pen = pen; if (v.g.copa) v.g.copa.pen = pen;
  v.pen = pen; v.cob = pen.cob.length; v.disputa = null; v.escolhaPen = null;
  pintar(v);
}

/** Há um jogo ao vivo em andamento (não terminado) neste save? */
export const vivoAtivo = () => !!(ui.vivo && (!ui.vivo.fim || ui.vivo.proximo) && ui.vivo.S === S);

/** Quando há dois compromissos, cada jogo tem seu próprio relógio e suas próprias trocas. */
export function iniciarReplaysDaRodada(games, copa, done, opcoes = {}) {
  const id = userClub().id, meu = g => g.h === id || g.a === id;
  const liga = games.find(meu), jogoCopa = copa.find(meu);
  const abrirCopa = jogoCopa && verAoVivo(jogoCopa) && (() => iniciarVivo(copa, jogoCopa, done, opcoes));
  if (liga && verAoVivo(liga)) {
    iniciarVivo(games, liga, abrirCopa || done, { ...opcoes, proximo: abrirCopa ? nomeCopa() : null });
  } else if (abrirCopa) abrirCopa();
  else done();
}

/** Começa a rodada ao vivo: `jogos` = todos os jogos da rodada `rodada` (índice), `meu` = o seu; `done` roda no "Continuar". */
export function iniciarVivo(jogos, meu, done, { replay = false, rodada = S.round - 1, estadual = null, proximo = null, aoTerminar = null, minuto = null } = {}) {
  encerrarVivo();
  const uc = userClub();
  const v = ui.vivo = { g: meu, jogos, rodada, done, replay, min: minuto ?? 0, fim: false, aba: 'meu', div: divOf(uc), comp: 'liga', sig: '',
    S, clube: uc, xi0: [...(uc.lineup || [])], f0: uc.formation, timer: null, // xi0/f0: trocas e formação valem só neste jogo
    estadual, uf: meu.uf || null, proximo, aoTerminar, cobranca: null, filaCobrancas: [], msPorMinuto: VELOCIDADES[prefs().velocidade] || 55 };
  if (minuto != null && meu.ev.some(e => ['troca', 'formacao', 'posicao'].includes(e.t) && e.m <= minuto && meu[e.side] === uc.id)) {
    const elenco = elencoParaTrocas(meu, minuto);
    v.alterou = true; v.xi1 = elenco.xi.filter(Boolean); v.f1 = elenco.form;
    uc.lineup = [...v.xi1]; uc.formation = v.f1;
  }
  ui.tvAoVivo = replay ? null : { g: meu, min: () => v.min };
  if (!replay && minuto == null && animacoesLigadas()) v.intro = { inicio: performance.now() }; // #551: entrada no estádio
  prepararSons(); // #346: as gravações da torcida só são baixadas quando há jogo ao vivo
  go('aovivo');
  if (v.intro) contarPublico(v, () => ui.vivo === v);
  v.timer = setInterval(() => tick(v), v.msPorMinuto); // #106
  v.timer.unref && v.timer.unref();
}
/** Larga o jogo ao vivo (se houver) sem chamar o "Continuar": o time volta à escalação de antes das trocas. */
export function encerrarVivo() {
  const v = ui.vivo; if (!v) return;
  if (v.expulsao) ocultarJanelaExpulsao();
  pararSons();
  limparMapa(v);
  clearInterval(v.timer); restaurar(v); ui.vivo = null; ui.tvAoVivo = null;
}
/** Devolve o time de antes das trocas, a não ser que a escalação já tenha sido mexida depois delas (aí vale a nova). */
function restaurar(v) {
  if (v.restaurado) return; v.restaurado = true;
  const uc = v.clube;
  if (!v.alterou || v.S !== S || uc.lineup.join() !== v.xi1.join() || uc.formation !== v.f1) return;
  uc.lineup = v.xi0; uc.formation = v.f0; save();
}

const pausaExpulsao = v => v.expulsao && !v.expulsao.leitura;
function abrirExpulsaoPendente(v) {
  v.expulsao = novoAvisoExpulsao(v, v.vermelhosPendentes);
  v.vermelhosPendentes = null;
  pintar(v);
  mostrarJanelaExpulsao(v, avExpFechar);
}
function tick(v) {
  if (ui.vivo !== v || v.S !== S) { clearInterval(v.timer); if (ui.vivo === v) encerrarVivo(); return }
  if (v.intro) { if (performance.now() - v.intro.inicio < INTRO_MS) return; fecharIntro(v) } // #551: o relógio espera a entrada
  if (pausaExpulsao(v)) return;
  if (v.escolhaPen) return; // #292: esperando o técnico escolher batedor e canto
  if (v.cobranca) {
    if (performance.now() - v.cobranca.inicio < DURACAO_COBRANCA) return;
    v.cobranca = null;
    if (v.disputa) v.cob = v.disputa.cob.length;
    if (ui.view === 'aovivo') { pintarCobranca(v); pintar(v) }
  }
  if (ui.view !== 'aovivo' || v.pausado || v.fim) return; // pausado: saiu da tela ou apertou Pausar (#170)
  if (v.filaCobrancas.length) { mostrarCobranca(v); return }
  if (v.vermelhosPendentes) { abrirExpulsaoPendente(v); return }
  if (v.min >= DURACAO) { // disputa de pênaltis (#267)
    if (v.pen === undefined) { fecharTempoNormal(v); return }
    if (v.disputa) { passoDisputa(v); return }
    if (++v.passo % passoPen(v)) return;
    v.cob++; pintar(v);
    const cob = v.pen.cob[v.cob - 1]; if (cob) tocar(cob.gol ? 'rede' : 'uhh');
    if (v.cob >= v.pen.cob.length) terminar(v);
    return;
  }
  v.min++;
  sonsDoMinuto(v);
  v.filaCobrancas = v.g.ev.filter(e => e.m === v.min && e.t === 'penalti');
  const saidas = v.replay ? [] : v.g.ev.filter(e => e.m === v.min && v.g[e.side] === v.clube.id && saidaForcada(e));
  const vermelhos = saidas.filter(e => e.t === 'vermelho');
  // #314: no revezamento, abre para o técnico da vez, que é o dono do clube mostrado no ao vivo
  if (vermelhos.length && !ui.liga) v.vermelhosPendentes = vermelhos;
  if (v.filaCobrancas.length) mostrarCobranca(v);
  else if (v.vermelhosPendentes) { abrirExpulsaoPendente(v); return }
  pintar(v);
  if (saidas.length) controles(v);
  if (v.min >= DURACAO && !v.cobranca && !v.escolhaPen) fecharTempoNormal(v);
}
/** #344: apitos do jogo, gols (a favor ou contra) e expulsões do minuto que acabou de passar. Gol de pênalti soa na cobrança. */
function sonsDoMinuto(v) {
  const m = v.min;
  if (m === 1) tocar('inicio');
  if (m === 45) tocar('intervalo');
  if (m === DURACAO) tocar('fim');
  for (const e of v.g.ev) {
    if (e.m !== m) continue;
    if (e.t === 'gol' && !e.pen) tocar(v.g[e.side] === v.clube.id ? 'golFavor' : 'golContra');
    else if (e.t === 'vermelho') tocar('expulsao');
  }
}
// #344: a bola chega ao gol a um terço da animação (cob-faisca e cob-rede no CSS)
const IMPACTO = DURACAO_COBRANCA * 0.33 / 1000;
function sonsDaCobranca(v, lance) {
  const gol = lance.res ? lance.res === 'gol' : !!lance.gol;
  if (!gol) { tocar('uhh', IMPACTO); return }
  tocar('rede', IMPACTO);
  tocar(v.g[lance.side] === v.clube.id ? 'golFavor' : 'golContra', IMPACTO + 0.12);
}
function mostrarCobranca(v) {
  const lance = v.filaCobrancas.shift();
  tocar('apitoPenalti');
  // #292: pênalti do seu time no ao vivo (fora do replay da liga): o relógio para e você escolhe; o do adversário, só assiste
  if (!v.replay && v.g[lance.side] === v.clube.id) {
    const emCampo = (escalacaoNoMinuto(v.g, lance.side, lance.m)?.xi || []).filter(Boolean);
    v.escolhaPen = { lance, pid: emCampo.includes(lance.pid) ? lance.pid : emCampo[0] };
    pintarCobranca(v); pintar(v);
    const b = document.querySelector && document.querySelector('#av-cobranca [data-acao^="avPenChutar"]'); if (b && b.focus) b.focus();
    return;
  }
  animarCobranca(v, lance);
}
function animarCobranca(v, lance) {
  v.cobranca = { lance, inicio: performance.now() };
  sonsDaCobranca(v, lance);
  pintarCobranca(v);
}
/** #292: troca o batedor escolhido (select). */
export function avPenBatedor(pid) { const v = ui.vivo; if (!v?.escolhaPen) return; v.escolhaPen.pid = pid; pintarCobranca(v) }
/** #292: chuta no canto escolhido; "auto" deixa o batedor decidir (fica a cobrança já sorteada, com o canto preferido). */
export function avPenChutar(alvo) {
  const v = ui.vivo, e = v?.escolhaPen; if (!e) return;
  if (e.disputa) { v.escolhaPen = null; chutarNaDisputa(v, alvo === 'auto' ? { pid: e.pid } : { pid: e.pid, alvo }); return }
  if (alvo !== 'auto') {
    const r = recobrarPenalti(v.g, e.lance, { pid: e.pid, alvo });
    if (r.erro) { avisar(r.erro, 'erro'); return }
  }
  v.escolhaPen = null;
  animarCobranca(v, e.lance);
}
function fecharTempoNormal(v) {
  if (!prepararPenaltis(v)) { terminar(v); return }
  controles(v); // sem trocas na disputa
  pintar(v);
}
function terminar(v) {
  clearInterval(v.timer); v.fim = true; ui.tvAoVivo = null; restaurar(v);
  if (v.expulsao) ocultarJanelaExpulsao();
  v.expulsao = v.avisoExpulsao = null;
  pintarAvisoExpulsao(v);
  v.aoTerminar?.();
  pintar(v);
  const c = el('av-controles'), b = el('av-botoes');
  if (c) c.innerHTML = '';
  if (b) { b.innerHTML = botoes(v); const ok = el('ldone'); if (ok && ok.focus) ok.focus() }
  paineis(v);
}

/* ---------- ações dos botões ---------- */
export function avAba(a) { if (ui.vivo && ABAS[a]) { ui.vivo.aba = a; render() } }
export function avDiv(d) { if (ui.vivo) { ui.vivo.div = d; paineis(ui.vivo) } }
export function avComp(c) { if (ui.vivo) { ui.vivo.comp = c; paineis(ui.vivo) } }
export function avUf(uf) { if (ui.vivo) { ui.vivo.uf = uf; paineis(ui.vivo) } }
/** #551: fecha a entrada no estádio (acabou o tempo, clicou em Pular ou pulou para o fim). */
function fecharIntro(v) { v.intro = null; el('av-intro')?.remove() }
export function avPularIntro() { const v = ui.vivo; if (v?.intro) fecharIntro(v) }
export function avPular() {
  const v = ui.vivo; if (!v || v.fim || pausaExpulsao(v)) return;
  if (v.intro) fecharIntro(v);
  v.min = DURACAO; v.pausado = false; v.pulou = true;
  pararSons(); // #344: pular para o fim é sem som
  v.cobranca = null; v.filaCobrancas = []; v.escolhaPen = null;
  pintarCobranca(v);
  // #369: a disputa pode nascer agora, em prepararPenaltis (pulo antes do fim do tempo normal); fecha depois de prepará-la
  if (prepararPenaltis(v)) { if (v.disputa) fecharDisputa(v); v.cob = v.pen.cob.length }
  terminar(v);
}
/** Pausa ou continua o relógio (#170). #314: no seu jogo, pausar abre a janela de escalação; continuar a fecha.
 *  No replay, na cobrança de pênalti e na disputa, só para o relógio. */
export function avPausar() {
  const v = ui.vivo; if (!v || v.fim) return;
  if (v.expulsao?.tipo === 'pausa' && !v.expulsao.leitura) { avExpConfirmar(); return }
  if (pausaExpulsao(v) || v.expulsao?.leitura) return; // com o aviso da expulsão aberto, primeiro feche o aviso
  if (!v.pausado && podeMexer(v)) {
    v.expulsao = novaPausa(v);
    pintar(v); pintarBotoes(v);
    mostrarJanelaExpulsao(v, avExpConfirmar);
    return;
  }
  v.pausado = !v.pausado;
  pintarMapa(v);
  const b = el('av-botoes'); if (b) b.innerHTML = botoes(v);
  const c = el('lclk'); if (c) c.textContent = relogio(v);
  const p = el('lpausa'); if (p && p.focus) p.focus();
}
// barra de espaço pausa e continua (fora de campos e botões, que já usam o espaço)
if (globalThis.document && document.addEventListener) document.addEventListener('keydown', ev => {
  if (ev.key !== ' ' || ui.view !== 'aovivo' || !ui.vivo || ui.vivo.fim || (pausaExpulsao(ui.vivo) && ui.vivo.expulsao.tipo !== 'pausa')) return;
  const t = ev.target && ev.target.tagName; if (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON', 'SUMMARY'].includes(t) || ev.target?.closest?.('.exp-opcoes')) return;
  ev.preventDefault(); avPausar();
});
export function avContinuar() { const v = ui.vivo; if (!v) return; const { done } = v; encerrarVivo(); done() }

function pintarAvisoExpulsao(v) {
  const aviso = el('av-exp-resumo'); if (aviso) aviso.innerHTML = resumoExpulsao(v);
}

function pintarBotoes(v) {
  const b = el('av-botoes'); if (b) b.innerHTML = botoes(v);
  const c = el('lclk'); if (c) c.textContent = relogio(v);
}

function retomarDepoisDaExpulsao(v, aplicadas = [], mudou = false) {
  if (v.expulsao.tipo === 'pausa') {
    const { min } = v.expulsao, t = taticaUser(v.clube);
    v.expulsao = null;
    if (mudou) avisar(`Mudou para ${elencoParaTrocas(v.g, min).form}, ${ESTILOS[t.estilo].nome.toLowerCase()}, ${MODOS[t.modo].nome.toLowerCase()}: vale a partir do minuto ${min + 1}.`);
    ocultarJanelaExpulsao();
    pintar(v); pintarBotoes(v);
    el('lpausa')?.focus?.({ preventScroll: true });
    return;
  }
  const a = v.expulsao, elenco = elencoParaTrocas(v.g, a.min), tatica = taticaUser(v.clube);
  const resumo = mudou ? `Jogo retomado: ${elenco.form}, ${ESTILOS[tatica.estilo].nome.toLowerCase()}, ${MODOS[tatica.modo].nome.toLowerCase()}.`
    : `Jogo retomado com ${elenco.xi.filter(Boolean).length} em campo.`;
  v.avisoExpulsao = { ...a, elenco, tatica, resumo, aplicadas, form: elenco.form, sel: null, leitura: true,
    trocas: trocasDe(v.g, v.clube.id, a.min), rascunho: [] };
  v.expulsao = null;
  pintar(v); pintarAvisoExpulsao(v);
  ocultarJanelaExpulsao();
  controles(v);
}

export function avExpFechar() {
  const v = ui.vivo;
  if (!v?.expulsao) return;
  if (v.expulsao.tipo === 'pausa') { avExpConfirmar(); return } // na pausa, fechar é continuar
  if (v.expulsao.leitura) {
    v.expulsao = null;
    ocultarJanelaExpulsao();
    pintarMapa(v);
  } else retomarDepoisDaExpulsao(v);
}

export function avExpConfirmar() {
  const v = ui.vivo, a = v?.expulsao;
  if (!a || a.leitura) return;
  const lances = validarRascunhoExpulsao(v, a);
  if (!lances) return;
  const { g } = v, { min, tatica } = a;
  const mexeuNoTime = lances.length > 0;
  const anterior = taticaUser(v.clube), campos = ['estilo', 'modo'].filter(c => anterior[c] !== tatica[c]);
  const mudou = min < DURACAO && (mexeuNoTime || campos.length > 0);
  if (mudou) {
    const opcoes = { recalcular: false };
    for (const e of lances) {
      if (e.t === 'posicao') mudarPosicaoAoVivo(g, min, e.pid, e.vaga, opcoes);
      else if (e.t === 'formacao') mudarFormacaoAoVivo(g, min, e.form, opcoes);
      else substituir(g, min, e.sai, e.entra, opcoes);
    }
    for (const c of campos) mudarTatica(c, tatica[c]);
    ressimularDepois(g, min);
    if (mexeuNoTime) {
      v.alterou = true; v.xi1 = [...v.clube.lineup]; v.f1 = v.clube.formation;
    }
    save();
  }
  retomarDepoisDaExpulsao(v, lances.filter(e => e.t !== 'formacao'), mudou);
}

/** #314: "Pular para o fim" da janela de pausa: aplica o rascunho antes de pular. */
export function avExpPular() {
  const v = ui.vivo; if (v?.expulsao?.tipo !== 'pausa') return;
  avExpConfirmar();
  if (!v.expulsao) avPular();
}

export function avExpReabrir() {
  const v = ui.vivo;
  if (!v?.avisoExpulsao || v.fim || v.expulsao) return;
  v.expulsao = v.avisoExpulsao;
  pintarMapa(v);
  mostrarJanelaExpulsao(v, avExpFechar);
}

/* ---------- pedaços da página ---------- */
const relogio = v => {
  if (v.fim) return 'Fim de jogo';
  if (v.min >= DURACAO && v.pen) return `Pênaltis${v.pausado ? ' · pausado' : ''}`;
  const t = minutoDoTempo(v.min); return `${t.m}' · ${t.tempo}º tempo${v.pausado || pausaExpulsao(v) ? ' · pausado' : ''}`;
};
function htmlEscolhaPenalti(v) {
  const { lance, pid, disputa, i } = v.escolhaPen, clube = clubById(disputa ? v.disputa.times[i].id : v.g[lance.side]);
  const emCampo = disputa ? batedoresDaVez(v.disputa, i).filter(p => p.id) // na disputa: quem ainda não bateu nesta volta
    : (escalacaoNoMinuto(v.g, lance.side, lance.m)?.xi || []).filter(Boolean).map(id => P[id]).filter(Boolean)
      .sort((a, b) => forcaPenalti(b) - forcaPenalti(a));
  const cantos = ['esq-alto', 'meio-alto', 'dir-alto', 'esq-baixo', 'meio-baixo', 'dir-baixo'];
  return `<div class="pen-escolha"><p class="pen-escolha-t"><b>${disputa ? `Cobrança ${v.disputa.batidas[i] + 1} do ${esc(clube.name)}` : `Pênalti para o ${esc(clube.name)}!`}</b> Escolha quem bate e o canto.</p>
    <label for="pen-batedor" class="campo-rotulo">Batedor</label>
    <select id="pen-batedor" data-mudar="avPenBatedor">${emCampo.map(p => `<option value="${esc(p.id)}"${p.id === pid ? ' selected' : ''}>${esc(p.name)} · pênalti ${forcaPenalti(p)}</option>`).join('')}</select>
    <div class="pen-gol" role="group" aria-label="Canto do chute (do ponto de vista do batedor)">${cantos.map(a => `<button type="button" class="pen-canto" data-acao="avPenChutar|${a}" aria-label="Chutar: ${NOMES_ALVOS_PENALTI[a]}">${icone('bola', { tam: 18 })}</button>`).join('')}</div>
    <button type="button" class="btn fantasma sm" data-acao="avPenChutar|auto">Deixar o batedor decidir</button></div>`;
}
function htmlCobrancaAtual(v) {
  if (v.escolhaPen) return htmlEscolhaPenalti(v);
  if (!v.cobranca) return '';
  const { lance, inicio } = v.cobranca;
  return htmlCobranca(lance, {
    clube: clubById(v.g[lance.side])?.name,
    goleiro: P[lance.gk]?.name,
    decorrido: performance.now() - inicio
  });
}
function pintarCobranca(v) {
  const c = el('av-cobranca');
  if (c) c.innerHTML = htmlCobrancaAtual(v);
  pintarMapa(v);
}
// #267: placar da disputa e as cobranças já batidas, na ordem
function htmlPenaltis(v) {
  if (v.min < DURACAO || !v.pen?.cob) return '';
  const H = clubById(v.g.h), A = clubById(v.g.a), n = v.cob, p = placarAte(v.pen, H.id, A.id, n), fim = !v.disputa && n >= v.pen.cob.length;
  const venceu = fim ? ` · ${esc(clubById(v.pen.v).name)} venceu` : '';
  const itens = v.pen.cob.slice(0, n).map((x, i) => { const c = clubById(x.c) || { name: '' };
    return `<li class="cob ${x.gol ? 'gol' : 'perdeu'}"><span class="cob-n">${i + 1}</span><span class="cob-nome">${esc(x.nome)} <span class="muted">(${esc(c.short || c.name)})</span></span><b>${x.gol ? 'Gol' : 'Perdeu'}</b></li>` }).join('');
  return `<h2 class="t3" aria-live="polite">Pênaltis: ${esc(H.short || H.name)} ${p.h} x ${p.a} ${esc(A.short || A.name)}${venceu}</h2>
    ${itens ? `<ol class="cobrancas">${itens}</ol>` : '<p class="muted">A disputa vai começar.</p>'}`;
}
function lanceTxt(g, min) {
  const e = ultimoLance(g, min); if (!e) return '';
  const t = minutoDoTempo(e.m), c = clubById(e.side === 'h' ? g.h : g.a);
  const [ic, rotulo] = EVENTO[e.t];
  const sigla = e.t === 'penalti' ? '' : `(${esc(c.short || c.name)}) `;
  return `${icone(ic, { tam: 14, rotulo, classe: e.t === 'cartao' ? 'ev-cartao' : e.t === 'vermelho' ? 'ev-vermelho' : e.t === 'lesao' ? 'ev-lesao' : '' })}<span>${esc(textoEvento(e, c))} <span class="muted">${sigla}${t.m}' · ${t.tempo}º</span></span>`;
}
const ESTAT = [['posse', 'Posse de bola'], ['fin', 'Finalizações'], ['noGol', 'No gol'], ['fora', 'Para fora'], ['desarmes', 'Desarmes'], ['erros', 'Erros de passe']];
function htmlEst(v) {
  const e = estatisticas(v.g, minTela(v)), H = clubById(v.g.h), A = clubById(v.g.a), x = (k, l) => k === 'posse' ? `${e[k][l]}%` : e[k][l];
  return `<caption class="sr">Estatísticas: ${esc(H.name)} contra ${esc(A.name)}</caption>
    <thead><tr><th scope="col">${esc(H.short || H.name)}</th><th scope="col"><span class="sr">Estatística</span></th><th scope="col">${esc(A.short || A.name)}</th></tr></thead>
    <tbody>${ESTAT.map(([k, r]) => `<tr><td>${x(k, 'h')}</td><th scope="row">${r}</th><td>${x(k, 'a')}</td></tr>`).join('')}</tbody>`;
}
function lances(v) {
  const H = clubById(v.g.h), A = clubById(v.g.a), meu = userClub().id, ate = v.g.ev.filter(e => e.m <= minTela(v) && !e.pen);
  return { feed: [...ate].reverse().map(e => itemEvento(e, H, A, meu)).join('') + '<li class="ev muted">Bola rolando!</li>', marcas: ate.map(e => marcador(e, H, A)).join('') };
}
/** Atualiza o que anda com o relógio: placar, relógio, barra e lances; e os painéis do campeonato se algum placar mudou. */
function pintar(v) {
  pintarMapa(v);
  const p = placarNoMinuto(v.g, minTela(v)), n = el('lsc'), { feed, marcas } = lances(v);
  if (n) {
    const txt = `${p.h} x ${p.a}`;
    if (n.textContent !== txt) { n.textContent = txt; if (n.classList) { n.classList.remove('pulsa'); void n.offsetWidth; n.classList.add('pulsa') } }
  }
  // #551: gol novo enquanto o jogo anda (não no "pular para o fim"): faixa com o autor, confete e a torcida festejando
  const antes = v.placarVisto; v.placarVisto = p;
  if (antes && !v.pulou && (p.h > antes.h || p.a > antes.a)) {
    const side = p.h > antes.h ? 'h' : 'a', gol = v.g.ev.filter(e => e.t === 'gol' && e.side === side && e.m <= minTela(v)).at(-1);
    comemorarGol(v, side, gol?.name);
  }
  const c = el('lclk'), b = el('lbar'), f = el('lfeed'), m = el('lmarcas'), est = el('lest'), ult = el('lult');
  if (c) c.textContent = relogio(v);
  if (est) est.innerHTML = htmlEst(v);
  if (ult) ult.innerHTML = lanceTxt(v.g, minTela(v));
  const agregado = el('av-agregado'); if (agregado) agregado.textContent = textoAgregado(v);
  const pen = el('av-pen'); if (pen) pen.innerHTML = htmlPenaltis(v);
  if (b) b.style.width = Math.min(100, v.min / DURACAO * 100) + '%';
  if (f) f.innerHTML = feed;
  if (m) m.innerHTML = marcas;
  const sig = soma(v, minTela(v));
  if (sig !== v.sig) { v.sig = sig; paineis(v) }
}
function controles(v) {
  const c = el('av-controles'); if (!c) return;
  const at = document.activeElement, acao = at?.dataset?.acao, dentro = acao && c.contains(at);
  c.innerHTML = htmlControles(v);
  if (dentro) {
    const destino = [...c.querySelectorAll('[data-acao]')].find(n => n.dataset.acao === acao && !n.disabled) ?? el('lpausa');
    destino?.focus({ preventScroll: true });
  }
}
function paineis(v) {
  const rodada = el('av-rodada'), classif = el('av-classif');
  if (rodada) rodada.innerHTML = htmlRodada(v);
  if (!classif) return;
  const anterior = classif.querySelector?.('.tw');
  const deslocamento = anterior?.scrollLeft ?? 0;
  const focada = anterior && document.activeElement === anterior;
  classif.innerHTML = htmlClassif(v);
  const tabela = classif.querySelector?.('.tw');
  if (tabela) tabela.scrollLeft = deslocamento;
  if (focada) tabela?.focus({ preventScroll: true });
}

const botoes = v => v.fim
  ? `<button class="btn" id="ldone" data-acao="avContinuar">${v.proximo ? `Ir para a ${v.proximo}` : 'Continuar'}</button>`
  : `<button class="btn${v.pausado ? '' : ' sec'}${podeMexer(v) ? ' av-mexer' : ''}" id="lpausa" data-acao="avPausar" aria-pressed="${!!v.pausado}">${icone(v.pausado ? 'play' : 'pausa', { tam: 16 })}${v.pausado ? 'Continuar'
    : podeMexer(v) ? '<span class="av-rot-largo">Pausar</span><span class="av-rot-celular">Pausar e mexer no time</span>' : 'Pausar'}</button>
    <button class="btn sec av-pular" id="lskip" data-acao="avPular" aria-label="Pular para o fim">${icone('avancar', { tam: 16 })}<span class="av-pular-texto">Pular para o fim</span></button>
    <button class="btn sec av-som" id="lsom" data-acao="alternarSom" aria-pressed="${volumeSom() > 0}" aria-label="Som da partida" title="${volumeSom() > 0 ? 'Desligar o som' : 'Ligar o som'}">${icone(volumeSom() > 0 ? 'som' : 'mudo', { tam: 16 })}</button>`;
// #314: pausar abre a janela de escalação (fora do replay, da cobrança de pênalti e da disputa)
const podeMexer = v => !v.replay && !v.cobranca && !v.escolhaPen && v.min < DURACAO;

// #314: tática, formação e trocas ficam na janela da pausa; na página só resta a dica do replay
function htmlControles(v) {
  if (v.fim || v.min >= DURACAO || !v.replay) return '';
  return `<p class="muted dica">${icone('info', { tam: 14 })} Replay do jogo simulado no servidor. Na liga, escalação, formação e tática valem para a rodada inteira: as trocas ficam bloqueadas.</p>`;
}

const torneioDoVivo = v => v.estadual != null && S.estaduais ? S.estaduais.torneios.find(t => t.uf === v.g.uf) : null;
const faseCopa = c => `${nomeCopa()} · ${c.nome}${pernaTxt(c)}`;
const competicao = v => { const tor = torneioDoVivo(v); return v.g.copa ? faseCopa(v.g.copa) : tor ? `${tor.nome} · ${nomeData(tor, v.estadual)}` : `${DIVS[divOf(userClub())] || 'Campeonato'} · ${v.g.playoff || 'Rodada ' + (v.rodada + 1)}` };
const agregadoDoJogo = g => g.copa?.ida || (!g.neutro && g.agregado);
function textoAgregado(v) {
  const ida = agregadoDoJogo(v.g);
  if (!ida) return '';
  const p = placarNoMinuto(v.g, minTela(v));
  const placar = v.fim && v.pen ? placarPenaltis(v.pen, v.g.h, v.g.a) : '';
  const pen = !v.fim || !v.pen ? '' : placar ? ` (${placar} nos pênaltis)` : ` · ${clubById(vencedorPenaltis(v.pen)).name} venceu nos pênaltis`;
  return `Placar agregado: ${ida.h + p.h} x ${ida.a + p.a}${pen}`;
}
// cabeçalho do seu jogo (#170): competição, relógio, placar, último lance, barra de tempo, pausa e estatísticas
function htmlCab(v) {
  const H = clubById(v.g.h), A = clubById(v.g.a), p = placarNoMinuto(v.g, minTela(v)), { marcas } = lances(v);
  const lado = (c, cls) => `<div class="placar-time ${cls}">${crest(c, 'g')}<b>${esc(c.name)}</b></div>`;
  return `<div class="cab-jogo"><div class="cab-topo"><span class="sobretitulo">${esc(competicao(v))}</span><span class="relogio" id="lclk" aria-live="off">${relogio(v)}</span></div>
    ${linhaPublico(v.g, 'publico-jogo cab-publico')}
    <div class="placar">${lado(H, 'casa')}<div class="placar-centro"><div class="placar-num" id="lsc" aria-live="polite">${p.h} x ${p.a}</div></div>${lado(A, 'fora')}</div>
    ${agregadoDoJogo(v.g) ? `<p class="muted" id="av-agregado">${esc(textoAgregado(v))}</p>` : ''}
    <div class="vivo-cobranca" id="av-cobranca" role="status" aria-live="polite" aria-atomic="true">${htmlCobrancaAtual(v)}</div>
    <p class="ult-lance" id="lult">${lanceTxt(v.g, minTela(v))}</p>
    <div class="penaltis" id="av-pen">${htmlPenaltis(v)}</div>
    <div class="tempo" aria-hidden="true"><div class="tempo-trilho"><div class="tempo-feito" id="lbar" style="width:${Math.min(100, v.min / DURACAO * 100)}%"></div></div><div class="tempo-marcas" id="lmarcas">${marcas}</div>
      <div class="tempo-escala"><span>0'</span><span>45'</span><span>90'</span></div></div>
    <div class="row fim-acoes" id="av-botoes">${botoes(v)}</div></div>
    ${htmlMapa(v)}
    <table class="estat" id="lest">${htmlEst(v)}</table>`;
}
// seu time: lances do jogo, tática, esquema e substituições
function htmlMeu(v) {
  return `<ul class="eventos" id="lfeed" aria-label="Lances da partida">${lances(v).feed}</ul>
    <div class="ao-vivo" id="av-controles">${htmlControles(v)}</div>`;
}

function serieChips(v) {
  return hasTwoDivs() ? `<div class="chips abas" role="group" aria-label="Série">${divisions().map(d => chip(DIVS[d], `avDiv|${d}`, v.div === d)).join('')}</div>` : '';
}
const meusPrimeiro = me => (a, b) => (b.h === me || b.a === me) - (a.h === me || a.a === me);
// #170: uma linha por jogo, com o último lance embaixo
const listaJogos = (gs, v, me) => `<ul class="rodada-lista">${gs.map(g => {
  const p = placarNoMinuto(g, minTela(v)), H = clubById(g.h), A = clubById(g.a), lance = lanceTxt(g, minTela(v));
  return `<li class="linha-jogo${g.h === me || g.a === me ? ' meu' : ''}"><span class="jogo-time casa">${esc(H.name)} ${crest(H)}</span><span class="linha-placar">${p.h}<span aria-hidden="true"> x </span><span class="sr"> a </span>${p.a}</span><span class="jogo-time fora">${crest(A)} ${esc(A.name)}</span>${lance ? `<span class="linha-lance">${lance}</span>` : ''}</li>`;
}).join('')}</ul>`;
// #230: jogos da data do estadual, com abas por estado (o seu primeiro)
function htmlRodadaEstadual(v) {
  const me = userClub().id, ufs = [...new Set(v.jogos.map(g => g.uf))].sort((a, b) => (b === v.g.uf) - (a === v.g.uf) || a.localeCompare(b));
  const nome = uf => S.estaduais.torneios.find(t => t.uf === uf).nome;
  const abas = ufs.length > 1 ? `<div class="chips abas" role="group" aria-label="Estadual">${ufs.map(uf => chip(nome(uf), `avUf|${uf}`, v.uf === uf)).join('')}</div>` : '';
  return `<h2 class="t3">Jogos da data</h2>${abas}${listaJogos(v.jogos.filter(g => g.uf === v.uf).sort(meusPrimeiro(me)), v, me)}`;
}
function htmlRodada(v) {
  if (v.estadual != null) return htmlRodadaEstadual(v);
  if (v.g.copa) return `<h2 class="t3">Jogos da ${nomeCopa()}</h2>${listaJogos([...v.jogos].sort(meusPrimeiro(userClub().id)), v, userClub().id)}`;
  const me = userClub().id, copa = copaNaRodada(v.rodada), comp = copa && v.comp === 'copa' ? 'copa' : 'liga';
  const comps = copa ? `<div class="chips abas" role="group" aria-label="Competição">${chip('Campeonato', 'avComp|liga', comp === 'liga')}${chip(nomeCopa(), 'avComp|copa', comp === 'copa')}</div>` : '';
  if (comp === 'copa') {
    const fase = S.copa.fases[copa.fase];
    const aJogar = j => { const [c, f] = (copa.unico ? [j.a, j.h] : [j.h, j.a]).map(clubById); // #578: no jogo único, o mandante (a) à esquerda
      return `<li class="jogo${j.h === me || j.a === me ? ' meu' : ''}"><span class="jogo-time casa">${esc(c.name)} ${crest(c)}</span><span class="jogo-placar"><span class="muted">x</span></span><span class="jogo-time fora">${crest(f)} ${esc(f.name)}</span></li>` };
    const lista = v.fim || !fase ? jogosCopa(v.rodada) : `<section class="fase-copa"><div class="card-topo"><h2 class="t3">${nomeCopa()} · ${copa.nome}${pernaTxt(copa)}</h2></div>
      <p class="muted">O resultado da copa aparece quando a rodada termina.</p><ul class="jogos">${fase.jogos.filter(temJogo).sort(meusPrimeiro(me)).map(aJogar).join('')}</ul></section>`;
    return `<h2 class="t3">Outros jogos</h2>${comps}${lista}`;
  }
  const gs = v.jogos.filter(g => divOf(clubById(g.h)) === v.div).sort(meusPrimeiro(me));
  return `<h2 class="t3">Jogos da rodada</h2>${comps}${serieChips(v)}${listaJogos(gs, v, me)}`;
}
function htmlClassif(v) {
  if (v.g.copa) return `<h2 class="t3">${esc(faseCopa(v.g.copa))}</h2><button class="btn sec" data-acao="go|copa">Ver o chaveamento</button>`;
  const tor = torneioDoVivo(v);
  if (tor) { // #230: o grupo do seu clube no estadual, andando com os placares do minuto
    const me = userClub().id, ids = tor.grupos.find(g => g.includes(me)) || tor.grupos[0], vaga = tor.grupos.length === 1 ? 2 : 1;
    const T = tabelaGrupoNoMinuto(tor, ids, v.estadual, v.jogos, minTela(v)), titulo = tor.grupos.length > 1 ? `Grupo ${'AB'[tor.grupos.indexOf(ids)]}` : 'Classificação';
    return `<h2 class="t3" id="av-titulo-classif">${esc(tor.nome)}: ${titulo}</h2><section class="card tabela-card"><div class="tw" tabindex="0" role="region" aria-labelledby="av-titulo-classif"><table><caption class="sr">${esc(tor.nome)}, ${titulo.toLowerCase()} no minuto ${v.min}</caption>
      <thead><tr><th scope="col">#</th><th scope="col">Clube</th><th scope="col" class="n">J</th><th scope="col" class="n">SG</th><th scope="col" class="n">Pts</th></tr></thead>
      <tbody>${T.map((t, i) => { const c = clubById(t.id), z = i < vaga; return `<tr class="${t.id === me ? 'me' : ''}"><td class="${z ? 'zona-lib' : ''}"${z ? ' title="Vai à final"' : ''}>${i + 1}${z ? '<span class="sr"> (vai à final)</span>' : ''}</td><td><span class="club">${crest(c)} ${esc(c.name)}</span></td><td class="n">${t.J}</td><td class="n">${t.GP - t.GC}</td><td class="n"><b>${t.Pts}</b></td></tr>` }).join('')}</tbody>
    </table></div></section>`;
  }
  const me = userClub().id, T = tabelaNoMinuto(v.div, v.rodada, v.jogos, minTela(v)), antes = tabelaNoMinuto(v.div, v.rodada, [], 0).map(t => t.id);
  const mov = (id, i) => {
    const d = antes.indexOf(id) - i;
    return d > 0 ? `<span class="ok">${icone('subir', { tam: 12, rotulo: `subiu ${d}` })}</span>` : d < 0 ? `<span class="bad">${icone('descer', { tam: 12, rotulo: `caiu ${-d}` })}</span>` : '';
  };
  return `<h2 class="t3" id="av-titulo-classif">Classificação provisória</h2>${serieChips(v)}<section class="card tabela-card"><div class="tw" tabindex="0" role="region" aria-labelledby="av-titulo-classif"><table><caption class="sr">Classificação da ${DIVS[v.div]} no minuto ${v.min}</caption>
    <thead><tr><th scope="col">#</th><th scope="col"><span class="sr">Variação</span></th><th scope="col">Clube</th><th scope="col" class="n">J</th><th scope="col" class="n">SG</th><th scope="col" class="n">Pts</th></tr></thead>
    <tbody>${T.map((t, i) => { const c = clubById(t.id); return `<tr class="${t.id === me ? 'me' : ''}"><td>${i + 1}</td><td>${mov(t.id, i)}</td><td><span class="club">${crest(c)} ${esc(c.name)}</span></td><td class="n">${t.J}</td><td class="n">${t.GP - t.GC}</td><td class="n"><b>${t.Pts}</b></td></tr>` }).join('')}</tbody>
  </table></div></section>`;
}

export function vAoVivo() {
  const v = ui.vivo;
  if (!v || v.S !== S) return `<p class="muted">Nenhum jogo em andamento.</p><button class="btn sec" data-acao="go|clube">Painel do clube</button>`;
  v.sig = soma(v, minTela(v));
  return `<div class="vivo" id="vivo" data-aba="${v.aba}">
    <section class="vivo-cab card" aria-label="Seu jogo">${v.intro ? htmlIntro(v) : ''}${htmlCab(v)}<div id="av-exp-resumo">${resumoExpulsao(v)}</div></section>
    <div class="chips vivo-abas" role="group" aria-label="Área da tela">${Object.entries(ABAS).map(([k, r]) => chip(v.g.copa && k === 'classif' ? 'Chaveamento' : r, `avAba|${k}`, v.aba === k)).join('')}</div>
    <section class="vivo-meu" aria-label="Seu time">${htmlMeu(v)}</section>
    <section class="vivo-rodada" id="av-rodada" aria-label="Jogos da rodada">${htmlRodada(v)}</section>
    <section class="vivo-classif" id="av-classif" aria-label="Classificação provisória">${htmlClassif(v)}</section></div>`;
}
