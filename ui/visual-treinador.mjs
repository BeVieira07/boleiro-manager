import { esc } from '../core/utils.mjs';

export const VISUAIS_TREINADOR = {
  curto: 'Cabelo curto',
  cacheado: 'Cabelo cacheado',
  barba: 'Barba',
  oculos: 'Óculos de armação retangular',
  bigode: 'Boné verde e bigode',
  ruiva: 'Cabelo ruivo preso',
  raspado: 'Cabeça raspada',
  comprido: 'Cabelo comprido e jaqueta vinho'
};

export function retratoTreinador(visual) {
  // O retrato grisalho continua disponível para carreiras que já o escolheram.
  if (visual !== 'grisalho' && !Object.hasOwn(VISUAIS_TREINADOR, visual)) return '';
  return `<img class="retrato-treinador" src="img/treinadores/${visual}.jpg" alt="${esc(VISUAIS_TREINADOR[visual] ?? 'Cabelo grisalho')}" width="560" height="700">`;
}
