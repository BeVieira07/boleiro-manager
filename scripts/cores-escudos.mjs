// #541: cor principal de cada clube tirada do escudo local (img/escudos), para quem não tem cor própria nos dados
// (estrangeiros das copas e europeus). Sem dependências: lê o PNG com o zlib do Node.
// data/cores-manual.json corrige à mão os escudos que enganam (vale mais).
// Uso: node scripts/cores-escudos.mjs  → grava data/cores-escudos.json ({ id do clube: '#rrggbb' }); depois npm run dados:padrao.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';

/** Pixels RGBA (0-255) de um PNG não entrelaçado: tipos de cor 0, 2, 3, 4 e 6; profundidade 1 a 16 bits. */
export function lerPng(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('não é PNG');
  let i = 8, larg = 0, alt = 0, bits = 8, tipo = 6, entrel = 0, paleta = null, alfaPaleta = null;
  const idat = [];
  while (i < buf.length) {
    const n = buf.readUInt32BE(i), nome = buf.toString('latin1', i + 4, i + 8), d = buf.subarray(i + 8, i + 8 + n);
    if (nome === 'IHDR') { larg = d.readUInt32BE(0); alt = d.readUInt32BE(4); bits = d[8]; tipo = d[9]; entrel = d[12] }
    else if (nome === 'PLTE') paleta = d;
    else if (nome === 'tRNS') alfaPaleta = d;
    else if (nome === 'IDAT') idat.push(d);
    else if (nome === 'IEND') break;
    i += 12 + n;
  }
  if (entrel) throw new Error('PNG entrelaçado');
  const canais = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[tipo];
  const bpp = Math.max(1, (canais * bits) >> 3), linha = Math.ceil((larg * canais * bits) / 8);
  const cru = inflateSync(Buffer.concat(idat)), dados = Buffer.alloc(linha * alt);
  for (let y = 0; y < alt; y++) { // desfaz os filtros de cada linha
    const f = cru[y * (linha + 1)], src = y * (linha + 1) + 1, dst = y * linha;
    for (let x = 0; x < linha; x++) {
      const a = x >= bpp ? dados[dst + x - bpp] : 0, b = y ? dados[dst - linha + x] : 0, c = x >= bpp && y ? dados[dst - linha + x - bpp] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const pred = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f];
      dados[dst + x] = (cru[src + x] + pred) & 255;
    }
  }
  const amostra = (y, k) => { // k-ésima amostra da linha y, já em 0-255
    if (bits === 16) return dados[y * linha + k * 2];
    if (bits === 8) return dados[y * linha + k];
    const byte = dados[y * linha + ((k * bits) >> 3)], desl = 8 - bits - ((k * bits) & 7);
    const v = (byte >> desl) & ((1 << bits) - 1);
    return tipo === 3 ? v : Math.round((v * 255) / ((1 << bits) - 1));
  };
  const px = new Uint8Array(larg * alt * 4);
  for (let y = 0; y < alt; y++) for (let x = 0; x < larg; x++) {
    const o = (y * larg + x) * 4, k = x * canais;
    let r, g, b, al = 255;
    if (tipo === 3) { const j = amostra(y, k); r = paleta[j * 3]; g = paleta[j * 3 + 1]; b = paleta[j * 3 + 2]; al = alfaPaleta && j < alfaPaleta.length ? alfaPaleta[j] : 255 }
    else if (tipo === 0 || tipo === 4) { r = g = b = amostra(y, k); if (tipo === 4) al = amostra(y, k + 1) }
    else { r = amostra(y, k); g = amostra(y, k + 1); b = amostra(y, k + 2); if (tipo === 6) al = amostra(y, k + 3) }
    px[o] = r; px[o + 1] = g; px[o + 2] = b; px[o + 3] = al;
  }
  return { larg, alt, px };
}

const hex = (r, g, b) => '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');

/** Cor principal do escudo: o tom (de 24 faixas) com mais pixels vivos. Escudo quase sem cor (preto, branco, cinza) → '#222'. */
export function corDoEscudo({ px }) {
  const faixas = Array.from({ length: 24 }, () => ({ n: 0, r: 0, g: 0, b: 0 }));
  let opacos = 0, vivos = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 200) continue;
    opacos++;
    const r = px[i], g = px[i + 1], b = px[i + 2], max = Math.max(r, g, b), min = Math.min(r, g, b);
    if (max < 50 || (max - min) / max < 0.35) continue; // escuro demais ou pouco saturado
    vivos++;
    const d = max - min, h = (max === r ? (g - b) / d + 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) % 6;
    const f = faixas[Math.floor(h * 4) % 24];
    f.n++; f.r += r; f.g += g; f.b += b;
  }
  if (!opacos || vivos < opacos * 0.08) return '#222';
  // dourado/amarelo (45° a 75°: faixas 3 e 4) costuma ser borda, coroa ou estrela: vale menos que as cores do clube
  const peso = (x, k) => x.n * (k === 3 || k === 4 ? 0.45 : 1);
  const f = faixas.reduce((m, x, k) => (peso(x, k) > peso(m, faixas.indexOf(m)) ? x : m));
  return hex(f.r / f.n, f.g / f.n, f.b / f.n);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const cores = {};
  for (const arq of readdirSync('img/escudos').filter(a => a.endsWith('.png')).sort()) {
    const id = arq.replace(/^eu-/, 'e').replace(/\.png$/, ''); // c2315.png → c2315; eu-542.png → e542
    try { cores[id] = corDoEscudo(lerPng(readFileSync(`img/escudos/${arq}`))) } catch (e) { console.log(`${arq}: ${e.message}`) }
  }
  const manual = JSON.parse(readFileSync('data/cores-manual.json', 'utf8'));
  for (const [id, cor] of Object.entries(manual)) if (!id.startsWith('_')) cores[id] = cor;
  writeFileSync('data/cores-escudos.json', JSON.stringify(cores, null, 1) + '\n');
  console.log(`data/cores-escudos.json: ${Object.keys(cores).length} escudos, ${Object.values(cores).filter(c => c === '#222').length} sem cor viva.`);
}
