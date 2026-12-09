/* ================= #542: foto do jogador =================
   A foto da API-Football fica por cima da camisa do clube. Os elencos importados sem p.photo usam o ID original
   para montar o endereço da foto. Se ela não estiver disponível, aparece a camisa. */
import { corOk } from '../../core/dados.mjs';
import { clubeDe } from '../../core/estrangeiros.mjs';
import { atributosDe } from '../../core/posicoes.mjs';
import { esc } from '../../core/utils.mjs';
import { contraste } from '../tema.mjs';

const BRANCO = '#ffffff', ESCURO = '#0b0e11';
// só fotos do servidor de imagens da API-Football (vêm dos dados); outro endereço vira camisa
const fotoValida = u => typeof u === 'string' && /^https:\/\/media\.api-sports\.io\/football\/players\/\d+\.png$/.test(u);

/** Camisa em SVG na cor do clube, com o número em branco ou quase preto (o que contrastar mais). */
export function camisaSvg(cor, numero) {
  const c = corOk(cor) ? cor : '#5a6b63', tinta = contraste(BRANCO, c) >= contraste(ESCURO, c) ? BRANCO : ESCURO;
  const n = Number.isInteger(numero) && numero > 0 && numero < 1000 ? String(numero) : '';
  return `<svg class="camisa-svg" viewBox="0 0 40 40" aria-hidden="true" focusable="false"><path d="M14 5 8 7.5 2.5 13l4 6 3.5-2.4V36h20V16.6l3.5 2.4 4-6L32 7.5 26 5c-1.2 2.6-3.4 4-6 4s-4.8-1.4-6-4Z" fill="${c}" stroke="${tinta}" stroke-opacity=".35" stroke-width="1"/>${n ? `<text x="20" y="${n.length > 2 ? 29 : 30}" text-anchor="middle" font-size="${n.length > 2 ? 9 : 12}" font-weight="800" fill="${tinta}">${n}</text>` : ''}</svg>`;
}

/** Foto do jogador (ou a camisa do clube). c = clube que dá a cor da camisa; sem ele, o clube do jogador. */
export function fotoJogador(p, c = clubeDe(p.clubId)) {
  const idApi = /^p([1-9]\d*)$/.exec(p.id)?.[1];
  const url = p.photo ?? (idApi && `https://media.api-sports.io/football/players/${idApi}.png`);
  const img = fotoValida(url) ? `<img src="${esc(url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">` : '';
  return `<span class="foto-jog" aria-hidden="true">${camisaSvg(c?.color, Number(p.number))}${img}</span>`;
}

// #543: sigla de cada atributo nos chips das listas (o nome inteiro vai no title e para o leitor de tela)
const SIGLA_ATRIB = { vel: 'VEL', cruz: 'CRU', marc: 'MAR', aereo: 'AÉR', passe: 'PAS', drible: 'DRI', fin: 'FIN', visao: 'VIS', fisico: 'FÍS', refl: 'REF', jogoPes: 'PÉS' };
/** Os dois atributos que mais pesam na posição do jogador, em chips (Elenco e Mercado). */
export function chipsAtributos(p) {
  const chips = atributosDe(p).slice(0, 2).map(a =>
    `<span class="atr" title="${a.nome}"><span aria-hidden="true">${SIGLA_ATRIB[a.k] || a.k}</span><span class="sr">${a.nome}</span> <b>${a.v}</b></span>`);
  return `<span class="atrs">${chips.join('')}</span>`;
}
