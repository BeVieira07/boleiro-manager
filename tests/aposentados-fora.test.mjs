import assert from 'node:assert/strict';
import { test } from 'node:test';
import { carregarJogo, clubeDaSerie, jogarTemporada, virarTemporada } from './jogo.mjs';

// #434: o europeu comprado que se aposenta no Brasil não volta ao clube de origem ao reabrir o save
test('europeu aposentado no Brasil não reaparece na Europa ao reabrir o jogo', () => {
  const j = carregarJogo({ boot: true, europa: true });
  j.run(`newGame('${clubeDaSerie(j)}')`);
  const id = j.run(`(() => { const p = clubesEuropa().flatMap(c => c.players).find(p => p.age < 30);
    movePlayer(p, userClub()); p.age = 36; p.contrato = 4; return p.id })()`);
  virarTemporada(j);
  assert.equal(j.run(`P['${id}']`), undefined);
  assert.ok(j.run(`S.aposentados.includes('${id}')`));
  j.run('usarEstado(JSON.parse(JSON.stringify(S)));reindex()'); // reabrir: a Europa é refeita dos dados
  assert.equal(j.run(`clubesEuropa().some(c => c.players.some(p => p.id === '${id}'))`), false);
});

// #417: o elenco das copas fica no save, mas as listas de venda e empréstimo acompanham o elenco de cada temporada
test('estrangeiros: listas de venda e empréstimo refeitas e elenco rejuvenescido nas viradas', () => {
  const j = carregarJogo({ boot: true, continentais: true });
  j.run(`newGame('${clubeDaSerie(j)}')`);
  for (let ano = 0; ano < 4; ano++) { j.run('S.round = S.fixtures.length'); virarTemporada(j) }
  const r = j.run(`(() => { const ps = todosEstrangeiros().flatMap(c => c.players);
    return { venda: ps.filter(p => p.listed).length, velhosNoEmprestimo: ps.filter(p => p.emprestar && p.age > 23).length,
      idade: ps.reduce((s, p) => s + p.age, 0) / ps.length } })()`);
  assert.ok(r.venda > 50, `à venda: ${r.venda}`);
  assert.equal(r.velhosNoEmprestimo, 0);
  assert.ok(r.idade < 28, `idade média ${r.idade}`);
});
