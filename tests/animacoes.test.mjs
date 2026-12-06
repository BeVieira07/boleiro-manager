import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, jogarRodada } from './jogo.mjs';

// abre o seu jogo da rodada 1 ao vivo (não é replay), com o matchMedia dado (sem ele, como no Node, não há animação)
function abrirAoVivo(j, matchMedia) {
  if (matchMedia) globalThis.matchMedia = matchMedia; else delete globalThis.matchMedia;
  try { j.run("encerrarVivo(); iniciarVivo(S.fixtures[0], S.fixtures[0].find(g => g.h === 'c127' || g.a === 'c127'), () => {}, { rodada: 0 })") }
  finally { delete globalThis.matchMedia }
}
const normal = () => ({ matches: false }), reduzir = q => ({ matches: q.includes('reduce') });

test('#551: entrada no estádio antes do apito; Pular e "pular para o fim" fecham; desligada sem animações', () => {
  const j = carregarJogo({ boot: true });
  j.run("newGame('c127')");
  jogarRodada(j);
  abrirAoVivo(j, normal);
  assert.ok(j.run('ui.vivo.intro'), 'com animações, o jogo começa pela entrada');
  const meu = j.run('ui.vivo.g'), estadio = j.run(`estadioDe(clubById('${meu.h}')).nome`);
  const html = j.html();
  assert.match(html, /<div class="vivo-intro" id="av-intro" data-acao="avPularIntro">/);
  assert.ok(html.includes(estadio), 'nome do estádio na entrada');
  assert.match(html, /<b id="av-intro-pub">0<\/b> torcedores/);
  assert.match(html, /<button type="button" class="btn sec sm" data-acao="avPularIntro">Pular<\/button>/);
  j.run('avPularIntro()');
  assert.equal(j.run('ui.vivo.intro'), null);
  abrirAoVivo(j, normal);
  j.run('avPular()');
  assert.equal(j.run('ui.vivo.intro'), null, 'pular para o fim também fecha a entrada');
  assert.equal(j.run('ui.vivo.fim'), true);
  abrirAoVivo(j, reduzir);
  assert.equal(j.run('ui.vivo.intro ?? null'), null, '"reduzir movimento" do sistema desliga');
  abrirAoVivo(j, null);
  assert.equal(j.run('ui.vivo.intro ?? null'), null, 'sem matchMedia (testes) fica desligada');
  j.run("mudarPref('animacoes', false, { target: { type: 'checkbox', checked: false } })");
  abrirAoVivo(j, normal);
  assert.equal(j.run('ui.vivo.intro ?? null'), null, 'a opção das Configurações desliga');
  j.run('encerrarVivo(); go("config")');
  assert.match(j.html(), /data-mudar="mudarPref\|animacoes">Animações: entrada no estádio/);
});

test('#551: faixa do gol nas cores de quem marcou e torcida do mini campo pela ocupação do estádio', () => {
  const j = carregarJogo({ boot: true });
  j.run("newGame('c127')");
  jogarRodada(j);
  abrirAoVivo(j, null);
  const festa = j.run("htmlFestaGol(ui.vivo, 'h', 'Pedro')"), mandante = j.run('clubById(ui.vivo.g.h)');
  assert.match(festa, /class="gol-festa" id="av-gol" aria-hidden="true"/, 'decorativa: o placar já é anunciado');
  assert.ok(festa.includes(`--cor:${mandante.color}`));
  assert.match(festa, /<b>Gol!<\/b><span>Pedro<\/span>/);
  assert.ok(festa.includes(`<small>${mandante.name}</small>`));
  assert.equal(festa.match(/<i style=/g).length, 24, 'confete');
  const ocup = j.run('ocupacao(ui.vivo.g)');
  assert.ok(ocup > 0 && ocup <= 1);
  assert.ok(j.html().includes(`<div class="mapa-torcida" style="--ocup:${ocup.toFixed(2)}">`));
});
