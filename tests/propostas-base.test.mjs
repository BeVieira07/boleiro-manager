// #498: propostas de clubes grandes por jovens da base
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie, jogarRodada } from './jogo.mjs';

// clube médio da Série B: há clubes maiores para fazer proposta
const novo = () => { const j = carregarJogo({ boot: true }); j.run(`newGame('${clubeDaSerie(j, 'B', 10)}')`); return j };
const joias = j => j.run(`(()=>{const b=userClub().base;b.forEach(p=>{p.pot=95});return b.map(p=>p.id)})()`);

test('jovens de 4 ou 5 estrelas recebem propostas de clubes maiores, sem gastar o sorteio do jogo', () => {
  const j = novo();
  joias(j);
  const rng = j.run('JSON.stringify(S.rng)');
  let n = 0;
  for (let r = 0; r < 40 && !n; r++) { j.run(`S.round=${r};tec().offers=[];propostasPelaBase(tec(),userClub(),'t')`); n = j.run('tec().offers.filter(o=>o.base).length') }
  assert.ok(n > 0, 'alguma proposta em 40 rodadas');
  assert.equal(j.run('JSON.stringify(S.rng)'), rng);
  const o = j.run('tec().offers.find(o=>o.base)');
  const de = j.run(`(clubById('${o.from}')||clubeDe('${o.from}')).strength`);
  assert.ok(de >= j.run('userClub().strength'), 'clube maior');
  assert.ok(o.amount >= j.run(`Math.max(0.1,valueOf(userClub().base.find(p=>p.id==='${o.pid}')))`) - 0.01, 'pelo valor ou acima');
  // jovem fraco não recebe
  j.run('userClub().base.forEach(p=>{p.pot=60});tec().offers=[]');
  for (let r = 0; r < 40; r++) j.run(`S.round=${r};propostasPelaBase(tec(),userClub(),'t')`);
  assert.equal(j.run('tec().offers.length'), 0);
});

test('aceitar vende o jovem da base (cria da casa) e lança o dinheiro; recusar tira a proposta', () => {
  const j = novo();
  const [a, b] = joias(j);
  const comprador = j.run(`S.clubs.filter(c=>!ehHumano(c)).sort((x,y)=>y.strength-x.strength)[0].id`);
  j.run(`clubById('${comprador}').balance=500;tec().offers.push({id:'x1',pid:'${a}',from:'${comprador}',amount:5,until:S.round+3,base:true},{id:'x2',pid:'${b}',from:'${comprador}',amount:4,until:S.round+3,base:true})`);
  j.acao('go|mercado');
  const caixa = j.run('userClub().balance');
  assert.equal(j.run(`aceitarOferta('x1').ok`), true);
  assert.equal(j.run(`P['${a}'].clubId`), comprador);
  assert.equal(j.run(`P['${a}'].formadoEm`), j.run('userClub().id'));
  assert.equal(j.run(`userClub().base.some(p=>p.id==='${a}')`), false);
  assert.equal(j.run('userClub().balance'), Math.round((caixa + 5) * 1000) / 1000);
  assert.equal(j.run(`acaoMercadoLiga(S, S.atual, { tipo: 'recusar', oid: 'x2' }).ok`), true);
  assert.equal(j.run('tec().offers.length'), 0);
});

test('tela: a proposta aparece no painel e em Mercado > Propostas, marcada como da base', () => {
  const j = novo();
  const [a] = joias(j);
  const comprador = j.run(`S.clubs.filter(c=>!ehHumano(c))[0].id`);
  j.run(`tec().offers.push({id:'x1',pid:'${a}',from:'${comprador}',amount:5,until:S.round+3,base:true})`);
  j.acao('go|clube');
  assert.ok(j.html().includes(`Proposta por ${j.run(`userClub().base[0].name`)}`));
  j.run(`propostasAbertas().length`);
  assert.equal(j.run('propostasAbertas().length'), 1);
  assert.doesNotMatch(j.html(), /undefined|NaN|\[object/);
});
