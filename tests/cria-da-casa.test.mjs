// #496: selo "Cria da casa" para jogadores formados no clube
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie } from './jogo.mjs';

const novo = () => { const j = carregarJogo({ boot: true }); j.run(`newGame('${clubeDaSerie(j, 'A', 3)}')`); j.run('userClub().players.length = 25'); return j };

test('promovido da base é cria da casa; no elenco e na ficha aparece o selo', () => {
  const j = novo();
  const id = j.run('userClub().base[0].id');
  j.run(`promoverDaBase('${id}')`);
  assert.equal(j.run(`P['${id}'].formadoEm`), j.run('userClub().id'));
  j.acao('go|elenco');
  assert.match(j.html(), /Cria da casa/);
  j.acao(`abrirFicha|${id}`);
  assert.match(j.html(), /Cria da casa/);
  assert.equal(j.run('userClub().players.filter(p=>p.formadoEm).length'), 1, 'jogadores antigos não ganham origem inventada');
});

test('vendido: notícia no clube que o formou e, no outro clube, "Formado no X"', () => {
  const j = novo();
  const id = j.run('userClub().base[0].id');
  j.run(`promoverDaBase('${id}')`);
  const outro = j.run(`S.clubs.find(c=>!ehHumano(c)).id`);
  j.run(`movePlayer(P['${id}'], clubById('${outro}'))`);
  assert.ok(j.run(`tec().news.some(n=>/cria da casa, deixou o/.test(n.t))`));
  assert.match(j.run(`criaTag(P['${id}'])`), new RegExp(`Formado no ${j.run('userClub().name')}`));
  const vendido = j.run('userClub().base[0].id');
  j.run(`venderDaBase('${vendido}')`);
  assert.equal(j.run(`P['${vendido}'].formadoEm`), j.run('userClub().id'), 'vendido direto da base também guarda a origem');
});
