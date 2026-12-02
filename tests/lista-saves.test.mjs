// #480: na lista de jogos salvos o escudo fica dentro da coluna do clube; save de clube europeu mostra o escudo dele.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie } from './jogo.mjs';

test('lista de jogos salvos: escudo na coluna do clube, inclusive de clube europeu', () => {
  const j = carregarJogo({ boot: true });
  j.run(`newGame('${clubeDaSerie(j)}'); save(); voltarMenu()`);
  j.run(`newGame('${clubeDaSerie(j)}'); save()`);
  const id = j.run('S.saveId');
  j.run("voltarMenu()");
  const idx = JSON.parse(j.ls.brasfoot_saves_v2);
  const x = idx.list.find(s => s.id === id);
  x.clubId = 'e531'; x.clube = 'Athletic Club';
  j.ls.brasfoot_saves_v2 = JSON.stringify(idx);
  j.run("go('menu')");
  const linhas = j.html().split('<li class="save-linha">').slice(1);
  assert.equal(linhas.length, 2);
  for (const l of linhas) assert.match(l, /^<div class="save-clube"><img class="crest/, 'o escudo é o primeiro item da coluna do clube');
  assert.ok(j.html().includes('img/escudos/eu-531.png'), 'escudo do clube europeu');
});
