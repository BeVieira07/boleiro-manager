/* ================= olheiros da base: tela (#532; regra em core/olheiros.mjs, #531) =================
   Na Base: "Seus olheiros" com o botão +, e o relatório. O + abre uma janela em dois passos: 1) nível, contrato e posições;
   2) o mapa-múndi (img/olheiros, gerado por scripts/mapa-olheiros.mjs com dados do Natural Earth, domínio público): o país e
   a liga. Confirmar contrata. Na liga online, as ações vão pelo mercadoLiga. */
import { BASE_MAX } from '../../core/base.mjs';
import { CONTRATOS_OLHEIRO, NIVEIS_OLHEIRO, OLHEIROS_MAX, POS_OLHEIRO, alcanca, contratarOlheiro, dispensarDoRelatorio, ligaOlheiro, ligasOlheiro, precoOlheiro, trazerDoRelatorio } from '../../core/olheiros.mjs';
import { userClub } from '../../core/estado.mjs';
import { posDSigla } from '../../core/posicoes.mjs';
import { esc, money } from '../../core/utils.mjs';
import { ui } from '../estado.mjs';
import { icone } from '../icones.mjs';
import { mercadoLiga } from '../liga/ligajogo.mjs';
import { closeModal, openModal } from '../partida/partida.mjs';
import { feito } from './mercado.mjs';
import { potTag } from './base.mjs';

const estrelas = n => `<span class="estrelas" aria-hidden="true">${'★'.repeat(n)}<span class="apagada">${'★'.repeat(5 - n)}</span></span><span class="sr">${n} de 5 estrelas</span>`;
const temporadas = t => `${t} temporada${t > 1 ? 's' : ''}`;
const posTexto = pos => pos.includes('geral') ? 'Geral' : pos.map(p => POS_OLHEIRO[p]).join(', ');

/* ---------- na tela da Base ---------- */
export function secaoOlheiros(c) {
  const lista = c.olheiros || [];
  const cartao = o => {
    const l = ligaOlheiro(o.liga);
    return `<li class="olh-cartao"><div class="olh-topo"><span class="olh-iniciais" aria-hidden="true">${esc(o.nome.split(' ').map(x => x[0]).join(''))}</span>
      <span class="olh-quem"><b>${esc(o.nome)}</b>${estrelas(o.n)}</span></div>
      <dl class="olh-dados"><dt>Onde</dt><dd>${esc(l.pais)} · ${esc(l.nome)}</dd><dt>Posições</dt><dd>${esc(posTexto(o.pos))}</dd>
        <dt>Contrato</dt><dd>até a rodada ${o.fim.r} de ${o.fim.s}</dd></dl>
      <span class="muted olh-prox">Próximo relatório em ${o.faltam} rodada${o.faltam > 1 ? 's' : ''}</span></li>`;
  };
  const mais = lista.length < OLHEIROS_MAX ? `<li><button type="button" class="olh-mais" data-acao="abrirOlheiros">
      <span class="olh-mais-icone" aria-hidden="true">${icone('adicionar', { tam: 26 })}</span><b>Contratar olheiro</b></button></li>` : '';
  return `<section class="card" aria-labelledby="titulo-olheiros">
    <header class="card-topo"><h2 class="t3" id="titulo-olheiros">Seus olheiros</h2><span class="muted">${lista.length} de ${OLHEIROS_MAX} vagas</span></header>
    <p class="muted">Cada olheiro observa uma liga e, a cada 6 rodadas, manda um relatório de jovens. Quanto mais estrelas, mais longe ele vai e mais certa é a estimativa do potencial.</p>
    <ul class="olh-grade" role="list">${lista.map(cartao).join('')}${mais}</ul>
  </section>`;
}
export function secaoRelatorio(c) {
  const rel = c.relatorio || []; if (!rel.length) return '';
  const cheia = (c.base || []).length >= BASE_MAX;
  const linha = e => `<li class="olh-jovem"><span class="pos ${e.posicao}">${esc(posDSigla({ pos: e.posicao, pd: e.pd }))}</span>
      <span class="olh-jovem-nome"><b>${esc(e.nome)}</b><span class="muted">${e.idade} anos · ${esc(ligaOlheiro(e.liga).nome)} · olheiro ${esc(e.olheiro)}</span></span>
      <span class="olh-jovem-ovr" aria-label="Overall ${e.ovr}">${e.ovr}</span>
      <span class="olh-jovem-pot"><span class="muted">Potencial</span>${potTag({ faixa: e.faixa })}</span>
      <span class="olh-jovem-taxa"><span class="muted">Para trazer</span><b>${money(e.taxa)}</b></span>
      <span class="acoes"><button type="button" class="btn sm" data-acao="trazerOlheiro|${esc(e.id)}"${cheia ? ` disabled title="Base cheia (${BASE_MAX})"` : ''}>Trazer para a base</button>
        <button type="button" class="btn sec sm" data-acao="dispensarOlheiro|${esc(e.id)}" aria-label="Dispensar ${esc(e.nome)}">Dispensar</button></span></li>`;
  return `<section class="card" aria-labelledby="titulo-relatorio">
    <header class="card-topo"><h2 class="t3" id="titulo-relatorio">Relatório dos olheiros</h2><span class="muted">${rel.length} jove${rel.length > 1 ? 'ns' : 'm'} · cada um fica 6 rodadas</span></header>
    <ul class="olh-relatorio" role="list">${rel.map(linha).join('')}</ul>
  </section>`;
}
export function trazerOlheiro(id) {
  if (ui.liga) return mercadoLiga({ tipo: 'trazerRelatorio', id });
  const r = trazerDoRelatorio(id); feito(r, r.msg);
}
export function dispensarOlheiro(id) {
  if (ui.liga) return mercadoLiga({ tipo: 'dispensarRelatorio', id });
  const r = dispensarDoRelatorio(id); feito(r, r.msg);
}

/* ---------- a janela: passo 1 (nível, contrato, posições) e passo 2 (mapa) ---------- */
// onde fica cada país nos mapas (% da largura e da altura), pela mesma projeção que gerou as imagens
const MAPAS = {
  mundo: { img: 'img/olheiros/mapa-mundo.svg', alt: 'Mapa-múndi, com o Brasil e cinco países da Europa em destaque',
    pinos: [['Brasil', 35.8, 60], ['Europa', 50.3, 27, 'europa']] },
  europa: { img: 'img/olheiros/mapa-europa.svg', alt: 'Mapa da Europa ocidental, com Inglaterra, França, Espanha, Portugal e Itália em destaque',
    pinos: [['Inglaterra', 42.5, 38], ['França', 47.4, 59.3], ['Espanha', 40.5, 80], ['Portugal', 34.5, 83, null, true], ['Itália', 60, 72.3]] },
};
const estado = () => ui.olh ??= { passo: 'loja', n: 3, temporadas: 2, pos: ['geral'], mapa: 'mundo', pais: null, liga: null };

function htmlLoja(c, s) {
  const nivel = x => `<button type="button" class="olh-nivel${x.n === s.n ? ' on' : ''}" aria-pressed="${x.n === s.n}" data-acao="olhNivel|${x.n}">
      ${estrelas(x.n)}<b>${esc(x.nome)}</b>
      <span>${x.jovens[0]} a ${x.jovens[1]} jovens a cada 6 rodadas</span>
      <span>Potencial até ${'★'.repeat(x.potMax)}</span>
      <span>Estimativa: ${x.largura ? `faixa de ${x.largura + 1} estrelas` : 'exata'}</span>
      <span class="olh-alcance">${esc(x.alcance)}</span>
      <b class="olh-preco">${money(precoOlheiro(c, x.n, 1))}<small> por temporada</small></b></button>`;
  const contrato = t => `<button type="button" class="olh-contrato${t === s.temporadas ? ' on' : ''}" aria-pressed="${t === s.temporadas}" data-acao="olhContrato|${t}">
      <b>${temporadas(t)}</b><span class="olh-preco">${money(precoOlheiro(c, s.n, t))}</span>
      <small class="muted">${t === 1 ? 'sem desconto' : `${Math.round((1 - CONTRATOS_OLHEIRO[t] / t) * 100)}% de desconto`}</small></button>`;
  const pos = ([id, nome]) => `<button type="button" class="chip${s.pos.includes(id) ? ' on' : ''}" aria-pressed="${s.pos.includes(id)}" data-acao="olhPos|${id}">${nome}</button>`;
  return `<div class="olh-niveis">${NIVEIS_OLHEIRO.map(nivel).join('')}</div>
    <div class="olh-escolhas">
      <div><h3 class="olh-rotulo">Duração do contrato</h3><div class="olh-contratos" role="group" aria-label="Duração do contrato">${Object.keys(CONTRATOS_OLHEIRO).map(Number).map(contrato).join('')}</div></div>
      <div><h3 class="olh-rotulo">Posições que ele vai observar</h3><div class="chips" role="group" aria-label="Posições">${Object.entries(POS_OLHEIRO).map(pos).join('')}</div>
        <p class="muted">Geral = qualquer posição. Pode marcar mais de uma.</p></div>
    </div>
    <div class="olh-rodape"><span>Olheiro de ${s.n} estrela${s.n > 1 ? 's' : ''} · ${temporadas(s.temporadas)} · ${esc(posTexto(s.pos))} · <b>${money(precoOlheiro(c, s.n, s.temporadas))}</b></span>
      <button type="button" class="btn" data-acao="olhPasso|mapa">Escolher país no mapa</button></div>`;
}
function htmlMapa(c, s) {
  const m = MAPAS[s.mapa];
  const pino = ([nome, x, y, zoom, esquerda]) => {
    const on = s.pais === nome;
    return `<button type="button" class="olh-pino${on ? ' on' : ''}${esquerda ? ' esq' : ''}" style="left:${x}%;top:${y}%" aria-pressed="${on}"
      data-acao="${zoom ? `olhMapa|${zoom}` : `olhPais|${nome}`}"${zoom ? ` aria-label="Aproximar a Europa (5 países)"` : ''}><i aria-hidden="true"></i><span class="olh-pino-nome">${zoom ? 'Europa · 5 países' : nome}</span></button>`;
  };
  const ligas = s.pais ? ligasOlheiro().filter(l => l.pais === s.pais) : [];
  const liga = l => {
    const ok = alcanca(s.n, l), on = s.liga === l.id;
    return `<button type="button" class="olh-liga${on ? ' on' : ''}" aria-pressed="${on}" data-acao="olhLiga|${l.id}"${ok ? '' : ' disabled'}>
      <b>${esc(l.nome)}</b><small class="${ok ? 'muted' : 'olh-trava'}">${ok ? (l.div === 1 ? 'Divisão principal' : `${l.div}ª divisão`) : 'Este olheiro não alcança: escolha um de mais estrelas'}</small></button>`;
  };
  const escolhida = s.liga && ligaOlheiro(s.liga);
  return `<div class="olh-mapa-area">
      <div class="olh-mapa-col">
        <div class="olh-mapa-topo"><span class="muted">${s.mapa === 'europa' ? 'Europa: clique no país.' : 'Clique no Brasil ou na Europa.'}</span>
          ${s.mapa === 'europa' ? '<button type="button" class="btn sec sm" data-acao="olhMapa|mundo">Ver o mundo</button>' : ''}</div>
        <div class="olh-mapa"><img src="${m.img}" alt="${esc(m.alt)}" width="1000" height="520">${m.pinos.map(pino).join('')}</div>
        <div class="chips olh-paises" role="group" aria-label="Países">${m.pinos.map(([nome, , , zoom]) => zoom ? `<button type="button" class="chip" data-acao="olhMapa|${zoom}">Europa</button>` : `<button type="button" class="chip${s.pais === nome ? ' on' : ''}" aria-pressed="${s.pais === nome}" data-acao="olhPais|${nome}">${nome}</button>`).join('')}</div>
        <p class="muted">Em verde, os países com liga no jogo. Clique no mapa ou no nome.</p>
      </div>
      <div class="olh-lado">
        ${s.pais ? `<h3 class="olh-pais">${esc(s.pais)}</h3><div class="olh-ligas" role="group" aria-label="Ligas de ${esc(s.pais)}">${ligas.map(liga).join('')}</div>`
          : '<p class="olh-vazio muted">Clique em um país no mapa para ver as ligas dele.</p>'}
        <div class="olh-total"><span class="muted">Olheiro de ${s.n} estrela${s.n > 1 ? 's' : ''} · ${temporadas(s.temporadas)} · ${esc(posTexto(s.pos))}${escolhida ? ` · ${esc(escolhida.nome)}` : ''}</span>
          <span class="olh-total-linha"><span class="muted">Total</span><b class="olh-preco">${money(precoOlheiro(c, s.n, s.temporadas))}</b></span>
          <span class="acoes"><button type="button" class="btn sec" data-acao="olhPasso|loja">Voltar</button>
            <button type="button" class="btn" data-acao="olhConfirmar"${escolhida ? '' : ' disabled'}>Confirmar liga e contratar</button></span></div>
      </div>
    </div>`;
}
function htmlJanela() {
  const c = userClub(), s = estado(), loja = s.passo === 'loja';
  return `<div class="olh-janela"><div class="olh-cab"><span class="muted">Passo ${loja ? 1 : 2} de 2</span>
      <h2>${loja ? 'Escolha o olheiro' : 'Onde ele vai observar'}</h2>
      <button type="button" class="btn fantasma icone-so" data-acao="olhFechar" aria-label="Fechar">${icone('fechar', { tam: 20 })}</button></div>
    ${loja ? htmlLoja(c, s) : htmlMapa(c, s)}</div>`;
}
// repinta a janela aberta sem perder o foco do botão tocado
function pintar() {
  const box = document.getElementById('mbox'), ativo = document.activeElement?.dataset?.acao;
  if (!box?.querySelector?.('.olh-janela')) { openModal(htmlJanela()); return }
  box.innerHTML = htmlJanela();
  if (ativo) [...box.querySelectorAll('[data-acao]')].find(b => b.dataset.acao === ativo)?.focus({ preventScroll: true });
}
export function abrirOlheiros() { ui.olh = null; estado(); openModal(htmlJanela()) }
export function olhFechar() { ui.olh = null; closeModal() }
export function olhNivel(n) { const s = estado(); s.n = Number(n); if (s.liga && !alcanca(s.n, ligaOlheiro(s.liga))) s.liga = null; pintar() }
export function olhContrato(t) { estado().temporadas = Number(t); pintar() }
export function olhPos(id) {
  const s = estado();
  if (id === 'geral') s.pos = ['geral'];
  else { const p = s.pos.filter(x => x !== 'geral'); s.pos = p.includes(id) ? p.filter(x => x !== id) : [...p, id]; if (!s.pos.length) s.pos = ['geral'] }
  pintar();
}
export function olhPasso(p) { estado().passo = p === 'mapa' ? 'mapa' : 'loja'; pintar() }
export function olhMapa(m) { const s = estado(); s.mapa = m === 'europa' ? 'europa' : 'mundo'; pintar() }
export function olhPais(nome) { const s = estado(); s.pais = nome; s.liga = null; pintar() }
export function olhLiga(id) { const s = estado(), l = ligaOlheiro(id); if (l && alcanca(s.n, l)) { s.liga = id; pintar() } }
export function olhConfirmar() {
  const s = estado(); if (!s.liga) return;
  const a = { n: s.n, temporadas: s.temporadas, pos: s.pos, liga: s.liga };
  if (ui.liga) { olhFechar(); return mercadoLiga({ tipo: 'contratarOlheiro', ...a }) }
  const r = contratarOlheiro(a);
  if (!r.erro) olhFechar();
  feito(r, r.msg);
}
