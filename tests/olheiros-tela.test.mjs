// #532: tela dos olheiros: + abre a janela (nível, contrato, posições), o mapa escolhe país e liga, confirmar contrata;
// o relatório aparece na Base com Trazer e Dispensar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie, jogarRodada, problemasNasTelas } from './jogo.mjs';

function comJanela(t) {
  const original = document.getElementById, raiz = document.documentElement;
  document.documentElement = { classList: { add() {}, toggle() {}, remove() {} } };
  const box = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [], setAttribute() {} };
  const modal = { style: {}, isConnected: true, querySelector: () => box, querySelectorAll: () => [] };
  document.getElementById = id => id === 'modal' ? modal : id === 'mbox' ? box : original(id);
  t.after(() => { document.getElementById = original; document.documentElement = raiz });
  return { box, modal };
}

test('o + abre a janela; nível, contrato, posições, mapa, país e liga; confirmar contrata e cobra', t => {
  const j = carregarJogo({ boot: true });
  j.run(`newGame('${clubeDaSerie(j)}'); userClub().balance = 500; go('base')`);
  assert.match(j.html(), /Seus olheiros/);
  assert.match(j.html(), /data-acao="abrirOlheiros"/);
  const { box, modal } = comJanela(t);
  j.acao('abrirOlheiros');
  assert.equal(modal.style.display, 'flex');
  assert.match(box.innerHTML, /Escolha o olheiro/);
  assert.equal((box.innerHTML.match(/data-acao="olhNivel\|/g) || []).length, 5);
  assert.equal((box.innerHTML.match(/data-acao="olhContrato\|/g) || []).length, 3);
  j.acao('olhNivel|3'); j.acao('olhContrato|1'); j.acao('olhPos|A'); j.acao('olhPos|M');
  assert.match(box.innerHTML, /Ataque, Meio/);
  j.acao('olhPasso|mapa');
  assert.match(box.innerHTML, /img\/olheiros\/mapa-mundo\.svg/);
  assert.match(box.innerHTML, /data-acao="olhPais\|Brasil"/);
  j.acao('olhMapa|europa');
  assert.match(box.innerHTML, /mapa-europa\.svg/);
  for (const p of ['Inglaterra', 'França', 'Espanha', 'Portugal', 'Itália']) assert.match(box.innerHTML, new RegExp(`data-acao="olhPais\\|${p}"`));
  j.acao('olhPais|Itália');
  assert.match(box.innerHTML, /data-acao="olhLiga\|IT1" disabled/, '3 estrelas não alcança a Serie A');
  assert.match(box.innerHTML, /data-acao="olhConfirmar" disabled/);
  j.acao('olhLiga|IT1');
  assert.match(box.innerHTML, /data-acao="olhConfirmar" disabled/, 'travada não escolhe');
  j.acao('olhLiga|IT2');
  assert.doesNotMatch(box.innerHTML, /data-acao="olhConfirmar" disabled/);
  assert.doesNotMatch(box.innerHTML, /undefined|NaN/);
  const caixa = j.run('userClub().balance'), preco = j.run(`precoOlheiro(userClub(), 3, 1)`);
  j.acao('olhConfirmar');
  assert.equal(modal.style.display, 'none');
  const o = j.run('userClub().olheiros[0]');
  assert.deepEqual([o.n, o.liga, o.pos], [3, 'IT2', ['A', 'M']]);
  assert.ok(Math.abs(j.run('userClub().balance') - (caixa - preco)) < 1e-6);
  assert.match(j.html(), /Serie B/);
  assert.deepEqual(problemasNasTelas(j, ['base']), []);
});

test('o relatório aparece na Base; trazer leva o jovem à base', () => {
  const j = carregarJogo({ boot: true });
  j.run(`newGame('${clubeDaSerie(j)}'); userClub().balance = 500`);
  j.run(`contratarOlheiro({ n: 4, temporadas: 1, pos: ['geral'], liga: 'PO1' })`);
  jogarRodada(j, 6);
  j.run("go('base')");
  const h = j.html(), rel = j.run('userClub().relatorio');
  assert.match(h, /Relatório dos olheiros/);
  for (const e of rel) assert.match(h, new RegExp(`data-acao="trazerOlheiro\\|${e.id}"`));
  const n = j.run('userClub().base.length');
  j.acao(`trazerOlheiro|${rel[0].id}`);
  assert.equal(j.run('userClub().base.length'), n + 1);
  j.acao(`dispensarOlheiro|${rel[1].id}`);
  assert.equal(j.run('(userClub().relatorio || []).length'), rel.length - 2);
  assert.deepEqual(problemasNasTelas(j, ['base']), []);
});
