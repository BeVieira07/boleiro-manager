// Prêmios de copas em milhões, escalados pela série do clube que recebe.
// Os valores foram calibrados pelo total de uma campanha, incluindo o acúmulo de títulos.
const FATOR_COPAS = { A: 1, B: 0.42, C: 0.22, D: 0.11 };

export function premioPorDivisao(valor, div) {
  // #578: a divisão europeia (GB1, ES2...) vale como a série do mesmo nível no Brasil
  const fator = FATOR_COPAS[div] ?? FATOR_COPAS['ABCD'[Number(String(div).slice(2)) - 1]] ?? 0;
  return Math.round(valor * fator * 1000) / 1000;
}
