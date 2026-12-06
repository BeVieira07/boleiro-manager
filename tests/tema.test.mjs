// #541: a interface nas cores do clube do técnico, com contraste garantido para todo clube do jogo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DADOS_PADRAO } from '../core/dados-padrao.mjs';
import { DADOS_CONTINENTAIS } from '../core/dados-continentais.mjs';
import { DADOS_EUROPA } from '../core/dados-europa.mjs';
import { FUNDOS, PRATA, TEMA_PADRAO, contraste, semCor, temaDoClube } from '../ui/tema.mjs';
import { corDoEscudo, lerPng } from '../scripts/cores-escudos.mjs';
import { carregarJogo } from './jogo.mjs';

const clubes = [...DADOS_PADRAO.clubs, ...DADOS_CONTINENTAIS.clubs, ...DADOS_EUROPA.clubs];
const pares = t => ({
  'texto do botão sobre o acento': contraste(t['--acento-texto'], t['--acento']),
  'acento claro sobre o painel': contraste(t['--acento-claro'], FUNDOS.painel),
  'acento claro sobre o painel2': contraste(t['--acento-claro'], FUNDOS.painel2),
  'acento claro sobre o fundo tingido': contraste(t['--acento-claro'], t['--acento-esc']),
  'acento claro sobre o cabeçalho': contraste(t['--acento-claro'], t['--acento-fundo'])
});

test('#541: todo clube (Brasil, copas e Europa) tem cor e um tema que passa o contraste', () => {
  const ruins = [];
  for (const c of clubes) {
    assert.match(c.color || '', /^#[0-9a-f]{3,6}$/i, `${c.name} sem cor`);
    const t = temaDoClube(c.color);
    for (const [par, v] of Object.entries(pares(t))) if (v < 4.5) ruins.push(`${c.name}: ${par} ${v.toFixed(2)}`);
    if (contraste(t['--acento'], FUNDOS.painel2) < 3) ruins.push(`${c.name}: acento some no painel`);
  }
  assert.deepEqual(ruins, []);
  // o padrão (fora do jogo) também, e é o mesmo do css/tema.css
  for (const [par, v] of Object.entries(pares(TEMA_PADRAO))) assert.ok(v >= 4.5, `padrão: ${par} ${v.toFixed(2)}`);
  const css = readFileSync(new URL('../css/tema.css', import.meta.url), 'utf8');
  for (const [k, v] of Object.entries(TEMA_PADRAO)) assert.ok(css.includes(`${k}:${v};`) || css.includes(`${k}:${v}}`), k);
  const estilo = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  for (const [k, v] of Object.entries(FUNDOS)) assert.ok(estilo.includes(`--${k}:${v};`), `--${k} de FUNDOS igual ao style.css`);
});

test('#541: clube preto e branco usa prata; os outros mantêm o tom da cor do clube', () => {
  for (const c of ['#111', '#222', '#444', '#fff', '#f5f5f5']) { assert.equal(semCor(c), true, c); assert.equal(temaDoClube(c)['--acento'], PRATA, c) }
  const fla = temaDoClube('#c4122e')['--acento'], pal = temaDoClube('#006437')['--acento'];
  const tom = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return r > g && r > b ? 'vermelho' : g > r && g > b ? 'verde' : 'azul' };
  assert.equal(tom(fla), 'vermelho'); assert.equal(tom(pal), 'verde');
  assert.equal(tom(temaDoClube('#0a3a8c')['--acento']), 'azul');
  assert.deepEqual(temaDoClube(undefined), TEMA_PADRAO);
  // os europeus têm a cor do próprio escudo, não mais o mesmo azul para todos
  assert.ok(new Set(DADOS_EUROPA.clubs.map(c => c.color)).size > 40);
  assert.ok(new Set(DADOS_CONTINENTAIS.clubs.map(c => c.color)).size > 20, 'os das copas também');
});

test('#541: a cor do escudo sai do PNG (Flamengo vermelho, Palmeiras verde, Botafogo sem cor viva)', () => {
  const cor = id => corDoEscudo(lerPng(readFileSync(new URL(`../img/escudos/${id}.png`, import.meta.url))));
  const tom = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return r > g + 40 && r > b + 40 ? 'vermelho' : g > r + 30 && g > b ? 'verde' : 'outro' };
  assert.equal(tom(cor('c127')), 'vermelho');
  assert.equal(tom(cor('c121')), 'verde');
  assert.equal(cor('c120'), '#222');
});

test('#541: no jogo, o documento recebe as cores do clube do técnico; fora dele, volta ao verde', () => {
  const props = new Map(), doc = globalThis.document;
  // o DOM falso dos testes não tem estilo no documento: um só para este teste
  const raiz = { style: { setProperty: (k, v) => props.set(k, v), removeProperty: k => props.delete(k) } };
  const j = carregarJogo({ boot: true });
  try {
    globalThis.document = Object.assign(Object.create(doc ?? null), { documentElement: raiz });
    j.run("newGame('c127')");
    j.run("render()");
    assert.equal(props.get('--acento'), temaDoClube('#c4122e')['--acento'], 'Flamengo vermelho');
    j.run("usarEstado(null); ui.view = 'menu'; render()");
    assert.equal(props.size, 0, 'sem jogo, volta ao padrão do CSS');
  } finally { globalThis.document = doc }
});
