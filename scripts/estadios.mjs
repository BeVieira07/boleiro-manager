// Gera core/dados-estadios.mjs (#550): estádio de cada clube (nome, cidade, capacidade e foto da API-Football).
// Uso: npm run estadios            junta o que já está baixado (data/*-raw.json, campo venue) e o Transfermarkt
//      npm run estadios -- --baixar  antes, pede à API /teams das ligas que faltam (1 pedido por liga, guardado em
//                                    data/estadios-raw.json; repetir não pede de novo o que já está lá)
// Ordem: data/estadios-manual.json (nome popular e correções, à mão) > API-Football > Transfermarkt (Série A, sem foto) > Wikidata
// (data/estadios-fotos.json, de npm run estadios:fotos) > nada (o jogo usa a reserva pela força do clube, core/estadio.mjs).
// #563: a foto do Wikimedia Commons (data/estadios-fotos.json) vale mais que a da API.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { mesmoEstadio } from './estadio-nomes.mjs';

const ler = f => JSON.parse(readFileSync(f, 'utf8'));
const CACHE = 'data/estadios-raw.json';
// ligas sem venue no cache dos outros scripts: Série A 2024, Libertadores, Sul-Americana, Itália e França
const LIGAS = { 71: 'Série A', 13: 'Libertadores', 11: 'Sul-Americana', 135: 'Serie A (IT)', 136: 'Serie B (IT)', 61: 'Ligue 1', 62: 'Ligue 2' };

const venues = {}; // id da API -> venue
const juntar = o => {
  if (Array.isArray(o)) return o.forEach(juntar);
  if (o && typeof o === 'object') { if (o.team?.id && o.venue?.name) venues[o.team.id] = o.venue; Object.values(o).forEach(juntar) }
};

if (process.argv.includes('--baixar')) {
  const KEY = process.env.API_FOOTBALL_KEY;
  if (!KEY) { console.error('Coloque API_FOOTBALL_KEY no .env'); process.exit(1) }
  const cache = existsSync(CACHE) ? ler(CACHE) : {};
  for (const [id, nome] of Object.entries(LIGAS)) {
    if (cache[id]) continue;
    const res = await fetch(`https://v3.football.api-sports.io/teams?league=${id}&season=2024`, { headers: { 'x-apisports-key': KEY } });
    const j = await res.json();
    if (!res.ok || (j.errors && Object.keys(j.errors).length)) { console.error(`${nome}: falhou`, j.errors || res.status); break }
    cache[id] = j.response; console.log(`${nome}: ${j.response.length} clubes`);
    writeFileSync(CACHE, JSON.stringify(cache));
    await new Promise(r => setTimeout(r, 7000)); // 10 pedidos por minuto no plano gratuito
  }
}
// os dados baixados ficam fora do git: sem eles, o arquivo gerado perderia estádios em silêncio (#563)
if (!existsSync(CACHE)) { console.error(`Falta ${CACHE} (fora do git). Rode: npm run estadios -- --baixar (7 pedidos à API).`); process.exit(1) }
for (const f of readdirSync('data').filter(f => f.endsWith('-raw.json'))) juntar(ler('data/' + f));

// clubes do jogo: Brasil e copas com "c<id>", Europa com "e<id>"
const clubes = [];
for (const f of readdirSync('data').filter(f => /^brasileirao(-serie-[bcd])?-2024\.json$/.test(f))) clubes.push(...ler('data/' + f).clubs);
if (existsSync('data/continentais-2024.json')) clubes.push(...ler('data/continentais-2024.json').clubs);
if (existsSync('data/europa-2025.json')) clubes.push(...ler('data/europa-2025.json').clubs);

// Transfermarkt (CC0): Séries A e B pelo casamento de npm run posicoes (times[id do TM].nossoId)
const tm = {};
if (existsSync('data/tmds-clubs-raw.csv.gz') && existsSync('data/posicoes-2024.json')) {
  const [cab, ...linhas] = gunzipSync(readFileSync('data/tmds-clubs-raw.csv.gz')).toString().split('\n');
  const col = cab.split(',').map(s => s.replace(/"/g, '')), campo = (l, k) => l[col.indexOf(k)];
  const nosso = Object.fromEntries(Object.entries(ler('data/posicoes-2024.json').times).map(([id, t]) => [id, t.nossoId]));
  for (const linha of linhas) {
    const l = linha.match(/("([^"]*)"|[^,]*)(,|$)/g)?.map(s => s.replace(/,$/, '').replace(/^"|"$/g, '')) || [];
    const id = nosso[campo(l, 'club_id')], cap = +campo(l, 'stadium_seats');
    if (id && cap) tm[id] = { nome: campo(l, 'stadium_name'), cap };
  }
}

const manual = existsSync('data/estadios-manual.json') ? ler('data/estadios-manual.json') : {};
const wd = existsSync('data/estadios-fotos.json') ? ler('data/estadios-fotos.json') : {};
const limpar = s => String(s || '').replace(/\s+/g, ' ').trim();
// crédito sem e-mail (há autor que põe o contato no campo) e sem "Unknown author"
const autorDoCredito = a => String(a || '').replace(/\S+@\S+\.\S+/g, ' ').replace(/\b(contato|contact|e-?mail)\b\s*:?/gi, ' ')
  .replace(/unknown author/gi, ' ').replace(/\s+/g, ' ').replace(/^[\s·,;:/-]+|[\s·,;:/-]+$/g, '');
const saida = {}, sem = [], recusadas = [];
for (const c of clubes) {
  const v = venues[c.id.slice(1)], t = tm[c.id], m = manual[c.id] || {}, w = wd[c.id];
  const nome = limpar(m.nome || v?.name || t?.nome || w?.nomes?.[0]), cap = m.cap || v?.capacity || t?.cap || w?.cap;
  if (!nome || !cap) { sem.push(`${c.id} ${c.name}`); continue }
  const e = saida[c.id] = [nome, limpar(m.cidade || v?.city || w?.cidade).replace(/,.*$/, ''), cap, 'foto' in m ? m.foto : +(v?.image?.match(/venues\/(\d+)\.png/)?.[1] || 0)];
  // #563: foto do Commons quando o estádio é o mesmo (ou só o Wikidata o conhece); "commons" no arquivo manual decide à mão
  const f = w?.foto, aceita = m.commons ?? (!v && !t ? true : mesmoEstadio(nome, w?.nomes || []));
  // #568: o original só quando a foto é sabidamente pequena; largura desconhecida usa a miniatura (o original chega a 16 MB)
  if (f && aceita) e.push([f.arquivo, [autorDoCredito(f.autor), f.licenca].filter(Boolean).join(' · '), f.w <= 960 ? 0 : 1]);
  else if (f) recusadas.push(`${c.id} ${c.name} (${nome} x ${w.nomes[0]})`);
}
const linhas = Object.entries(saida).map(([id, e]) => `${JSON.stringify(id)}:${JSON.stringify(e)}`);
writeFileSync('core/dados-estadios.mjs', `// Estádio de cada clube (#550): [nome, cidade, capacidade, id da foto na API-Football (0 = sem foto),
//   e (#563) a foto do Wikimedia Commons: [caminho em upload.wikimedia.org/wikipedia/commons/, crédito, 1 = usar a miniatura de 960 px]].
// NÃO EDITE: gerado por scripts/estadios.mjs (npm run estadios). Nome popular à mão em data/estadios-manual.json.
export const ESTADIOS = {
${linhas.join(',\n')}
};
`);
console.log(`core/dados-estadios.mjs: ${linhas.length}/${clubes.length} clubes; foto do Commons em ${Object.values(saida).filter(e => e[4]).length}, da API em ${Object.values(saida).filter(e => !e[4] && e[3]).length}.`);
if (recusadas.length) console.log(`Foto do Commons recusada (outro estádio; aceite com "commons": true): ${recusadas.join(', ')}`);
if (sem.length) console.log(`Sem estádio (${sem.length}, o jogo usa a reserva): ${sem.join(', ')}`);
