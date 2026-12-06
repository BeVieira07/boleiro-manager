/* ================= #542: foto do jogador =================
   A foto real (p.photo: os dados do Brasileirão têm a de quase todos) fica por cima de uma camisa desenhada nas cores do
   clube, com o número. Sem foto (base, copas, Europa, gerados) ou se ela não carregar, aparece a camisa. Decorativa
   (aria-hidden): o nome do jogador está sempre ao lado. */
import { corOk } from '../../core/dados.mjs';
import { clubeDe } from '../../core/estrangeiros.mjs';
import { esc } from '../../core/utils.mjs';
import { contraste } from '../tema.mjs';

const BRANCO = '#ffffff', ESCURO = '#0b0e11';
// só fotos do servidor de imagens da API-Football (vêm dos dados); outro endereço vira camisa
const fotoValida = u => typeof u === 'string' && /^https:\/\/media\.api-sports\.io\/football\/players\/\d+\.png$/.test(u);

/** Camisa em SVG na cor do clube, com o número em branco ou quase preto (o que contrastar mais). */
export function camisaSvg(cor, numero) {
  const c = corOk(cor) ? cor : '#5a6b63', tinta = contraste(BRANCO, c) >= contraste(ESCURO, c) ? BRANCO : ESCURO;
  const n = Number.isInteger(numero) && numero > 0 && numero < 1000 ? String(numero) : '';
  return `<svg class="camisa" viewBox="0 0 40 40" aria-hidden="true" focusable="false"><path d="M14 5 8 7.5 2.5 13l4 6 3.5-2.4V36h20V16.6l3.5 2.4 4-6L32 7.5 26 5c-1.2 2.6-3.4 4-6 4s-4.8-1.4-6-4Z" fill="${c}" stroke="${tinta}" stroke-opacity=".35" stroke-width="1"/>${n ? `<text x="20" y="${n.length > 2 ? 29 : 30}" text-anchor="middle" font-size="${n.length > 2 ? 9 : 12}" font-weight="800" fill="${tinta}">${n}</text>` : ''}</svg>`;
}

/** Foto do jogador (ou a camisa do clube). c = clube que dá a cor da camisa; sem ele, o clube do jogador. */
export function fotoJogador(p, c = clubeDe(p.clubId)) {
  const img = fotoValida(p.photo) ? `<img src="${esc(p.photo)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">` : '';
  return `<span class="foto-jog" aria-hidden="true">${camisaSvg(c?.color, Number(p.number))}${img}</span>`;
}
