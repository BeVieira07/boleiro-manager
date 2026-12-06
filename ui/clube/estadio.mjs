/* ================= estádio do clube (#550) =================
   Cartão do Painel com a foto (ou o desenho nas cores do clube, quando não há foto ou ela não carrega), o nome, a cidade,
   a capacidade e o público em casa na temporada. O público de cada jogo é calculado em core/estadio.mjs. */
import { estadioDe } from '../../core/estadio.mjs';
import { S, clubById } from '../../core/estado.mjs';
import { corOk } from '../../core/dados.mjs';
import { esc } from '../../core/utils.mjs';
import { icone } from '../icones.mjs';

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
export function fotoEstadioHtml(c, e = estadioDe(c)) {
  return `<div class="estadio-foto">${estadioSvg(c)}${e.foto ? `<img src="${esc(e.foto)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : ''}</div>`;
}

/** Jogos em casa do clube nesta temporada que já têm público. */
const jogosEmCasa = c => S.fixtures.slice(0, S.round).flat().filter(g => g.h === c.id && g.pub && g.hg != null && !g.neutro);

export function cartaoEstadio(c) {
  const e = estadioDe(c), casa = jogosEmCasa(c);
  const media = casa.length ? casa.reduce((s, g) => s + g.pub, 0) / casa.length : 0, ultimo = casa.at(-1);
  return `<section class="card estadio-card" aria-labelledby="estadio-nome">
    ${fotoEstadioHtml(c, e)}
    <div class="estadio-info"><h2 class="t3" id="estadio-nome">${esc(e.nome)}</h2>
      <p class="muted">${e.cidade ? `${esc(e.cidade)} · ` : ''}${milhar(e.cap)} lugares</p>
      ${casa.length ? `<dl class="estadio-numeros">
        <div><dt>Público médio</dt><dd>${milhar(media)} <small>${Math.round(media / e.cap * 100)}% cheio</small></dd></div>
        <div><dt>Último em casa</dt><dd>${milhar(ultimo.pub)} <small>vs ${esc(clubById(ultimo.a)?.short || '')}</small></dd></div>
      </dl>` : '<p class="muted estadio-vazio">O público aparece aqui depois do primeiro jogo em casa.</p>'}</div></section>`;
}

/** Linha "Estádio · público" do jogo g (ao vivo e resultados). Vazia em jogo sem público. */
export function linhaPublico(g, classe = 'publico-jogo') {
  if (!g?.pub) return '';
  const nome = g.neutro ? 'Campo neutro' : estadioDe(clubById(g.h)).nome;
  return `<p class="${classe}">${icone('estadio', { tam: 14 })}<span>${esc(nome)}</span> · <b>${milhar(g.pub)}</b> torcedores</p>`;
}
