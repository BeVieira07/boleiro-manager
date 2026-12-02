// #492: potencial dos jovens da base revelado aos poucos
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie, jogarTemporada, virarTemporada } from './jogo.mjs';

const novo = () => { const j = carregarJogo({ boot: true }); j.run(`newGame('${clubeDaSerie(j, 'A', 3)}')`); return j };

test('o jovem chega com uma faixa que sempre contém o potencial real', () => {
  const j = novo();
  const ok = nv => j.run(`(()=>{const c=userClub();c.baseNivel=${nv};const L=[];for(let t=0;t<400;t++){const p=novoJovem(c,t);L.push([p.faixa[0],p.faixa[1],estrelasPot(p)])}return L})()`);
  for (const [nv, larg] of [[1, 2], [5, 1]]) {
    const L = ok(nv);
    assert.ok(L.every(([lo, hi, real]) => lo <= real && real <= hi && hi - lo === larg && lo >= 1 && hi <= 5), `nível ${nv}`);
  }
  assert.ok(j.run('userClub().base.every(p=>Array.isArray(p.faixa))'), 'a base do jogo novo também');
});

test('a faixa estreita na virada (mais rápido no nível 4) e some ao promover', () => {
  const j = novo();
  const larguras = () => j.run('userClub().base.filter(p=>p.age<20).map(p=>p.faixa?p.faixa[1]-p.faixa[0]:0)');
  const ids = j.run('userClub().base.map(p=>p.id)');
  jogarTemporada(j); virarTemporada(j);
  const velhos = j.run(`userClub().base.filter(p=>${JSON.stringify(ids)}.includes(p.id))`);
  assert.ok(velhos.length && velhos.every(p => !p.faixa || (p.faixa[1] - p.faixa[0] === 1 && p.faixa[0] <= j.run(`estrelasPot(userClub().base.find(x=>x.id==='${p.id}'))`))), 'nível 1: de 2 para 1 estrela');
  j.run('userClub().baseNivel = 4');
  jogarTemporada(j); virarTemporada(j);
  assert.ok(j.run(`userClub().base.filter(p=>${JSON.stringify(ids)}.includes(p.id)).every(p=>!p.faixa)`), 'revelados');
  assert.ok(larguras().length);
  const id = j.run('userClub().base.find(p=>p.faixa).id');
  j.run('userClub().players.length = 25');
  j.run(`promoverDaBase('${id}')`);
  assert.equal(j.run(`'faixa' in P['${id}']`), false);
});

test('tela: mostra a faixa estimada sem revelar o real; selos e ordem pelo que se vê', () => {
  const j = novo();
  j.run('(()=>{const b=userClub().base;b[0].pot=95;b[0].faixa=[3,5];b[1].pot=70;delete b[1].faixa})()');
  j.acao('go|base');
  const h = j.html();
  assert.match(h, /Potencial estimado: de 3 a 5 estrelas/);
  assert.doesNotMatch(h, /Joia/, 'joia só quando o técnico sabe');
  assert.doesNotMatch(h, /undefined|NaN|\[object/);
});
