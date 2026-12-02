// #482: técnico de reputação alta recebe proposta de clube de outro país; aceitar leva a carreira para o campeonato de lá.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie, jogarTemporada } from './jogo.mjs';

// técnico do Série A com três títulos no histórico pede demissão: reputação de Consagrado para cima
function consagradoSemClube(j) {
  j.run(`newGame('${clubeDaSerie(j, 'A', 2)}')`);
  j.run("tec().historico = [1, 2, 3].map(i => ({ s: 2020 + i, div: 'A', pos: 1, alvo: 4 }))");
  assert.ok(j.run('reputacao(tec())') >= j.run('REP_FORA'));
  j.run('pedirDemissao()');
}
const deFora = j => j.run('tec().propostasClube.filter(propostaDeFora)');

test('reputação alta recebe proposta de fora; baixa não recebe', () => {
  const j = carregarJogo({ europa: true });
  consagradoSemClube(j);
  const ids = deFora(j);
  assert.ok(ids.length >= 1, 'ao menos uma proposta de outro país');
  assert.ok(j.run('tec().propostasClube.some(id => !propostaDeFora(id))'), 'as do Brasil continuam');
  for (const id of ids) assert.ok(j.run(`clubeEuropeu('${id}').strength`) <= j.run(`clubById('${j.run('tec().clubId')}').strength`) + 5);

  const k = carregarJogo({ europa: true });
  k.run(`newGame('${clubeDaSerie(k, 'D', 5)}')`);
  k.run('pedirDemissao()');
  assert.ok(k.run('reputacao(tec())') < k.run('REP_FORA'));
  assert.deepEqual(deFora(k), []);
});

test('aceitar muda o país, mantém a carreira e o jogo segue (inclusive salvo e reaberto)', () => {
  const j = carregarJogo({ europa: true });
  consagradoSemClube(j);
  const id = deFora(j)[0], pais = j.run(`clubeEuropeu('${id}').pais`);
  const saveId = j.run('save(), S.saveId'), temporada = j.run('S.season');
  j.acao(`escolherClubeNovo|${id}`);
  assert.equal(j.run('S.pais'), pais);
  assert.equal(j.run('tec().clubId'), id);
  assert.equal(j.run('tec().demitido'), false);
  assert.equal(j.run('S.saveId'), saveId);
  assert.equal(j.run('S.season'), temporada, 'saiu na rodada 0: começa a temporada que está começando (#484)');
  const passagens = j.run('tec().carreira.passagens');
  assert.equal(passagens.length, 2);
  assert.ok(passagens[0].ate && passagens[1].ate === null && passagens[1].clube === id);
  assert.equal(j.run('tec().historico.length'), 3, 'o histórico segue o técnico');
  j.run(`voltarMenu(); abrirSave('${saveId}')`);
  assert.equal(j.run('S.pais'), pais);
  jogarTemporada(j);
  assert.equal(j.run('S.round'), j.run('S.fixtures.length'), 'a temporada no país novo vai até o fim');
});

test('save com proposta de fora reaberto sem a base europeia não quebra a tela', () => {
  const j = carregarJogo({ europa: true });
  consagradoSemClube(j);
  const id = deFora(j)[0];
  j.run('save(); definirBaseEuropa(null); reindex()');
  j.run("go('carreira')");
  assert.ok(j.html().includes('Recusar todas'));
  assert.ok(j.run(`escolherClube('${id}').erro`));
});
