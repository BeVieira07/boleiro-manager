// #476: cada tela tem seu endereço (#/...); Voltar do navegador e F5 seguem a rota.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie } from './jogo.mjs';

// location e history de mentira: pilha de endereços, como no navegador
function navegadorFalso() {
  const pilha = ['#/'];
  let i = 0;
  globalThis.location = { hash: '' };
  globalThis.history = {
    pushState(_, __, h) { pilha.splice(i + 1); pilha.push(h); i++; location.hash = h },
    replaceState(_, __, h) { pilha[i] = h; location.hash = h },
  };
  return { pilha, voltar(j) { i--; location.hash = pilha[i]; j.run('seguirRota()') }, posicao: () => i };
}
function semNavegador() { delete globalThis.location; delete globalThis.history }

test('trocar de tela muda o endereço e o Voltar do navegador volta à tela anterior', () => {
  const nav = navegadorFalso();
  try {
    const j = carregarJogo({ boot: true });
    j.run('zerarRotas()');
    j.run(`newGame('${clubeDaSerie(j)}')`);
    const id = j.run('S.saveId');
    assert.equal(location.hash, `#/jogo/${id}/clube`);
    j.acao('go|elenco');
    assert.equal(location.hash, `#/jogo/${id}/elenco`);
    j.acao('go|mercado');
    assert.equal(location.hash, `#/jogo/${id}/mercado`);
    j.run('render()'); // redesenhar a mesma tela não cria entrada nova
    const n = nav.posicao();
    j.run('render()');
    assert.equal(nav.posicao(), n);
    nav.voltar(j);
    assert.equal(j.run('ui.view'), 'elenco');
    nav.voltar(j);
    assert.equal(j.run('ui.view'), 'clube');
    assert.ok(j.run('S'), 'segue no jogo');
  } finally { semNavegador() }
});

test('voltar até o menu sai do jogo salvando; F5 numa rota abre o save na tela dela', () => {
  navegadorFalso();
  try {
    const j = carregarJogo({ boot: true });
    j.run('zerarRotas()');
    j.run(`newGame('${clubeDaSerie(j)}')`);
    const id = j.run('S.saveId');
    j.run('if (validateLineup()) userClub().lineup = autoXI(userClub()); jogarRodada(); save()');
    location.hash = '#/menu';
    j.run('seguirRota()');
    assert.equal(j.run('S'), null);
    assert.equal(j.run('ui.view'), 'menu');
    // F5 com o endereço de uma tela do jogo
    location.hash = `#/jogo/${id}/financas`;
    j.run('zerarRotas(); iniciar()');
    assert.equal(j.run('S.saveId'), id);
    assert.equal(j.run('S.round'), 1, 'o save foi aberto com a rodada jogada');
    assert.equal(j.run('ui.view'), 'financas');
    assert.equal(location.hash, `#/jogo/${id}/financas`);
  } finally { semNavegador() }
});

test('rota de save que não existe cai no menu; rota de liga cai na lista de ligas; o jogo ao vivo não tem rota', () => {
  navegadorFalso();
  try {
    const j = carregarJogo({ boot: true });
    location.hash = '#/jogo/nao-existe/elenco';
    j.run('zerarRotas(); iniciar()');
    assert.equal(j.run('S'), null);
    assert.equal(j.run('ui.view'), 'menu');
    location.hash = '#/liga/abc/clube';
    j.run('zerarRotas(); iniciar()');
    assert.equal(j.run('ui.view'), 'ligas');
    j.run(`newGame('${clubeDaSerie(j)}')`);
    j.run("ui.view = 'aovivo'");
    assert.equal(j.run('rotaAtual()'), null);
  } finally { semNavegador() }
});

test('o # do login (token ou erro do Supabase) não é rota e fica intacto', () => {
  navegadorFalso();
  try {
    const j = carregarJogo({ boot: true });
    for (const h of ['#access_token=abc&type=magiclink', '#error_code=otp_expired']) {
      location.hash = h;
      j.run('zerarRotas(); iniciar()');
      assert.equal(location.hash, h, 'o login ainda precisa ler o endereço');
      assert.equal(j.run('ui.view'), 'landing');
      j.run("go('menu')");
      assert.equal(location.hash, h);
    }
  } finally { semNavegador() }
});
