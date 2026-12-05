// #493: foco de treino dos jovens da base
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie, jogarTemporada, virarTemporada } from './jogo.mjs';

const novo = () => { const j = carregarJogo({ boot: true }); j.run(`newGame('${clubeDaSerie(j, 'A', 3)}')`); return j };

test('escolher foco: goleiro só no gol, jogador de linha fora do gol; vazio tira o foco', () => {
  const j = novo();
  const g = j.run(`(()=>{const p=userClub().base[0];p.pos='G';p.pd='GOL';return p.id})()`), d = j.run(`(()=>{const p=userClub().base[1];p.pos='D';p.pd='ZAG';return p.id})()`);
  assert.match(j.run(`escolherFocoBase('${g}','finalizacao').erro`), /Goleiro/);
  assert.match(j.run(`escolherFocoBase('${d}','goleiro').erro`), /Goleiro/);
  assert.equal(j.run(`escolherFocoBase('${d}','defesa').ok`), true);
  assert.equal(j.run(`userClub().base[1].foco`), 'defesa');
  assert.equal(j.run(`escolherFocoBase('${d}','').ok`), true);
  assert.equal(j.run(`'foco' in userClub().base[1]`), false);
  assert.equal(j.run(`acaoMercadoLiga(S, S.atual, { tipo: 'focoBase', pid: '${d}', foco: 'finalizacao' }).ok`), true, 'liga online');
});

test('na virada: foco da posição cresce mais; foco de outra cresce menos e às vezes troca de posição', () => {
  const j = novo();
  // 40 defensores iguais: metade treina defesa, metade finalização (amostra grande: a média não depende do sorteio)
  j.run(`(()=>{const c=userClub(),b=c.base;c.base=Array.from({length:40},(_,i)=>({...b[i%b.length],id:b[i%b.length].id+'x'+i}));c.base.forEach((p,i)=>{p.pos='D';p.pd='ZAG';p.age=16;p.pot=95;p.ovr=50;delete p.faixa;p.foco=i%2?'finalizacao':'defesa'})})()`);
  jogarTemporada(j); virarTemporada(j);
  const L = j.run(`userClub().base.filter(p=>p.foco).map(p=>({f:p.foco,ovr:p.ovr,pos:p.pos,troca:mulberry32(hashStr(p.id+'|foco|'+(S.season-1)))()<FOCO_TROCA}))`);
  const media = f => { const x = L.filter(p => p.f === f); return x.reduce((s, p) => s + p.ovr, 0) / x.length };
  assert.ok(media('defesa') > media('finalizacao') + 1, `defesa ${media('defesa')} x finalização ${media('finalizacao')}`);
  assert.ok(L.filter(p => p.f === 'defesa').every(p => p.pos === 'D' && p.ovr >= 52), 'foco da posição: +1 sobre o mínimo');
  const trocou = L.filter(p => p.f === 'finalizacao' && p.pos === 'A').length;
  assert.equal(trocou, L.filter(p => p.f === 'finalizacao' && p.troca).length, 'troca quem o sorteio fixo manda');
  assert.ok(L.filter(p => p.f === 'finalizacao' && !p.troca).every(p => p.pos === 'D'));
  // com muitos jovens, a troca acontece perto de 40%
  const taxa = j.run(`(()=>{let n=0;for(let i=0;i<500;i++){const r=mulberry32(hashStr('teste'+i+'|foco|'+S.season))();if(r<FOCO_TROCA)n++}return n/500})()`);
  assert.ok(taxa > 0.3 && taxa < 0.5);
});

test('tela: seletor de treino só com os focos permitidos', () => {
  const j = novo();
  j.run(`(()=>{const b=userClub().base;b[0].pos='G';b[0].pd='GOL';b[1].pos='M';b[1].pd='MEI'})()`);
  j.acao('go|base');
  const h = j.html();
  assert.match(h, /data-mudar="focoNaBase\|/);
  assert.match(h, /Passe e criação \(cresce mais\)/);
  assert.match(h, /Defesa \(pode mudar de posição\)/);
  assert.doesNotMatch(h, /undefined|NaN|\[object/);
});
