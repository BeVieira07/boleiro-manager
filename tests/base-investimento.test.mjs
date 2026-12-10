// #490: investimento nas categorias de base (níveis 1 a 5)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie, jogarTemporada, virarTemporada } from './jogo.mjs';

const novo = (div = 'A', i = 3) => { const j = carregarJogo({ boot: true }); j.run(`newGame('${clubeDaSerie(j, div, i)}')`); return j };

test('nível 1 é o de antes; investir desconta o caixa, sobe o nível e para no 5', () => {
  const j = novo();
  assert.equal(j.run('nivelBase(userClub())'), 1);
  assert.equal(j.run('userClub().base.length'), 4);
  j.run('userClub().balance = 0');
  assert.match(j.run('investirBase().erro'), /Faltam/);
  j.run('userClub().balance = 500');
  const custo = j.run('custoProximoNivel(userClub())');
  assert.ok(custo > 0);
  assert.equal(j.run('investirBase().ok'), true);
  assert.equal(j.run('nivelBase(userClub())'), 2);
  assert.equal(j.run('userClub().balance'), Math.round((500 - custo) * 1000) / 1000);
  assert.match(j.run('userClub().fin[0].desc'), /Investimento na base \(nível 2\)/);
  for (let n = 3; n <= 5; n++) assert.equal(j.run('investirBase().ok'), true);
  assert.equal(j.run('custoProximoNivel(userClub())'), null);
  assert.match(j.run('investirBase().erro'), /nível máximo/);
});

test('clube pequeno paga menos que clube grande', () => {
  assert.ok(novo('A', 0).run('custoProximoNivel(userClub())') > 3 * novo('D', 19).run('custoProximoNivel(userClub())'));
});

test('nível alto: mais jovens, mais potencial, mais craques', () => {
  const j = novo();
  const amostra = nv => j.run(`(()=>{const c=userClub();c.baseNivel=${nv};let s=0,cr=0;for(let t=0;t<800;t++){const p=novoJovem(c,t);s+=p.pot-p.ovr;if(p.pot>=c.strength+8)cr++}return [s/800,cr]})()`);
  const [m1, c1] = amostra(1), [m5, c5] = amostra(5);
  assert.ok(m5 > m1 + 2, `margem de potencial ${m1} → ${m5}`);
  assert.ok(c5 > c1 * 1.6, `craques ${c1} → ${c5}`);
  j.run('userClub().baseNivel=5;userClub().base=[];gerarBase(userClub())');
  assert.equal(j.run('userClub().base.length'), 6);
});

test('na virada: manutenção nas finanças e crescimento maior', () => {
  const j = novo();
  j.run('userClub().baseNivel=5;userClub().base.forEach(p=>{p.pot=79;p.age=16})');
  const antes = j.run('Object.fromEntries(userClub().base.map(p=>[p.id,p.ovr]))'), manut = j.run('manutencaoBase(userClub())');
  jogarTemporada(j); virarTemporada(j);
  assert.ok(j.run('S.clubs.flatMap(c=>c.fin||[])').some(f => f.desc === 'Manutenção da base (nível 5)' && Math.abs(f.amount + manut) < 1e-9));
  const depois = j.run('Object.fromEntries(userClub().base.map(p=>[p.id,p.ovr]))');
  const subiu = Object.keys(antes).filter(id => depois[id] != null).map(id => depois[id] - antes[id]);
  assert.ok(subiu.length && subiu.every(d => d >= 2 && d <= 5), `crescimento ${subiu}`);
});

test('tela: mostra o nível, compara com o próximo e investe pelo botão', () => {
  const j = novo();
  j.run('userClub().balance = 500');
  j.acao('go|base');
  let h = j.html();
  assert.match(h, /Categorias de base/); assert.match(h, /Nível 1/); assert.match(h, /data-acao="investirNaBase"/);
  assert.doesNotMatch(h, /undefined|NaN|\[object/);
  j.acao('investirNaBase');
  assert.equal(j.run('nivelBase(userClub())'), 2);
  j.run('userClub().baseNivel = 5'); j.acao('go|base');
  assert.match(j.html(), /Base no nível máximo/);
});

test('liga online: investir vai pelo mercado da liga', () => {
  const j = novo();
  j.run('userClub().balance = 500');
  const r = j.run(`acaoMercadoLiga(S, S.atual, { tipo: 'investirBase' })`);
  assert.equal(r.ok, true);
  assert.equal(j.run('nivelBase(userClub())'), 2);
});
