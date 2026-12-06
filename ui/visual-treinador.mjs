import { esc } from '../core/utils.mjs';

export const VISUAIS_TREINADOR = {
  curto: 'Cabelo curto',
  cacheado: 'Cabelo cacheado',
  barba: 'Barba',
  grisalho: 'Cabelo grisalho'
};

export function retratoTreinador(visual) {
  if (!Object.hasOwn(VISUAIS_TREINADOR, visual)) return '';
  return `<img class="retrato-treinador" src="img/treinadores/${visual}.jpg" alt="${esc(VISUAIS_TREINADOR[visual])}" width="560" height="700">`;
}
