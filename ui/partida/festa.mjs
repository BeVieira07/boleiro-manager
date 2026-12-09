/* ================= animações do jogo ao vivo (#551) =================
   Entrada no estádio antes do apito, comemoração de gol no cabeçalho e torcida em volta do mini campo.
   Só enfeite: nada aqui muda o jogo. Desligam com a opção "Animações" das Configurações e com o "reduzir movimento"
   do sistema (sem matchMedia, como nos testes, ficam desligadas). */
import { corOk } from '../../core/dados.mjs';
import { estadioDe } from '../../core/estadio.mjs';
import { clubById } from '../../core/estado.mjs';
import { esc } from '../../core/utils.mjs';
import { estadioSvg, fotoEstadioHtml, milhar } from '../clube/estadio.mjs';
import { icone } from '../icones.mjs';
import { prefs } from '../inicio/configuracoes.mjs';
import { crest } from './partida.mjs';

export const INTRO_MS = 2800, FESTA_MS = 2200;
export const animacoesLigadas = () => typeof globalThis.matchMedia === 'function' && prefs().animacoes !== false
  && !globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Entrada: foto do estádio ao fundo, os dois escudos, o nome do estádio e o público contando. Clicar pula. */
export function htmlIntro(v) {
  const H = clubById(v.g.h), A = clubById(v.g.a), e = estadioDe(H);
  return `<div class="vivo-intro" id="av-intro" data-acao="avPularIntro">
    ${v.g.neutro ? `<div class="estadio-foto">${estadioSvg(H)}</div>` : fotoEstadioHtml(H, e, { entrada: true })}
    ${!v.g.neutro && e.foto && e.pagina ? `<p class="intro-credito">Foto: ${esc(e.credito || 'Wikimedia Commons')} · Wikimedia Commons</p>` : ''}
    <div class="intro-conteudo">
      <p class="intro-estadio">${icone('estadio')}${esc(v.g.neutro ? 'Campo neutro' : e.nome)}</p>
      <div class="intro-times">${crest(H, 'g')}<span class="intro-x" aria-hidden="true">x</span><span class="sr">contra</span>${crest(A, 'g')}</div>
      ${v.g.pub ? `<p class="intro-publico"><b id="av-intro-pub">0</b> torcedores</p>` : ''}
      <button type="button" class="btn sec sm" data-acao="avPularIntro">Pular</button>
    </div></div>`;
}
/** O público sobe de 0 ao número do jogo em 1,6 s, pelo tempo desde o começo da entrada (sobrevive a um render). */
export function contarPublico(v, vivo) {
  if (typeof requestAnimationFrame !== 'function') return;
  const passo = () => {
    if (!vivo() || !v.intro) return;
    const n = document.getElementById('av-intro-pub'), t = Math.min(1, (performance.now() - v.intro.inicio) / 1600);
    if (n) n.textContent = milhar(v.g.pub * (1 - (1 - t) ** 3));
    if (t < 1) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}

/** Faixa do gol nas cores de quem marcou, com o autor e confete. Decorativa: o placar já é anunciado ao leitor de tela. */
export function htmlFestaGol(v, side, autor) {
  const c = clubById(v.g[side]), cor = corOk(c.color) ? c.color : 'var(--acento)';
  const confete = Array.from({ length: 24 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${(i % 6) * 0.08}s;--r:${(i * 53) % 360}deg"></i>`).join('');
  return `<div class="gol-festa" id="av-gol" aria-hidden="true" style="--cor:${esc(cor)}">
    <div class="gol-faixa"><b>Gol!</b>${autor ? `<span>${esc(autor)}</span>` : ''}<small>${esc(c.name)}</small></div>
    <div class="gol-confete">${confete}</div></div>`;
}
export function comemorarGol(v, side, autor) {
  if (!animacoesLigadas()) return;
  const cab = document.querySelector('.vivo-cab'); if (!cab?.insertAdjacentHTML) return;
  document.getElementById('av-gol')?.remove();
  cab.insertAdjacentHTML('beforeend', htmlFestaGol(v, side, autor));
  const festa = document.getElementById('av-gol'); setTimeout(() => festa?.remove(), FESTA_MS);
  const torcida = document.querySelector('.mapa-torcida');
  if (torcida) { torcida.classList.remove('festa'); void torcida.offsetWidth; torcida.classList.add('festa') }
}

/** Ocupação do estádio no jogo (0 a 1), para a torcida desenhada em volta do mini campo. */
export const ocupacao = g => (g.pub ? Math.min(1, g.pub / estadioDe(clubById(g.h)).cap) : 0.5);
