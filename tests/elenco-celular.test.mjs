import assert from 'node:assert/strict';
import { test } from 'node:test';
import { carregarJogo, clubeDaSerie } from './jogo.mjs';

// #435: no celular, cada linha do Elenco tem o botão Detalhes, que abre o resto e as ações (e continua aberto ao redesenhar)
test('elenco: botão Detalhes por jogador, fechado por padrão, abre a linha e mantém as ações', () => {
  const j = carregarJogo({ boot: true });
  j.run(`newGame('${clubeDaSerie(j)}')`);
  j.run("go('elenco')");
  const n = j.run('userClub().players.length'), pid = j.run('userClub().players[0].id');
  assert.equal((j.html().match(/data-acao="detalharJogador\|/g) || []).length, n);
  assert.match(j.html(), new RegExp(`aria-expanded="false" aria-label="Detalhes e ações de [^"]+" data-acao="detalharJogador\|${pid}"`));
  j.acao(`detalharJogador|${pid}`);
  j.run("go('elenco')");
  const linha = j.html().split('<tr').find(l => l.includes(`detalharJogador|${pid}"`));
  assert.match(linha, /class="[^"]*aberta/);
  assert.match(linha, /aria-expanded="true"/);
  for (const acao of ['toggleListed', 'quickSell']) assert.match(linha, new RegExp(`data-acao="${acao}\|${pid}"`));
  j.acao(`detalharJogador|${pid}`);
  j.run("go('elenco')");
  assert.doesNotMatch(j.html().split('<tr').find(l => l.includes(`detalharJogador|${pid}"`)), /aberta/);
});
