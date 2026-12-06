import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, jogarRodada } from './jogo.mjs';

const novo = () => { const j = carregarJogo({ boot: true }); j.run("newGame('c127')"); return j };

test('#552: com ingresso normal e estádio original, a bilheteria pelo público fica, na média, igual à de antes', () => {
  const j = novo();
  jogarRodada(j, 4);
  const r = j.run('S.fixtures.slice(0, 4).flat().filter(g => g.pub).map(g => rendaDoJogo(clubById(g.h), g, 1))');
  const media = r.reduce((s, x) => s + x, 0) / r.length;
  assert.ok(r.length > 100 && media > 0.92 && media < 1.08, `média ${media.toFixed(3)} em ${r.length} jogos`);
  assert.equal(j.run("rendaDoJogo(userClub(), { h: 'c127', a: 'c124' }, 2)"), 2, 'jogo sem público (de antes da #550): a bilheteria de antes');
});

test('#552: ingresso popular enche mais, caro enche menos e rende mais por torcedor; reforma dá lugares e renda', () => {
  const j = novo();
  const g = "{ h: 'c7832', a: 'c155' }"; // Castelão de 75 mil para o Maranhão: nunca lota
  const pub = id => j.run(`publicoDoJogo(${g}, { ...clubById('c7832'), ingresso: '${id}' })`);
  assert.ok(pub('popular') > pub('normal') && pub('normal') > pub('caro'), `${pub('popular')} > ${pub('normal')} > ${pub('caro')}`);
  // mesmo público (estádio lotado): o caro rende 40% a mais e o popular 30% a menos
  const renda = (id, nivel = 1) => j.run(`rendaDoJogo({ ...clubById('c127'), ingresso: '${id}', estadioNivel: ${nivel} }, { h: 'c127', a: 'c124', pub: 50000 }, 1)`);
  assert.ok(Math.abs(renda('caro') / renda('normal') - 1.4) < 1e-9);
  assert.ok(Math.abs(renda('popular') / renda('normal') - 0.7) < 1e-9);
  assert.ok(Math.abs(renda('normal', 3) / renda('normal') - 1.18) < 1e-9, 'camarotes: +18% por torcedor');
  assert.equal(j.run("capacidade({ ...clubById('c127'), estadioNivel: 5 })"), Math.round(78838 * 1.3));
  assert.ok(j.run(`publicoDoJogo(${g}, { ...clubById('c7832'), estadioNivel: 5 })`) > pub('normal'), 'a reforma atrai público');
});

test('#552: escolher o ingresso e reformar (com caixa), manutenção na virada e as mesmas ações na liga', () => {
  const j = novo();
  assert.match(j.run("escolherIngresso('vip')").erro, /desconhecido/);
  assert.match(j.run("escolherIngresso('normal')").erro, /já está/);
  assert.equal(j.run("escolherIngresso('caro')").ok, true);
  assert.equal(j.run('userClub().ingresso'), 'caro');
  j.run("escolherIngresso('normal')");
  assert.equal(j.run("'ingresso' in userClub()"), false, 'normal não grava campo');
  j.run('userClub().balance = 0');
  assert.match(j.run('reformarEstadio()').erro, /Faltam/);
  j.run('userClub().balance = 500');
  const custo = j.run('custoReforma(userClub())');
  assert.equal(j.run('reformarEstadio()').ok, true);
  assert.equal(j.run('nivelEstadio(userClub())'), 2);
  assert.ok(Math.abs(j.run('userClub().balance') - (500 - custo)) < 0.01);
  j.run('userClub().estadioNivel = 5');
  assert.match(j.run('reformarEstadio()').erro, /máximo/);
  j.run('userClub().fin = []; cobrarManutencaoEstadios()');
  assert.ok(j.run("userClub().fin.some(f => f.desc === 'Manutenção do estádio (Arena moderna)' && f.amount < 0)"), 'cobra a manutenção');
  j.run('userClub().estadioNivel = 1; userClub().balance = 500');
  assert.equal(j.run("acaoMercadoLiga(S, S.atual, { tipo: 'ingresso', ingresso: 'popular' })").ok, true);
  assert.equal(j.run('userClub().ingresso'), 'popular');
  assert.equal(j.run("acaoMercadoLiga(S, S.atual, { tipo: 'reformarEstadio' })").ok, true);
  assert.equal(j.run('nivelEstadio(userClub())'), 2);
});

test('#552: o Painel mostra os três preços com a prévia do próximo jogo em casa e a reforma com confirmação', () => {
  const j = novo();
  j.run("go('clube')");
  let h = j.html();
  assert.match(h, /<div class="ingressos" role="group" aria-label="Preço do ingresso">/);
  assert.match(h, /data-acao="ingressoEstadio\|normal"><b>Normal<\/b><small><svg[^>]*><path[^>]*\/><\/svg>[\d,]+ mil<span class="sr"> torcedores<\/span><\/small><small>≈ R\$ /);
  assert.match(h, /class="ingresso on" aria-pressed="true" data-acao="ingressoEstadio\|normal"/);
  assert.match(h, /Prévia do próximo jogo em casa, contra /);
  assert.doesNotMatch(h, /undefined|NaN|\[object/);
  j.acao('ingressoEstadio|caro');
  assert.equal(j.run('userClub().ingresso'), 'caro');
  assert.match(j.html(), /class="ingresso on" aria-pressed="true" data-acao="ingressoEstadio\|caro"/);
  j.run('userClub().balance = 500'); j.acao('go|clube');
  assert.match(j.html(), /<th scope="col">Reformado<\/th>/);
  j.acao('reformarNoEstadio');
  assert.equal(j.run('nivelEstadio(userClub())'), 2, 'a confirmação responde sim nos testes');
  j.run('userClub().estadioNivel = 5'); j.acao('go|clube');
  assert.match(j.html(), /Estádio no nível máximo/);
});
