// #494: jovem que joga como titular evolui mais rápido
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie, jogarRodada, jogarTemporada, virarTemporada } from './jogo.mjs';

const novo = () => { const j = carregarJogo({ boot: true }); j.run(`newGame('${clubeDaSerie(j, 'A', 3)}')`); return j };

test('conta os jogos como titular de cada jogador', () => {
  const j = novo();
  for (let r = 0; r < 3; r++) jogarRodada(j);
  const titulares = j.run('userClub().players.filter(p=>p.jt>0).length');
  assert.ok(titulares >= 11, `${titulares} com jogos`);
  assert.ok(j.run('userClub().players.every(p=>(p.jt||0)<=3)'));
  assert.ok(j.run('S.clubs.filter(c=>!ehHumano(c)).some(c=>c.players.some(p=>p.jt>0))'), 'clubes da IA também');
});

test('bônus na virada: +1 com 10 jogos, +2 com 25, só para jovens e até o potencial', () => {
  const j = novo();
  assert.equal(j.run('bonusMinutagem({age:22,jt:30})'), 2, '21 anos na temporada (22 depois do aniversário)');
  assert.equal(j.run('bonusMinutagem({age:22,jt:12})'), 1);
  assert.equal(j.run('bonusMinutagem({age:22,jt:9})'), 0);
  assert.equal(j.run('bonusMinutagem({age:23,jt:30})'), 0, 'mais velho não ganha');
  jogarTemporada(j);
  // 8 jovens iguais com muito potencial: 4 titulares o ano todo, 4 sem jogos (o crescimento pela idade é sorteado)
  const ids = j.run(`(()=>{const L=userClub().players.filter(p=>p.pos!=='G').slice(0,8);L.forEach((p,i)=>{p.age=19;p.ovr=60;p.pot=90;p.forma=0;p.o0=60;p.oT=60;p.jt=i<4?30:0});return L.map(p=>p.id)})()`);
  virarTemporada(j);
  const ovr = ids.map(id => j.run(`P['${id}'].ovr`)), media = L => L.reduce((s, x) => s + x, 0) / L.length;
  assert.ok(media(ovr.slice(0, 4)) - media(ovr.slice(4)) > 1, `com jogos ${ovr.slice(0, 4)}, sem jogos ${ovr.slice(4)}`);
  assert.ok(j.run('S.clubs.flatMap(c=>c.players).every(p=>!p.jt)'), 'contagem zerada na virada');
});

test('no teto do potencial, a rodagem não passa do potencial', () => {
  const j = novo();
  jogarTemporada(j);
  const id = j.run(`(()=>{const p=userClub().players.find(p=>p.pos!=='G');p.age=19;p.ovr=70;p.pot=70;p.jt=40;return p.id})()`);
  virarTemporada(j);
  assert.ok(j.run(`P['${id}'].ovr`) <= 70);
});
