// #486: tela da base com filtro por posição, ordenação e selos
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie } from './jogo.mjs';

test('tela da base: filtra por posição, ordena, mostra selos e trava o Promover com elenco cheio', () => {
  const j = carregarJogo({ boot: true });
  j.run(`newGame('${clubeDaSerie(j, 'A', 10)}')`);
  j.run(`(()=>{const b=userClub().base;b[0].pos='G';b[1].pos='A';b.forEach(p=>delete p.faixa);b[0].pot=95;b[1].age=20;b[1].pot=b[1].ovr;b[2].age=16;b[3].age=17})()`);
  const [g, a] = j.run('userClub().base.slice(0,2).map(p=>p.name)');
  j.acao('go|base');
  let h = j.html();
  assert.match(h, /Joia/); assert.match(h, /Último ano/); assert.match(h, /Sai da base na virada/);
  assert.ok(h.indexOf(g) < h.indexOf(a), 'por potencial, a joia vem primeiro');
  j.acao('filtrarBase|ord|idade');
  h = j.html();
  assert.ok(h.indexOf(a) < h.indexOf(g), 'por idade, o mais velho vem primeiro');
  j.acao('filtrarBase|grupo|G');
  h = j.html();
  assert.ok(h.includes(g) && !h.includes(`>${a}<`), 'só goleiros');
  assert.doesNotMatch(h, /promoverBase\|[^"]*"[^>]*disabled/);
  j.acao('filtrarBase|grupo|');
  j.run('while(userClub().players.length<40)userClub().players.push({...userClub().players[0],id:"x"+userClub().players.length})');
  j.acao('go|base');
  assert.match(j.html(), /promoverBase\|[^"]*"[^>]*disabled/, 'elenco cheio: Promover desabilitado');
  assert.match(j.html(), /Cheio: venda alguém para promover/);
});
