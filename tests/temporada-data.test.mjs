import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, jogarRodada } from './jogo.mjs';

test('#535: o jogo no Brasil começa em 2026 e o topo mostra a data da rodada e o fim do campeonato', () => {
  const j = carregarJogo({ boot: true, estaduais: true });
  j.run("newGame('c121')");
  assert.equal(j.run('S.season'), 2026);
  assert.equal(j.run('dataDaRodada(0)'), '5 abr');
  assert.equal(j.run('dataDaRodada(S.fixtures.length - 1)'), '6 dez');
  assert.equal(j.run('dataDaRodada(0, true)'), '18 jan');
  assert.equal(j.run('dataDaRodada(S.estaduais.datas - 1, true)'), '22 mar');
  const barra = j.run('barraAcoes("Clube")');
  assert.match(barra, /<dt>Data<\/dt><dd>18 jan<\/dd>/, 'na pré-temporada, a data do estadual');
  assert.match(barra, /<dt>Fim<\/dt><dd>6 dez<\/dd>/);
  j.run('S.estaduais = null');
  assert.match(j.run('barraAcoes("Clube")'), /<dt>Data<\/dt><dd>5 abr<\/dd>/);
  jogarRodada(j); j.run("ui.view = 'clube'"); // fora do jogo ao vivo
  assert.match(j.run('barraAcoes("Clube")'), /<dt>Data<\/dt><dd>1[12] abr<\/dd>/, 'a rodada 2 é uma semana depois');
});

test('#535: na Europa o campeonato vai de agosto a maio do ano seguinte', () => {
  const j = carregarJogo({});
  const id = j.run("DADOS_EUROPA.clubs.find(c => c.liga === 'GB1').id");
  j.run(`criarJogo('${id}', DADOS_EUROPA, { pais: 'Inglaterra' })`);
  assert.equal(j.run('S.season'), 2026);
  assert.equal(j.run('dataDaRodada(0)'), '15 ago');
  assert.equal(j.run('dataDaRodada(S.fixtures.length - 1)'), '24 mai');
});
