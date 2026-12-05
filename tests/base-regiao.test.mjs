// #491: região de captação dos olheiros
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie } from './jogo.mjs';

const novo = () => { const j = carregarJogo({ boot: true }); j.run(`newGame('${clubeDaSerie(j, 'A', 3)}')`); j.run('userClub().balance = 500'); return j };
const posicoes = (j, regiao) => j.run(`(()=>{const c=userClub();c.baseRegiao='${regiao}';const n={G:0,D:0,M:0,A:0};let pot=0,cr=0;for(let t=0;t<1500;t++){const p=novoJovem(c,t);n[p.pos]++;pot+=p.pot-p.ovr;if(p.pot>=c.strength+8)cr++}return {...n,pot:pot/1500,cr}})()`);

test('cada região tem seu perfil de posições, potencial e craques', () => {
  const j = novo();
  const br = posicoes(j, 'brasil'), ne = posicoes(j, 'nordeste'), sul = posicoes(j, 'sul'), se = posicoes(j, 'sudeste'), no = posicoes(j, 'norte'), ar = posicoes(j, 'argentina');
  assert.ok(ne.A > br.A * 2, `Nordeste: atacantes ${br.A} → ${ne.A}`);
  assert.ok(sul.G > br.G * 1.4 && sul.D > br.D, 'Sul: goleiros e defensores');
  assert.ok(se.M > br.M * 1.1, 'Sudeste: meias');
  assert.ok(no.cr > br.cr * 1.3, `Norte: craques ${br.cr} → ${no.cr}`);
  assert.ok(ar.pot > br.pot + 0.5, 'Argentina: mais potencial');
});

test('escolher região: custo, uma vez por temporada e exterior só no nível 4', () => {
  const j = novo();
  assert.match(j.run(`escolherRegiaoBase('argentina').erro`), /nível 4/);
  assert.match(j.run(`escolherRegiaoBase('brasil').erro`), /já estão/);
  const caixa = j.run('userClub().balance'), custo = j.run(`custoRegiao(userClub(),'sul')`);
  assert.equal(j.run(`escolherRegiaoBase('sul').ok`), true);
  assert.equal(j.run('userClub().balance'), Math.round((caixa - custo) * 1000) / 1000);
  assert.match(j.run(`escolherRegiaoBase('nordeste').erro`), /uma vez|nesta temporada/);
  j.run('S.season++;userClub().baseNivel=4');
  assert.ok(j.run(`custoRegiao(userClub(),'africa')`) > j.run(`custoRegiao(userClub(),'nordeste')`));
  assert.equal(j.run(`escolherRegiaoBase('africa').ok`), true);
  assert.equal(j.run('regiaoBase(userClub()).nome'), 'África');
});

test('tela e liga: chips da região, exterior bloqueado e ação pelo mercado da liga', () => {
  const j = novo();
  j.acao('go|base');
  const h = j.html();
  assert.match(h, /Região da academia/); assert.match(h, /Todo o Brasil/);
  assert.match(h, /data-acao="regiaoNaBase\|africa" disabled/);
  assert.doesNotMatch(h, /undefined|NaN|\[object/);
  j.acao('regiaoNaBase|nordeste');
  assert.equal(j.run('userClub().baseRegiao'), 'nordeste');
  j.run('S.season++');
  assert.equal(j.run(`acaoMercadoLiga(S, S.atual, { tipo: 'regiaoBase', regiao: 'sul' }).ok`), true);
  assert.equal(j.run('userClub().baseRegiao'), 'sul');
});
