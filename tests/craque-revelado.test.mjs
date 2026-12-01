// #497: craque revelado, com notícia e registro na carreira
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie, jogarRodada } from './jogo.mjs';

test('cria da casa que passa de 75 e de 80: uma notícia por patamar e a lista na Carreira', () => {
  const j = carregarJogo({ boot: true });
  j.run(`newGame('${clubeDaSerie(j, 'A', 3)}')`);
  j.run('userClub().players.length = 25');
  const id = j.run('userClub().base[0].id');
  j.run(`promoverDaBase('${id}');P['${id}'].ovr=76`);
  j.run('checarRevelacoes();checarRevelacoes()');
  const noticias = () => j.run(`tec().news.filter(n=>/Revelação: /.test(n.t)).length`);
  assert.equal(noticias(), 1, 'não repete o mesmo patamar');
  assert.equal(j.run(`P['${id}'].revelado`), 75);
  j.run(`P['${id}'].ovr=81`);
  jogarRodada(j); // a checagem roda no fim de cada rodada
  assert.equal(noticias(), 2);
  const rev = j.run('tec().carreira.revelacoes');
  assert.deepEqual(rev.map(r => r.ovr), [76, 81]);
  j.acao('go|tecnico');
  assert.match(j.html(), /Revelações da base/);
  assert.ok(j.html().includes(j.run(`P['${id}'].name`)));
  assert.doesNotMatch(j.html(), /undefined|NaN|\[object/);
});

test('jogador que não é cria da casa não vira revelação', () => {
  const j = carregarJogo({ boot: true });
  j.run(`newGame('${clubeDaSerie(j, 'A', 3)}')`);
  j.run('userClub().players[0].ovr=90;checarRevelacoes()');
  assert.equal(j.run('(tec().carreira?.revelacoes||[]).length'), 0);
});
