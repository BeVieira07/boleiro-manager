/* ================= #541: a interface nas cores do clube do técnico =================
   Da cor do clube (c.color; nos estrangeiros, tirada do escudo por scripts/cores-escudos.mjs) saem os tokens de acento que
   css/tema.css usa no botão principal, no item ativo do menu, nos chips marcados e no seu clube nas listas. O verde continua
   onde significa "bom" (vitória, ok, overall alto). Clube preto, branco ou cinza usa prata.
   Contraste garantido (teste em tests/tema.test.mjs, com todos os clubes): o acento aparece no fundo (3:1), o texto sobre ele
   passa 4,5:1, e o acento claro (texto sobre os painéis e sobre o fundo tingido) também. Fora do jogo fica o verde do Boleiro. */

// fundos neutros de css/style.css (--bg, --painel, --painel2): o tema é calculado contra eles
export const FUNDOS = { bg: '#0d1013', painel: '#151a1f', painel2: '#1b2228' };
export const PRATA = '#cfd6dd', BRANCO = '#ffffff', ESCURO = '#0b0e11';
// valores de :root em css/tema.css (o verde do Boleiro), para quando não há clube
export const TEMA_PADRAO = { '--acento': '#2fbf71', '--acento-texto': '#06180d', '--acento-claro': '#bff3d4', '--acento-esc': '#1c3d2c', '--acento-fundo': '#13221b' };

const rgb = h => {
  let x = String(h).replace('#', ''); if (x.length === 3) x = [...x].map(c => c + c).join('');
  return [0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16));
};
const hex = c => '#' + c.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
const lum = h => {
  const [r, g, b] = rgb(h).map(v => v / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) };
const mistura = (a, b, t) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => v * t + B[i] * (1 - t))) }; // t de a
// clareia subindo a luminosidade em HSL (mantém tom e saturação: o grená continua grená); 30 passos chegam ao branco
function clarear(h, passo = 0.035) {
  const [r, g, b] = rgb(h).map(v => v / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let l = (max + min) / 2;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  const t = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  l = Math.min(1, l + passo);
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((t % 2) - 1)), m = l - c / 2;
  const [p, q, u] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(t) % 6];
  return hex([p + m, q + m, u + m].map(v => v * 255));
}

/** Cor sem tom (preto, branco, cinza): diferença pequena entre os canais. */
export function semCor(h) {
  const c = rgb(h), max = Math.max(...c), min = Math.min(...c);
  return max - min < 40 || (max - min) / (max || 1) < 0.2;
}

/** Tokens de acento para a cor do clube. Todos em hex. */
export function temaDoClube(cor) {
  if (!/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(cor || ''))) return { ...TEMA_PADRAO };
  let acento = semCor(cor) ? PRATA : hex(rgb(cor));
  // 1. visível nos fundos (3:1, componente de interface)
  for (let i = 0; i < 30 && contraste(acento, FUNDOS.painel2) < 3; i++) acento = clarear(acento);
  // 2. texto do botão: branco ou quase preto; se nenhum passa 4,5:1, clareia até o escuro passar
  let texto = contraste(BRANCO, acento) >= contraste(ESCURO, acento) ? BRANCO : ESCURO;
  if (contraste(texto, acento) < 4.5) { texto = ESCURO; for (let i = 0; i < 30 && contraste(ESCURO, acento) < 4.5; i++) acento = clarear(acento) }
  // 3. fundo tingido (chip marcado, seu jogo, item ativo das abas) e fundo bem leve (cabeçalho)
  const esc = mistura(acento, FUNDOS.painel, 0.28), fundo = mistura(acento, FUNDOS.bg, 0.12);
  // 4. acento claro: texto sobre painel, painel2 e o fundo tingido
  let claro = acento;
  for (let i = 0; i < 30 && Math.min(contraste(claro, FUNDOS.painel2), contraste(claro, esc), contraste(claro, fundo)) < 4.5; i++) claro = clarear(claro);
  return { '--acento': acento, '--acento-texto': texto, '--acento-claro': claro, '--acento-esc': esc, '--acento-fundo': fundo };
}

let aplicado = null;
/** Põe os tokens do clube no documento (c = clube do técnico; sem clube, volta ao verde). */
export function aplicarTema(c) {
  const estilo = globalThis.document?.documentElement?.style;
  if (!estilo?.setProperty) return;
  const cor = c?.color || null;
  if (cor === aplicado) return;
  aplicado = cor;
  const tokens = cor ? temaDoClube(cor) : null;
  for (const k of Object.keys(TEMA_PADRAO)) tokens ? estilo.setProperty(k, tokens[k]) : estilo.removeProperty(k);
}
