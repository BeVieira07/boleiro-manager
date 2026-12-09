// Mesmo estádio com outro nome? (#563) Usado por scripts/estadios.mjs e scripts/estadios-fotos.mjs.
// Alguma palavra igual, ou o começo igual ("Morumbi" e "MorumBIS"), sem as palavras genéricas; nome só de genéricas
// ("Stadio Olimpico") compara com elas.
const GENERICAS = new Set(['estadio', 'stadium', 'stade', 'stadio', 'estadi', 'arena', 'municipal', 'comunale', 'olimpico', 'olympic', 'park',
  'parque', 'the', 'del', 'des', 'dos', 'das', 'stadion', 'campo', 'nuevo', 'nouveau']);
const todas = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 3);
const palavras = s => { const t = todas(s), p = t.filter(w => !GENERICAS.has(w)); return p.length ? p : t };
const parecida = (x, w) => x === w || (x.length >= 5 && w.length >= 5 && (x.startsWith(w) || w.startsWith(x)));
export function mesmoEstadio(nome, outros) {
  const a = palavras(nome), soGenericas = todas(nome).every(w => GENERICAS.has(w));
  return outros.some(n => (soGenericas ? todas(n) : palavras(n)).some(w => a.some(x => parecida(x, w))));
}
