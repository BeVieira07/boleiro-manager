// #495: emprestar jovens para rodar e voltar melhor
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie, jogarRodada } from './jogo.mjs';

const novo = () => { const j = carregarJogo({ boot: true }); j.run(`newGame('${clubeDaSerie(j, 'A', 3)}')`); return j };
const jovemDoElenco = j => j.run(`(()=>{const p=userClub().players.filter(p=>p.pos==='M').sort((a,b)=>a.ovr-b.ovr)[0];p.age=19;return p.id})()`);

test('do elenco: vai para um clube de divisão menor onde seria titular, e não vale para mais velhos', () => {
  const j = novo();
  const id = jovemDoElenco(j);
  const destino = j.run(`(()=>{const c=destinoParaRodar(P['${id}'],userClub());return {div:divOf(c),forca:c.strength,ovr:P['${id}'].ovr}})()`);
  assert.notEqual(destino.div, 'A', 'divisão menor');
  assert.ok(destino.forca <= destino.ovr + 2, 'clube em que ele seria titular');
  const r = j.run(`emprestarParaRodar('${id}')`);
  assert.equal(r.ok, true, r.erro);
  assert.equal(j.run(`loanOf('${id}').ovr0`), j.run(`P['${id}'].ovr`));
  assert.notEqual(j.run(`P['${id}'].clubId`), j.run('userClub().id'));
  const velho = j.run(`(()=>{const p=userClub().players.find(p=>p.age>21&&!loanOf(p.id));return p.id})()`);
  assert.match(j.run(`emprestarParaRodar('${velho}').erro`), /até 21 anos/);
});

test('direto da base: sai sem promover e volta para a base no fim, contando a evolução', () => {
  const j = novo();
  j.run('userClub().players.length = 25');
  const id = j.run(`(()=>{const p=userClub().base[0];p.age=17;return p.id})()`);
  assert.equal(j.run(`emprestarParaRodar('${id}').ok`), true);
  assert.equal(j.run(`userClub().base.some(p=>p.id==='${id}')`), false);
  assert.equal(j.run(`!!P['${id}'] && loanOf('${id}').base`), true);
  // força a volta agora, com o jogador mais forte
  j.run(`(()=>{const l=loanOf('${id}');l.fim={s:S.season,r:S.round};P['${id}'].ovr=l.ovr0+3})()`);
  j.run('processLoans()');
  assert.equal(j.run(`userClub().base.some(p=>p.id==='${id}')`), true, 'voltou para a base');
  assert.equal(j.run(`!!P['${id}']`), false, 'fora do índice do elenco');
  assert.ok(j.run(`tec().news.some(n=>/voltou ao .*overall \\d+ \\(\\+3\\)/.test(n.t))`));
});

test('tela e liga: botão Rodar para jovens; ação pelo mercado da liga', () => {
  const j = novo();
  j.run('userClub().base[0].age=17');
  j.acao('go|base');
  assert.match(j.html(), /data-acao="rodarJovem\|/);
  const id = jovemDoElenco(j);
  j.acao('go|elenco');
  assert.ok(j.html().includes(`data-acao="rodarJovem|${id}"`));
  assert.doesNotMatch(j.html(), /undefined|NaN|\[object/);
  j.acao(`rodarJovem|${id}`);
  assert.ok(j.run(`!!loanOf('${id}')`));
  const outro = j.run(`(()=>{const p=userClub().players.filter(p=>p.pos==='A'&&!loanOf(p.id)).sort((a,b)=>a.ovr-b.ovr)[0];p.age=20;return p.id})()`);
  assert.equal(j.run(`acaoMercadoLiga(S, S.atual, { tipo: 'rodarJovem', pid: '${outro}' }).ok`), true);
});
