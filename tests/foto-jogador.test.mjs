// #542: foto do jogador (foto real sobre a camisa do clube) e cartas novas na Escalação.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo } from './jogo.mjs';
import { camisaSvg, fotoJogador } from '../ui/clube/foto.mjs';

test('#542: foto real quando há, sempre com a camisa do clube por baixo; endereço estranho não entra', () => {
  const c = { color: '#c4122e' };
  const com = fotoJogador({ name: 'A', number: 9, photo: 'https://media.api-sports.io/football/players/123.png' }, c);
  assert.match(com, /<img src="https:\/\/media\.api-sports\.io\/football\/players\/123\.png" alt="" loading="lazy"/);
  assert.match(com, /class="camisa-svg"[^]*fill="#c4122e"[^]*>9<\/text>/);
  assert.match(com, /aria-hidden="true"/);
  const importado = fotoJogador({ id: 'p439032', name: 'Rubén Montero', number: 33 }, c);
  assert.match(importado, /<img src="https:\/\/media\.api-sports\.io\/football\/players\/439032\.png" alt="" loading="lazy"/);
  assert.doesNotMatch(fotoJogador({ id: 'sc121_439032', name: 'Jovem', photo: null }, c), /<img/);
  assert.doesNotMatch(fotoJogador({ name: 'B', number: 5, photo: null }, c), /<img/);
  assert.doesNotMatch(fotoJogador({ name: 'C', number: 5, photo: 'javascript:alert(1)' }, c), /<img|javascript/);
  assert.doesNotMatch(fotoJogador({ name: 'D', number: 5, photo: 'https://x.com/a.png" onload="alert(1)' }, c), /onload|<img/);
  // número branco em camisa escura, escuro em camisa clara; cor inválida vira cinza
  assert.match(camisaSvg('#111111', 10), /fill="#ffffff">10</);
  assert.match(camisaSvg('#ffe667', 10), /fill="#0b0e11">10</);
  assert.match(camisaSvg('red;"><script>', 7), /fill="#5a6b63"/);
  assert.doesNotMatch(camisaSvg('#111', null), /<text/);
});

test('#542: a Escalação mostra foto, sigla do setor, número e estrelas; a pausa do jogo ao vivo continua compacta', () => {
  const j = carregarJogo({ boot: true });
  j.run("newGame('c127')");
  j.run("go('escalacao')");
  const h = j.html();
  assert.equal((h.match(/<button type="button" class="carta[^>]* data-g="[GDMA]"/g) || []).length, 11, 'as 11 cartas com o setor');
  assert.ok((h.match(/class="foto-jog"/g) || []).length >= 11, 'foto nas cartas e no banco');
  assert.match(h, /<img src="https:\/\/media\.api-sports\.io\/football\/players\/\d+\.png"/, 'Flamengo tem fotos reais');
  assert.match(h, /class="carta-num">\d+<\/span>/);
  assert.match(h, /class="carta-pot"><span class="estrelas"/);
  assert.match(h, /<dl class="setores">[^]*>ATA<[^]*>MEI<[^]*>DEF<[^]*>Condição<[^]*<small>%<\/small>/);
  // a versão pequena do campo (pausa do jogo ao vivo) não ganha foto nem estrelas
  const mini = j.run("campoHtml(userClub(), { mini: true })");
  assert.doesNotMatch(mini, /foto-jog|carta-pot|carta-num/);
  assert.match(mini, /class="carta-vaga">GOL</);
});

test('#543: Painel com cabeçalho do clube; Elenco e Mercado com foto e atributos; Escolha com setores na cor de cada clube', () => {
  const j = carregarJogo({ boot: true });
  j.run("newGame('c127')");
  j.run("go('clube')");
  assert.match(j.html(), /<section class="card clube-heroi"[^]*<h2 id="heroi-nome">Flamengo<\/h2>[^]*<dl class="setores">/);
  j.run("go('elenco')");
  const elenco = j.html();
  assert.equal((elenco.match(/<span class="atrs">/g) || []).length, j.run('userClub().players.length'), 'dois atributos por jogador');
  assert.match(elenco, /<span class="atr" title="[^"]+"><span aria-hidden="true">[A-ZÉÍ]{3}<\/span><span class="sr">[^<]+<\/span> <b>\d+<\/b><\/span>/);
  assert.match(elenco, /class="jog-num"><span class="sr">camisa <\/span>\d+/);
  j.run("go('mercado')");
  assert.match(j.html(), /class="c-nome"><div class="jogador"><span class="foto-jog"/);
  // escolha de clube (fora do jogo): força por setor e a cor de cada clube no cartão
  const k = carregarJogo({ boot: true });
  k.run("go('inicio')");
  const h = k.html();
  assert.match(h, /class="clube-escolha" style="--cor-clube:#[0-9a-f]{6}"/);
  assert.match(h, /<span class="escolha-setores"><span><abbr title="Ataque">ATA<\/abbr> <b>\d+<\/b>/);
  assert.equal(new Set([...h.matchAll(/--cor-clube:(#[0-9a-f]{6})/g)].map(m => m[1])).size > 5, true, 'cores diferentes');
});
