// #499: primeiro contrato profissional aos 18 anos
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie, jogarTemporada, virarTemporada } from './jogo.mjs';

const novo = () => { const j = carregarJogo({ boot: true }); j.run(`newGame('${clubeDaSerie(j, 'A', 3)}')`); return j };

test('ao fazer 18 na virada, o jovem pede contrato; o mais promissor pede mais', () => {
  const j = novo();
  j.run(`(()=>{const b=userClub().base;b.forEach(p=>{p.age=17;delete p.pedido;delete p.salarioPro});b[0].pot=95;b[1].pot=60})()`);
  const [a, b] = j.run('userClub().base.slice(0,2).map(p=>p.id)');
  jogarTemporada(j); virarTemporada(j);
  const pa = j.run(`userClub().base.find(p=>p.id==='${a}')`), pb = j.run(`userClub().base.find(p=>p.id==='${b}')`);
  assert.ok(pa.pedido && pb.pedido, 'os dois pedem');
  assert.equal(pa.pedido.ate.s, j.run('S.season'));
  assert.ok(pa.pedido.salario / pa.wage > pb.pedido.salario / pb.wage, 'joia pede proporcionalmente mais');
  assert.equal(j.run('userClub().base.filter(p=>p.age!==18).some(p=>p.pedido)'), false);
});

test('assinar põe o salário na folha; sem assinar no prazo, sai de graça', () => {
  const j = novo();
  const [a, b] = j.run(`(()=>{const B=userClub().base;B[0].pedido={salario:0.05,ate:{s:S.season,r:3}};B[1].pedido={salario:0.04,ate:{s:S.season,r:3}};return [B[0].id,B[1].id]})()`);
  const folha = j.run('wageBill(userClub())');
  assert.equal(j.run(`assinarContratoBase('${a}').ok`), true);
  assert.equal(Math.round((j.run('wageBill(userClub())') - folha) * 1000) / 1000, 0.05);
  assert.match(j.run(`assinarContratoBase('${a}').erro`), /não está pedindo/);
  j.run('S.round = 3; checarPedidosBase()');
  assert.equal(j.run(`userClub().base.some(p=>p.id==='${b}')`), false, 'saiu da base');
  assert.ok(j.run(`!ehHumano(clubById(P['${b}'].clubId))`), 'foi para um clube da IA');
  assert.equal(j.run(`userClub().base.some(p=>p.id==='${a}')`), true, 'quem assinou fica');
});

test('tela e liga: aviso com o botão Assinar e selo Profissional; ação pelo mercado da liga', () => {
  const j = novo();
  const [a, b] = j.run(`(()=>{const B=userClub().base;B[0].pedido={salario:0.05,ate:{s:S.season,r:10}};B[1].pedido={salario:0.04,ate:{s:S.season,r:10}};return [B[0].id,B[1].id]})()`);
  j.acao('go|base');
  assert.ok(j.html().includes(`data-acao="assinarNaBase|${a}"`));
  j.acao(`assinarNaBase|${a}`);
  assert.match(j.html(), /Profissional/);
  assert.doesNotMatch(j.html(), /undefined|NaN|\[object/);
  assert.equal(j.run(`acaoMercadoLiga(S, S.atual, { tipo: 'assinarBase', pid: '${b}' }).ok`), true);
});
