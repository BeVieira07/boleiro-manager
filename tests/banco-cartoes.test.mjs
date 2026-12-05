// #519: o banco em grade de cartões na Escalação (abas Banco / Não relacionados, trocas, sugestões) e no jogo ao vivo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie, problemasNasTelas } from './jogo.mjs';

const novo = () => { const j = carregarJogo({ boot: true }); j.run(`newGame('${clubeDaSerie(j)}');go('escalacao')`); return j };
const cartoes = h => [...h.matchAll(/class="cartao-banco[^"]*" data-acao="clickEsc\|([^"]+)"/g)].map(m => m[1]);
const banco = j => j.run('relacionados(userClub(), getXI(userClub()))');

test('a Escalação mostra os 10 relacionados em cartões e a outra aba o resto do elenco', () => {
  const j = novo();
  const h = j.html(), rel = banco(j);
  assert.equal(rel.length, 10);
  assert.match(h, /Banco 10/);
  assert.deepEqual([...cartoes(h)].sort(), [...rel].sort());
  assert.match(h, /data-acao="trocasSugeridasTela"/);
  assert.match(h, /data-acao="deixarIaEscalar"/);
  j.acao('abaBanco|fora');
  const fora = cartoes(j.html()), n = j.run('userClub().players.length') - 11 - 10;
  assert.equal(fora.length, n);
  assert.ok(fora.every(id => !rel.includes(id)));
  assert.deepEqual(problemasNasTelas(j, ['escalacao']), []);
});

test('relacionado por não relacionado troca quem vai ao banco; titular por reserva leva o titular ao banco', () => {
  const j = novo();
  const rel = banco(j), xi = j.run('getXI(userClub())');
  const fora = j.run(`userClub().players.filter(p => !getXI(userClub()).includes(p.id) && !${JSON.stringify(rel)}.includes(p.id) && !unavailable(p))[0].id`);
  const sai = rel.find(id => j.run(`P['${id}'].pos`) !== 'G');
  j.acao(`clickEsc|${sai}`); j.acao(`clickEsc|${fora}`);
  let agora = banco(j);
  assert.equal(agora.length, 10);
  assert.ok(agora.includes(fora) && !agora.includes(sai));
  // titular (de linha) sai, um relacionado entra: o titular passa a ser relacionado
  const titular = xi[5], entra = agora.find(id => j.run(`P['${id}'].pos`) !== 'G');
  j.acao(`clickEsc|${titular}`); j.acao(`clickEsc|${entra}`);
  agora = banco(j);
  assert.ok(j.run('getXI(userClub())').includes(entra));
  assert.ok(agora.includes(titular), 'quem saiu foi para o banco');
  assert.equal(agora.length, 10);
  j.acao('deixarIaEscalar');
  assert.equal(j.run('userClub().relacionados'), undefined, 'volta ao automático');
});

test('trocas sugeridas: titular exausto dá lugar a um reserva descansado', () => {
  const j = novo();
  const cansado = j.run('getXI(userClub())[6]');
  j.run(`P['${cansado}'].energia = 10`);
  j.acao('trocasSugeridasTela');
  assert.ok(!j.run('getXI(userClub())').includes(cansado), 'o cansado saiu');
  assert.equal(j.run('getXI(userClub()).length'), 11);
  assert.match(j.alertas.at(-1)?.msg ?? String(j.alertas.at(-1)), /Trocas feitas/);
  // com todos inteiros e nas posições, nada a sugerir
  const s = j.run(`trocasSugeridas(slotLayout(userClub()).map(s => s.id), userClub().formation, [], p => 100, () => false)`);
  assert.deepEqual(s, []);
});
