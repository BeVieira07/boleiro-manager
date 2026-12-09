// Fotos dos estádios pelo Wikidata e o Wikimedia Commons (#563). Grava data/estadios-fotos.json; npm run estadios usa.
// Uso: npm run estadios:fotos   (só rede pública do Wikimedia, sem chave; uns 5 minutos, com pausas quando ele pede)
// 1. clube -> item do Wikidata: artigo da pt.wikipedia dos escudos (Brasil e copas), id do Transfermarkt (P7223) e, para os
//    que sobram, a busca filtrada por clube de futebol (P31 = Q476028) e país. Correção à mão: "clube" em data/estadios-manual.json.
// 2. estádio atual do clube (P115 sem data de fim; o de início mais recente); se não for o que o jogo mostra, o estádio
//    com o nome do jogo (busca filtrada por estádio). Correção à mão: "estadio" (item do Wikidata) em data/estadios-manual.json.
// 3. foto: entre a do Wikidata (P18) e a foto principal (livre) do artigo do estádio nas Wikipédias en, pt, es, it e fr, a mais
//    recente que seja horizontal e tenha pelo menos 800 px. Guarda autor e licença para o crédito.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { mesmoEstadio } from './estadio-nomes.mjs';

const UA = { 'User-Agent': 'estadios-script/1.0', Accept: 'application/json' };
const ler = f => JSON.parse(readFileSync(f, 'utf8'));
const dormir = ms => new Promise(r => setTimeout(r, ms));
async function pedir(u, opcoes = {}) {
  for (let t = 0; t < 8; t++) {
    const r = await fetch(u, { ...opcoes, headers: { ...UA, ...opcoes.headers } }).catch(() => null); // conexão caiu: tenta de novo
    if (r?.ok) return r.json();
    await dormir(Number(r?.headers.get('retry-after')) * 1000 || 8000 * (t + 1)); // 429: o Wikimedia pede para esperar
  }
  throw new Error('Falhou: ' + u.slice(0, 120));
}
const sparql = async q => (await pedir('https://query.wikidata.org/sparql?format=json', {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'query=' + encodeURIComponent(q) })).results.bindings;
const seguir = (red, t) => { for (let n = 0; n < 3 && red[t]; n++) t = red[t]; return t };
const redirecoes = q => Object.fromEntries([...(q.normalized || []), ...(q.redirects || [])].map(r => [r.from, r.to]));

const brasil = ['brasileirao-2024', 'brasileirao-serie-b-2024', 'brasileirao-serie-c-2024', 'brasileirao-serie-d-2024'].flatMap(f => ler(`data/${f}.json`).clubs);
const copas = ler('data/continentais-2024.json').clubs, europa = ler('data/europa-2025.json').clubs;
const manual = existsSync('data/estadios-manual.json') ? ler('data/estadios-manual.json') : {};
const qid = {};
for (const [id, m] of Object.entries(manual)) if (m.clube) qid[id] = m.clube;

// 1a. Brasil e copas: título da pt.wikipedia (data/escudos-wikipedia.json) -> item
const titulos = ler('data/escudos-wikipedia.json'), comTitulo = [...brasil, ...copas].filter(c => titulos[c.id] && !qid[c.id]);
for (let i = 0; i < comTitulo.length; i += 50) {
  const lote = comTitulo.slice(i, i + 50);
  const j = await pedir('https://pt.wikipedia.org/w/api.php?action=query&format=json&prop=pageprops&ppprop=wikibase_item&redirects=1&titles='
    + encodeURIComponent(lote.map(c => titulos[c.id]).join('|')));
  const red = redirecoes(j.query), item = Object.fromEntries(Object.values(j.query.pages).map(p => [p.title, p.pageprops?.wikibase_item]));
  for (const c of lote) { const q = item[seguir(red, titulos[c.id])]; if (q) qid[c.id] = q }
  await dormir(1000);
}
// 1b. Europa: nome -> clube do Transfermarkt do mesmo país (CSV de npm run europa) -> P7223
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/\b(fc|cf|sc|cd|ud|sd|ac|as|ss|us|afc|ca|rc|club|calcio|olympique|stade|de|of|the)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
const tmDe = {};
if (existsSync('data/tmds-clubs-raw.csv.gz')) {
  const tm = gunzipSync(readFileSync('data/tmds-clubs-raw.csv.gz')).toString().split('\n').slice(1)
    .map(l => l.match(/("([^"]*)"|[^,]*)(,|$)/g)?.map(s => s.replace(/,$/, '').replace(/^"|"$/g, '')) || []).filter(l => l[0]);
  for (const c of europa.filter(c => !qid[c.id])) {
    const n = norm(c.name), r = tm.filter(t => t[3]?.startsWith(c.liga.slice(0, 2)) && (norm(t[2]) === n || n.split(' ').every(w => norm(t[2]).split(' ').includes(w))));
    if (r.length === 1) tmDe[c.id] = r[0][0];
  }
  const porTm = Object.fromEntries((await sparql(`SELECT ?tm ?c WHERE { VALUES ?tm { ${Object.values(tmDe).map(x => `"${x}"`).join(' ')} } ?c wdt:P7223 ?tm }`))
    .map(b => [b.tm.value, b.c.value.split('/').pop()]));
  for (const [id, t] of Object.entries(tmDe)) if (porTm[t]) qid[id] = porTm[t];
}
// 1c. o resto: busca filtrada por clube de futebol e país
const PAIS = { GB: 'Q145', ES: 'Q29', IT: 'Q38', FR: 'Q142', PO: 'Q45' };
const BUSCA = { Wolves: 'Wolverhampton Wanderers', QPR: 'Queens Park Rangers', 'Sheffield Utd': 'Sheffield United', 'West Brom': 'West Bromwich Albion',
  Derby: 'Derby County', Coventry: 'Coventry City', Plymouth: 'Plymouth Argyle', Preston: 'Preston North End', Blackburn: 'Blackburn Rovers',
  Sudtirol: 'Südtirol', 'RED Star FC 93': 'Red Star', PAU: 'Pau FC', Mirandes: 'Mirandés', 'Academico Viseu': 'Académico de Viseu',
  'Vitória SC': 'Vitória de Guimarães', Leixoes: 'Leixões' };
const faltam = [...europa.map(c => ({ c, pais: PAIS[c.liga.slice(0, 2)] })), ...brasil.map(c => ({ c, pais: 'Q155' })), ...copas.map(c => ({ c, pais: null }))].filter(x => !qid[x.c.id]);
for (const { c, pais } of faltam) {
  const j = await pedir('https://www.wikidata.org/w/api.php?action=query&list=search&format=json&srlimit=1&srsearch='
    + encodeURIComponent(`${BUSCA[c.name] || c.name} haswbstatement:P31=Q476028${pais ? ' haswbstatement:P17=' + pais : ''}`));
  if (j.query.search[0]) qid[c.id] = j.query.search[0].title; else console.log(`Sem item no Wikidata: ${c.id} ${c.name}`);
  await dormir(1200);
}

// 2. estádio atual de cada clube
const clubesQ = [...new Set(Object.values(qid))], estadio = {};
for (let i = 0; i < clubesQ.length; i += 120) {
  for (const b of await sparql(`SELECT ?c ?v ?vPt ?vEn ?cidade ?cap ?inicio WHERE { VALUES ?c { ${clubesQ.slice(i, i + 120).map(x => 'wd:' + x).join(' ')} }
      ?c p:P115 ?st . ?st ps:P115 ?v ; wikibase:rank ?rank . FILTER(?rank != wikibase:DeprecatedRank) FILTER NOT EXISTS { ?st pq:P582 ?fim }
      OPTIONAL { ?st pq:P580 ?inicio } OPTIONAL { ?v wdt:P1083 ?cap }
      OPTIONAL { ?v rdfs:label ?vPt FILTER(lang(?vPt) = "pt") } OPTIONAL { ?v rdfs:label ?vEn FILTER(lang(?vEn) = "en") }
      OPTIONAL { ?v wdt:P131 ?l . ?l rdfs:label ?cidade FILTER(lang(?cidade) = "pt") } }`)) {
    const c = b.c.value.split('/').pop(), v = { q: b.v.value.split('/').pop(), nomes: [b.vPt?.value, b.vEn?.value].filter(Boolean), cidade: b.cidade?.value, cap: b.cap ? Math.round(+b.cap.value) : null, inicio: b.inicio?.value || '' };
    if (!estadio[c] || v.inicio > estadio[c].inicio) estadio[c] = v;
  }
  await dormir(1500);
}

// 2b. a foto tem de ser do estádio que o jogo mostra (core/dados-estadios.mjs). Se o do Wikidata é outro (o clube joga em
//     outro, ou o Wikidata está desatualizado), procura pelo nome do jogo um item de estádio. "estadio" no arquivo manual decide.
const { ESTADIOS } = await import('../core/dados-estadios.mjs');
const rotulos = {}, doClube = {}, procurar = [];
// nomes do item: os principais e os alternativos (o nome de patrocinador costuma estar entre eles)
const nomesDo = e => [...Object.values(e.labels || {}), ...Object.values(e.aliases || {}).flat()].map(l => l.value);
const lerRotulos = async ids => {
  for (let i = 0; i < ids.length; i += 50) {
    const j = await pedir(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels|aliases&languages=pt|en|es|it|fr&ids=${ids.slice(i, i + 50).join('|')}`);
    for (const [q, e] of Object.entries(j.entities)) rotulos[q] = nomesDo(e);
    await dormir(1000);
  }
};
for (const c of [...brasil, ...copas, ...europa]) {
  const m = manual[c.id] || {}, e = estadio[qid[c.id]], nosso = m.nome || ESTADIOS[c.id]?.[0];
  if (m.estadio) doClube[c.id] = m.estadio;
  else if (e && (!nosso || mesmoEstadio(nosso, e.nomes))) doClube[c.id] = e.q;
  else if (nosso) procurar.push({ c, nosso });
}
const achados = {};
for (const { c, nosso } of procurar) {
  const j = await pedir('https://www.wikidata.org/w/api.php?action=query&list=search&format=json&srlimit=3&srsearch='
    + encodeURIComponent(`${nosso} haswbstatement:P31=Q483110|P31=Q1154710|P31=Q1076486`));
  achados[c.id] = j.query.search.map(r => r.title);
  await dormir(1200);
}
await lerRotulos([...new Set(Object.values(achados).flat())]);
for (const { c, nosso } of procurar) {
  const q = achados[c.id].find(q => mesmoEstadio(nosso, rotulos[q] || []));
  const e = estadio[qid[c.id]];
  if (q) doClube[c.id] = q;
  else { if (e) doClube[c.id] = e.q; console.log(`Estádio do jogo não achado no Wikidata: ${c.name} (${nosso})${e ? '; fica o do clube, ' + e.nomes[0] : ''}`) }
}

// 3. fotos candidatas: P18 do estádio e a foto principal do artigo dele em cada Wikipédia
const venues = [...new Set(Object.values(doClube))], cand = Object.fromEntries(venues.map(v => [v, new Set()]));
for (let i = 0; i < venues.length; i += 50) {
  const j = await pedir(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims|sitelinks|labels|aliases&languages=pt|en|es|it|fr&sitefilter=enwiki|ptwiki|eswiki|itwiki|frwiki&ids=${venues.slice(i, i + 50).join('|')}`);
  for (const [v, e] of Object.entries(j.entities)) {
    for (const s of e.claims?.P18 || []) if (s.rank !== 'deprecated' && s.mainsnak.datavalue) cand[v].add(s.mainsnak.datavalue.value);
    cand[v].links = e.sitelinks || {};
    rotulos[v] = nomesDo(e);
  }
  await dormir(1500);
}
for (const w of ['enwiki', 'ptwiki', 'eswiki', 'itwiki', 'frwiki']) {
  const pares = venues.filter(v => cand[v].links?.[w]).map(v => [v, cand[v].links[w].title]);
  for (let i = 0; i < pares.length; i += 50) {
    const lote = pares.slice(i, i + 50);
    const j = await pedir(`https://${w.slice(0, 2)}.wikipedia.org/w/api.php?action=query&format=json&prop=pageimages&piprop=name&pilicense=free&redirects=1&titles=`
      + encodeURIComponent(lote.map(p => p[1]).join('|')));
    const red = redirecoes(j.query), img = Object.fromEntries(Object.values(j.query.pages).map(p => [p.title, p.pageimage]));
    for (const [v, t] of lote) { const f = img[seguir(red, t)]; if (f) cand[v].add(f.replace(/_/g, ' ')) }
    await dormir(1500);
  }
}
// dados de cada candidata no Commons (foto só da Wikipédia local fica de fora)
// "arquivo" no arquivo manual: a foto do Commons escolhida à mão para o clube (nome do arquivo, sem "File:")
const aMao = Object.values(manual).map(m => m.arquivo).filter(Boolean);
const meta = {}, todas = [...new Set([...venues.flatMap(v => [...cand[v]]), ...aMao])];
for (let i = 0; i < todas.length; i += 40) {
  const j = await pedir('https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=extmetadata|size|url'
    + '&iiextmetadatafilter=DateTimeOriginal|DateTime|Artist|LicenseShortName&titles=' + encodeURIComponent(todas.slice(i, i + 40).map(f => 'File:' + f).join('|')));
  const nor = Object.fromEntries((j.query.normalized || []).map(n => [n.to, n.from]));
  for (const p of Object.values(j.query.pages)) {
    const ii = p.imageinfo?.[0]; if (!ii || p.missing !== undefined || !ii.url.includes('/wikipedia/commons/')) continue;
    const m = ii.extmetadata || {}, txt = k => (m[k]?.value || '').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();
    const ano = +((txt('DateTimeOriginal').match(/\b(19|20)\d{2}\b/) || txt('DateTime').match(/\b(19|20)\d{2}\b/) || [])[0] || 0);
    // caminho sem os parâmetros de rastreio do link; largura e altura decidem a miniatura (#568)
    meta[(nor[p.title] || p.title).replace(/^File:/, '')] = { arquivo: ii.url.split('?')[0].split('/wikipedia/commons/')[1], ano, w: ii.width, h: ii.height,
      autor: txt('Artist').slice(0, 80), licenca: txt('LicenseShortName') };
  }
  await dormir(1000);
}
// só foto (JPEG); fora logotipo, escudo, mapa e planta, que muitos artigos usam como imagem principal
const ehFoto = m => /\.jpe?g$/i.test(m.arquivo)
  && !/(^|[^a-z])(logo|logotipo|logomarca|emblem|escudo|crest|brand|mapa?|plan[ot]?a?|diagrama?)([^a-z]|$)/i.test(decodeURIComponent(m.arquivo));
const boa = m => m.w >= 800 && m.w >= m.h * 1.15;
const saida = {};
for (const c of [...brasil, ...copas, ...europa]) {
  const q = doClube[c.id]; if (!q) continue;
  const e = estadio[qid[c.id]], dele = e?.q === q; // cidade e capacidade só do estádio que veio do clube
  const fotos = [...cand[q]].map(f => meta[f]).filter(m => m && ehFoto(m)), boas = fotos.filter(boa);
  const arq = manual[c.id]?.arquivo, escolhida = arq && (meta[arq] || meta[arq.replace(/_/g, ' ')]);
  if (arq && !escolhida) console.log(`Arquivo à mão não achado no Commons: ${c.name} (${arq})`);
  const foto = escolhida || (boas.length ? boas : fotos).sort((a, b) => b.ano - a.ano)[0];
  saida[c.id] = { clube: qid[c.id], estadio: q, nomes: [...new Set([...(dele ? e.nomes : []), ...(rotulos[q] || [])])], ...(dele && { cidade: e.cidade, cap: e.cap }), ...(foto && { foto }) };
}
writeFileSync('data/estadios-fotos.json', JSON.stringify(saida, null, 1) + '\n');
const anos = Object.values(saida).filter(x => x.foto).map(x => x.foto.ano);
console.log(`data/estadios-fotos.json: ${Object.keys(saida).length} clubes com estádio no Wikidata, ${anos.length} com foto do Commons`
  + ` (antes de 2012: ${anos.filter(a => a < 2012).length}; 2012 a 2017: ${anos.filter(a => a >= 2012 && a < 2018).length}; 2018 em diante: ${anos.filter(a => a >= 2018).length}).`);
