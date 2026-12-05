// #484: convites de outros clubes na virada da temporada, com resposta obrigatória antes de jogar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie, jogarTemporada } from './jogo.mjs';

// temporada jogada e virada; a última campanha do histórico é trocada pela do teste
function virada(j, { pos, alvo, titulos = 0, div = 'A', i = 12 } = {}) {
  j.run(`newGame('${clubeDaSerie(j, div, i)}')`);
  jogarTemporada(j);
  j.run('fecharTemporada(); iniciarTemporada(); delete tec().convites');
  j.run(`tec().historico = [...Array(${titulos})].map((_, k) => ({ s: S.season - 3 + k, div: '${div}', pos: 1, alvo: 4 })).concat({ s: S.season - 1, div: '${div}', pos: ${pos}, alvo: ${alvo} })`);
}
const tentar = (j, n = 15) => { for (let k = 0; k < n; k++) { const c = j.run('gerarConvites(tec())'); if (c.length) return c } return [] };

test('só quem bateu a meta recebe convites, de 0 a 2, de clubes de nível parecido ou acima e sem técnico', () => {
  const j = carregarJogo();
  virada(j, { pos: 3, alvo: 10 });
  const cv = tentar(j);
  assert.ok(cv.length >= 1 && cv.length <= 2, 'bateu a meta: recebe convite');
  const meu = j.run('tec().clubId');
  for (const id of cv) {
    assert.notEqual(id, meu);
    assert.ok(j.run(`nivelDe(clubById('${id}'), true)`) <= j.run(`nivelDe(clubById('${meu}'), true)`) + 0.25, 'nada muito abaixo do clube atual');
  }
  const k = carregarJogo();
  virada(k, { pos: 12, alvo: 6 });
  for (let n = 0; n < 15; n++) assert.deepEqual(k.run('gerarConvites(tec())'), [], 'meta perdida: nenhum convite');
});

test('com convite pendente a temporada não começa; aceitar troca o clube sem perder reputação; recusar mantém', () => {
  const j = carregarJogo();
  virada(j, { pos: 3, alvo: 10 });
  const cv = tentar(j), antigo = j.run('tec().clubId');
  j.run(`tec().convites = ${JSON.stringify(cv)}`);
  assert.deepEqual(j.run('jogarRodada()'), { convites: true, tecnico: 'local' });
  assert.equal(j.run('S.round'), 0, 'nada foi jogado');
  const rep = j.run("reputacao(tec(), 'convite')");
  j.acao(`aceitarConviteUI|${cv[0]}`);
  assert.equal(j.run('tec().clubId'), cv[0]);
  assert.equal(j.run('tec().demitido'), false);
  assert.equal(j.run('tec().convites'), undefined);
  const ps = j.run('tec().carreira.passagens');
  assert.equal(ps.at(-2).clube, antigo);
  assert.equal(ps.at(-2).saida, 'convite');
  assert.equal(ps.at(-1).clube, cv[0]);
  assert.ok(j.run("reputacao(tec(), 'convite')") >= rep - 30, 'sem o desconto da demissão'); // a base da série pode mudar com o clube
  jogarTemporada(j);
  assert.equal(j.run('S.round'), j.run('S.fixtures.length'));

  const k = carregarJogo();
  virada(k, { pos: 3, alvo: 10 });
  const meu = k.run('tec().clubId');
  k.run(`tec().convites = ${JSON.stringify(tentar(k))}`);
  k.acao('recusarConvitesUI');
  assert.equal(k.run('tec().clubId'), meu);
  assert.equal(k.run('tec().convites'), undefined);
  assert.notDeepEqual(k.run('jogarRodada()'), { convites: true, tecnico: 'local' });
});

test('a janela dos convites mostra só os times com a meta e não fecha sozinha', () => {
  const j = carregarJogo({ boot: true });
  virada(j, { pos: 3, alvo: 10 });
  const cv = tentar(j);
  const original = document.getElementById, raiz = document.documentElement;
  const box = { querySelector: () => ({}), setAttribute() {} }, modal = { style: {}, isConnected: true, querySelector: () => box, querySelectorAll: () => [] };
  document.documentElement = { classList: { add() {}, toggle() {} } };
  document.getElementById = id => id === 'modal' ? modal : id === 'mbox' ? box : original(id);
  try {
    j.run(`tec().convites = ${JSON.stringify(cv)}; go('clube')`);
    assert.equal(modal.style.display, 'flex');
    for (const id of cv) assert.ok(box.innerHTML.includes(`data-acao="aceitarConviteUI|${id}"`));
    assert.equal((box.innerHTML.match(/Meta: /g) || []).length, cv.length);
    assert.ok(box.innerHTML.includes('data-acao="recusarConvitesUI"'));
    assert.doesNotMatch(box.innerHTML, /undefined|NaN/);
    j.run("teclaModal({key:'Escape',preventDefault(){}})");
    assert.equal(modal.style.display, 'flex', 'Esc não fecha');
    j.acao('recusarConvitesUI');
    assert.equal(modal.style.display, 'none');
  } finally { document.getElementById = original; document.documentElement = raiz }
});

test('Consagrado pode receber convite de outro país; na liga e com vários técnicos não há convites', () => {
  const j = carregarJogo({ europa: true });
  virada(j, { pos: 1, alvo: 4, titulos: 3, i: 2 });
  assert.ok(j.run("reputacao(tec(), 'convite')") >= j.run('REP_FORA'));
  const cv = tentar(j);
  assert.ok(cv.some(id => j.run(`propostaDeFora('${id}')`)), 'um convite de fora');
  const fora = cv.find(id => j.run(`propostaDeFora('${id}')`)), pais = j.run(`clubeEuropeu('${fora}').pais`), temporada = j.run('S.season');
  assert.match(j.run(`metaDoConvite('${fora}').texto`), /\w/);
  j.run(`tec().convites = ${JSON.stringify(cv)}`);
  j.acao(`aceitarConviteUI|${fora}`);
  assert.equal(j.run('S.pais'), pais);
  assert.equal(j.run('S.season'), temporada, 'a temporada que começa, não a seguinte');

  const k = carregarJogo();
  virada(k, { pos: 3, alvo: 10 });
  k.run("S.managers.t2 = { ...tec(), id: 't2', clubId: S.clubs.find(c => c.id !== tec().clubId).id }");
  for (let n = 0; n < 15; n++) assert.deepEqual(k.run('gerarConvites(tec())'), []);
});

test('a meta de um clube de 2ª divisão europeia nomeia a divisão de cima', () => {
  const j = carregarJogo({ europa: true });
  j.run(`newGame('${clubeDaSerie(j)}')`);
  for (const liga of ['GB2', 'ES2', 'IT2', 'FR2', 'PO2']) {
    const ids = j.run(`clubesEuropa().filter(c => c.liga === '${liga}').map(c => c.id)`);
    for (const id of ids) assert.doesNotMatch(j.run(`metaDoConvite('${id}').texto`), /undefined/, `${liga} ${id}`);
  }
});

// #512: campeão da Série A recebe convite europeu na virada; a campanha que acabou e os títulos expressivos contam
test('campeão da Série A recebe convite de clube de fora na virada', () => {
  const j = carregarJogo({ europa: true });
  virada(j, { pos: 1, alvo: 1, i: 0 });
  assert.equal(j.run('divOf(clubDo(tec()))'), 'A');
  j.run("tec().carreira.temporadas.push({ s: S.season - 1, div: 'A', pos: 1, alvo: 1 }); tec().carreira.titulos = [{ s: S.season - 1, comp: 'serie', nome: 'Série A', clube: tec().clubId }]"); // só este título, ganhe ou não a temporada jogada
  assert.equal(j.run('pesoTitulos(tec())'), 12);
  assert.ok(j.run("reputacao(tec(), 'convite') + pesoTitulos(tec())") >= j.run('REP_FORA'));
  for (let n = 0; n < 5; n++) assert.ok(j.run('gerarConvites(tec())').some(id => j.run(`propostaDeFora('${id}')`)), 'título garante o convite de fora');

  // campanha acima da meta conta na virada (antes a rodada 0 zerava a diferença)
  const k = carregarJogo();
  virada(k, { pos: 3, alvo: 10 });
  const comCampanha = k.run("reputacao(tec(), 'convite')");
  k.run('tec().historico.at(-1).alvo = 3');
  assert.equal(comCampanha - k.run("reputacao(tec(), 'convite')"), 21);
});
