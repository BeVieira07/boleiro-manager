/* ================= estádio do clube (#550) =================
   Cartão do Painel com a foto (ou o desenho nas cores do clube, quando não há foto ou ela não carrega), o nome, a cidade,
   a capacidade e o público em casa na temporada. O público de cada jogo é calculado em core/estadio.mjs.
   #552: no mesmo cartão, o preço do ingresso (com a prévia do próximo jogo em casa) e a reforma do estádio. */
import { INGRESSOS, NIVEIS_ESTADIO, capacidade, custoReforma, escolherIngresso, estadioDe, ingressoDe, manutencaoEstadio, nivelEstadio, publicoDoJogo, reformarEstadio, regraEstadio, rendaDoJogo } from '../../core/estadio.mjs';
import { S, bilheteriaBase, clubById, userClub } from '../../core/estado.mjs';
import { corOk } from '../../core/dados.mjs';
import { esc, money } from '../../core/utils.mjs';
import { confirmar } from '../avisos.mjs';
import { ui } from '../estado.mjs';
import { icone } from '../icones.mjs';
import { mercadoLiga } from '../liga/ligajogo.mjs';
import { feito } from './mercado.mjs';

export const milhar = n => Math.round(n).toLocaleString('pt-BR');

/** Desenho do estádio nas cores do clube: fica por baixo da foto e aparece quando ela falta. */
export function estadioSvg(c) {
  const cor = corOk(c?.color) ? c.color : '#5a6772', id = `est-${esc(c?.id ?? 'x')}`;
  return `<svg class="estadio-svg" viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    <defs><pattern id="${id}" width="8" height="6" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.6" fill="${cor}"/><circle cx="6" cy="5" r="1.4" fill="#e9eef2" opacity=".55"/></pattern></defs>
    <rect width="320" height="160" fill="#0f1418"/>
    <rect x="0" y="22" width="320" height="10" fill="${cor}"/>
    <path d="M0 32H320L298 92H22Z" fill="${cor}" opacity=".3"/><path d="M0 32H320L298 92H22Z" fill="url(#${id})"/>
    <path d="M22 92H298L320 160H0Z" fill="#1d6b3c"/><path d="M160 92V160M22 92H298" stroke="#e9eef2" stroke-opacity=".45" stroke-width="2" fill="none"/>
    <ellipse cx="160" cy="124" rx="34" ry="12" stroke="#e9eef2" stroke-opacity=".45" stroke-width="2" fill="none"/>
    <path d="M14 0V22M306 0V22" stroke="#9aa6b0" stroke-width="3"/><rect x="6" y="0" width="16" height="7" fill="#fff6c8"/><rect x="298" y="0" width="16" height="7" fill="#fff6c8"/>
  </svg>`;
}
/** Foto do estádio por cima do desenho; se a foto não carregar, ela some e o desenho aparece. */
export function fotoEstadioHtml(c, e = estadioDe(c), { entrada = false } = {}) {
  // #563: crédito da foto do Commons (autor e licença); some junto com a foto se ela não carregar (CSS: só depois do img)
  const credito = !entrada && e.foto && e.pagina ? `<p class="estadio-credito">Foto: ${esc(e.credito || 'Wikimedia Commons')} · <a href="${esc(e.pagina)}" target="_blank" rel="noopener">Commons</a></p>` : '';
  const carga = entrada ? 'fetchpriority="high" onload="this.classList.add(\'foto-carregada\')"' : 'loading="lazy"';
  return `<div class="estadio-foto">${estadioSvg(c)}${e.foto ? `<img src="${esc(e.foto)}" alt="" ${carga} decoding="async" onerror="this.remove()">${credito}` : ''}</div>`;
}

/** Jogos em casa do clube nesta temporada que já têm público. */
const jogosEmCasa = c => S.fixtures.slice(0, S.round).flat().filter(g => g.h === c.id && g.pub && g.hg != null && !g.neutro);

export function cartaoEstadio(c) {
  const e = estadioDe(c), casa = jogosEmCasa(c), cap = capacidade(c);
  const media = casa.length ? casa.reduce((s, g) => s + g.pub, 0) / casa.length : 0, ultimo = casa.at(-1);
  const lotou = casa.filter(g => g.pub >= cap * 0.98).length;
  return `<section class="card estadio-card" aria-labelledby="estadio-nome">
    ${fotoEstadioHtml(c, e)}
    <div class="estadio-info"><h2 class="t3" id="estadio-nome">${esc(e.nome)}</h2>
      <p class="muted">${e.cidade ? `${esc(e.cidade)} · ` : ''}${milhar(cap)} lugares</p>
      ${casa.length ? `<dl class="estadio-numeros">
        <div><dt>Público médio</dt><dd>${milhar(media)} <small>${Math.round(media / cap * 100)}% cheio</small></dd></div>
        <div><dt>Último em casa</dt><dd>${milhar(ultimo.pub)} <small>vs ${esc(clubById(ultimo.a)?.short || '')}</small></dd></div>
        <div><dt>Lotou</dt><dd>${lotou} <small>de ${casa.length} jogos</small></dd></div>
      </dl>` : '<p class="muted estadio-vazio">O público aparece aqui depois do primeiro jogo em casa.</p>'}
      ${blocoIngresso(c)}${blocoReforma(c, casa.length >= 3 && lotou / casa.length < 0.3)}</div></section>`;
}

/* ---------- #552: preço do ingresso e reforma ---------- */
const mil = n => (n >= 10000 ? `${Math.round(n / 1000)} mil` : n >= 1000 ? `${(n / 1000).toFixed(1).replace('.', ',')} mil` : String(Math.round(n)));
function proximoEmCasa(c) {
  for (let r = S.round; r < S.fixtures.length; r++) { const g = S.fixtures[r]?.find(x => x.h === c.id && x.hg == null && !x.neutro); if (g) return { g, r } }
  return null;
}
// três botões; cada um mostra o público e a renda que o próximo jogo em casa teria com aquele preço
function blocoIngresso(c) {
  const atual = ingressoDe(c), prox = proximoEmCasa(c), A = prox && clubById(prox.g.a);
  const opcao = ([id, ing]) => {
    const on = ing === atual, H = { ...c, ingresso: id }, pub = prox && publicoDoJogo(prox.g, H, A, prox.r);
    const previa = prox ? `<small>${icone('pessoas', { tam: 12 })}${mil(pub)}<span class="sr"> torcedores</span></small><small>≈ ${money(rendaDoJogo(H, { ...prox.g, pub }, bilheteriaBase(c)))}</small>` : '';
    return `<button type="button" class="ingresso${on ? ' on' : ''}" aria-pressed="${on}" data-acao="ingressoEstadio|${id}"><b>${ing.nome}</b>${previa}</button>`;
  };
  return `<div class="estadio-bloco"><h3 class="t3">Preço do ingresso</h3>
    <div class="ingressos" role="group" aria-label="Preço do ingresso">${Object.entries(INGRESSOS).map(opcao).join('')}</div>
    <p class="muted">${esc(atual.desc)}${prox ? ` Prévia do próximo jogo em casa, contra ${esc(A.name)}.` : ''}</p></div>`;
}
const efeitosReforma = (c, n) => {
  const r = NIVEIS_ESTADIO[n - 1], pct = x => (x ? `+${Math.round(x * 100)}%` : 'Normal');
  return [['Lugares', milhar(capacidade(c, n))], ['Renda por torcedor', pct(r.renda)], ['Público', pct(r.atrai)], ['Manutenção', r.manut ? `${money(manutencaoEstadio(c, n))}/ano` : 'Sem custo']];
};
function blocoReforma(c, poucoCheio) {
  const n = nivelEstadio(c), max = NIVEIS_ESTADIO.length, custo = custoReforma(c), agora = efeitosReforma(c, n), depois = n < max ? efeitosReforma(c, n + 1) : null;
  return `<div class="estadio-bloco"><div class="card-topo"><h3 class="t3">Estrutura</h3>
      <span class="base-pips" role="img" aria-label="Nível ${n} de ${max}">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}<b>${esc(regraEstadio(c).nome)}</b></span></div>
    <div class="tw"><table><thead><tr><th scope="col">Efeito</th><th scope="col">Agora</th>${depois ? `<th scope="col">${esc(NIVEIS_ESTADIO[n].nome)}</th>` : ''}</tr></thead>
      <tbody>${agora.map(([k, v], i) => `<tr><td class="muted">${k}</td><td>${v}</td>${depois ? `<td${depois[i][1] !== v && k !== 'Manutenção' ? ' class="melhora"' : ''}>${depois[i][1]}</td>` : ''}</tr>`).join('')}</tbody></table></div>
    ${poucoCheio && depois ? '<p class="muted">O estádio quase nunca lota: os lugares a mais rendem pouco, a renda por torcedor e o público rendem sempre.</p>' : ''}
    ${depois ? `<div class="acoes"><button type="button" class="btn" data-acao="reformarNoEstadio"${c.balance < custo ? ' disabled title="Caixa insuficiente"' : ''}>Reformar por ${money(custo)}</button>
      <span class="muted">Caixa: ${money(c.balance)}</span></div>` : '<p class="muted">Estádio no nível máximo.</p>'}</div>`;
}
export function ingressoEstadio(id) {
  if (!Object.hasOwn(INGRESSOS, id) || ingressoDe(userClub()) === INGRESSOS[id]) return;
  if (ui.liga) return mercadoLiga({ tipo: 'ingresso', ingresso: id });
  const r = escolherIngresso(id); feito(r, r.msg);
}
export function reformarNoEstadio() {
  const c = userClub(), custo = custoReforma(c); if (custo == null) return;
  const n = nivelEstadio(c) + 1, r = NIVEIS_ESTADIO[n - 1];
  confirmar({ titulo: `Reformar o estádio por ${money(custo)}?`, texto: `${r.nome}: ${milhar(capacidade(c, n))} lugares, +${Math.round(r.renda * 100)}% de renda por torcedor e +${Math.round(r.atrai * 100)}% de público. A manutenção passa a ${money(manutencaoEstadio(c, n))} por temporada, cobrada na virada.`, ok: 'Reformar' }, () => {
    if (ui.liga) return mercadoLiga({ tipo: 'reformarEstadio' });
    const x = reformarEstadio(); feito(x, x.msg);
  });
}

/** Linha "Estádio · público" do jogo g (ao vivo e resultados). Vazia em jogo sem público. */
export function linhaPublico(g, classe = 'publico-jogo') {
  if (!g?.pub) return '';
  const nome = g.neutro ? 'Campo neutro' : estadioDe(clubById(g.h)).nome;
  return `<p class="${classe}">${icone('estadio', { tam: 14 })}<span>${esc(nome)}</span> · <b>${milhar(g.pub)}</b> torcedores</p>`;
}
