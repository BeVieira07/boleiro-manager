import { esc } from '../core/utils.mjs';

export const VISUAIS_TREINADOR = {
  curto: ['👨🏻', 'Cabelo curto'],
  cacheado: ['👩🏾‍🦱', 'Cabelo cacheado'],
  barba: ['🧔🏽', 'Barba'],
  grisalho: ['👩🏼‍🦳', 'Cabelo grisalho']
};

export function retratoTreinador(visual) {
  if (!Object.hasOwn(VISUAIS_TREINADOR, visual)) return '';
  const [rosto, descricao] = VISUAIS_TREINADOR[visual];
  return `<span class="retrato-treinador" role="img" aria-label="${esc(descricao)}">${rosto}</span>`;
}
