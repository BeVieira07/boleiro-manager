// Gera img/olheiros/mapa-mundo.svg e mapa-europa.svg (#532) a partir do Natural Earth (domínio público), via world-atlas 2.0.2
// (ISC), d3-geo 3.1.1 e topojson-client 3.1.0 instalados FORA do projeto (sem dependência nova): npm i em outra pasta e
// passe o node_modules dela. Imprime as posições dos países, que vão para MAPAS em ui/clube/olheiros.mjs.
// node gerar-mapa.mjs <pasta node_modules> <pasta de saída>
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const [nm, saida] = process.argv.slice(2);
const req = createRequire(path.join(nm, 'x.js'));
const { geoNaturalEarth1, geoMercator, geoPath, geoCentroid } = await import('file:///' + req.resolve('d3-geo').replace(/\\/g, '/'));
const { feature } = req('topojson-client');
const JOGO = { Brazil: 'Brasil', 'United Kingdom': 'Inglaterra', France: 'França', Spain: 'Espanha', Portugal: 'Portugal', Italy: 'Itália' };
const ponto = { 'United Kingdom': [-1.6, 52.6], France: [2.4, 46.8], Spain: [-3.6, 40.2], Portugal: [-8.1, 39.6], Italy: [12.6, 42.9], Brazil: [-51, -10] };
const arred = d => d.replace(/(\d+\.\d)\d+/g, '$1');

function svg(arquivo, nomeTopo, w, h, projecao, recorte) {
  const topo = JSON.parse(fs.readFileSync(req.resolve('world-atlas/' + nomeTopo), 'utf8'));
  const paises = feature(topo, topo.objects.countries).features.filter(f => f.properties.name !== 'Antarctica');
  const alvo = recorte ? { type: 'Feature', geometry: { type: 'Polygon', coordinates: [recorte] } } : { type: 'FeatureCollection', features: paises };
  const proj = projecao().fitExtent([[4, 4], [w - 4, h - 4]], alvo);
  proj.clipExtent([[0, 0], [w, h]]);
  const p = geoPath(proj);
  const caminhos = paises.map(f => {
    const d = p(f); if (!d || d.length < 12) return '';
    const jogo = JOGO[f.properties.name];
    return `<path d="${arred(d)}" fill="${jogo ? '#2c6b45' : '#1d3527'}" stroke="${jogo ? '#7fdca6' : '#2f5a40'}" stroke-width="${jogo ? 1.2 : 0.6}"><title>${jogo || f.properties.name}</title></path>`;
  }).join('');
  fs.writeFileSync(path.join(saida, arquivo), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${caminhos}</svg>`);
  const pos = {};
  for (const [en, pt] of Object.entries(JOGO)) {
    const [x, y] = proj(ponto[en]);
    if (x >= 0 && x <= w && y >= 0 && y <= h) pos[pt] = [+(100 * x / w).toFixed(1), +(100 * y / h).toFixed(1)];
  }
  return { bytes: fs.statSync(path.join(saida, arquivo)).size, pos };
}
const mundo = svg('mapa-mundo.svg', 'countries-110m.json', 1000, 520, geoNaturalEarth1);
// Europa ocidental: do Atlântico à Itália, da Escandinávia ao norte da África
const europa = svg('mapa-europa.svg', 'countries-50m.json', 1000, 520, geoMercator, [[-13, 34], [-13, 60], [22, 60], [22, 34], [-13, 34]]);
// o centro da Europa no mapa-múndi, para o botão que aproxima
const p0 = geoNaturalEarth1().fitExtent([[4, 4], [996, 516]], { type: 'FeatureCollection', features: [] });
console.log(JSON.stringify({ mundo, europa }, null, 1));
