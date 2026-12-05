// #531: olheiros da base: contratar (conferido), relatório a cada 6 rodadas sem o potencial exato, trazer para a base.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie, jogarRodada } from './jogo.mjs';

const novo = (semente) => { const j = carregarJogo(semente ? { semente } : {}); j.run(`newGame('${clubeDaSerie(j)}')`); j.run('userClub().balance = 500'); return j };
const contratar = (j, a) => j.run(`contratarOlheiro(${JSON.stringify(a)})`);

test('contratar confere nível, contrato, posições, liga, alcance, vagas e caixa; cobra pelo tempo de contrato', () => {
  const j = novo();
  const base = { n: 3, temporadas: 2, pos: ['geral'], liga: 'ES2' };
  for (const [a, msg] of [
    [{ ...base, n: 6 }, /Nível/], [{ ...base, temporadas: 4 }, /1, 2 ou 3/], [{ ...base, pos: ['X'] }, /Geral ou/],
    [{ ...base, pos: ['geral', 'A'] }, /Geral ou/], [{ ...base, liga: 'XX' }, /desconhecida/],
    [{ ...base, liga: 'ES1' }, /não alcança/], [{ ...base, n: 1, liga: 'A' }, /não alcança/],
  ]) assert.match(contratar(j, a).erro, msg, JSON.stringify(a));
  const caixa = j.run('userClub().balance'), um = j.run(`precoOlheiro(userClub(), 3, 1)`), dois = j.run(`precoOlheiro(userClub(), 3, 2)`);
  assert.ok(dois < 2 * um, 'contrato longo sai mais barato por temporada');
  assert.equal(contratar(j, base).ok, true);
  assert.ok(Math.abs(j.run('userClub().balance') - (caixa - dois)) < 1e-6);
  assert.match(j.run('userClub().fin.at(-1).desc'), /Olheiro de 3 estrelas \(2 temporadas\)/);
  assert.equal(contratar(j, { ...base, n: 1, liga: 'D', pos: ['G', 'D'] }).ok, true);
  assert.equal(contratar(j, { ...base, n: 5, liga: 'GB1', pos: ['A'] }).ok, true);
  assert.match(contratar(j, base).erro, /já tem 3/);
  const nomes = j.run('userClub().olheiros.map(o => o.nome)');
  assert.equal(new Set(nomes).size, 3, 'nomes diferentes');
  j.run('userClub().olheiros = []; userClub().balance = 0');
  assert.match(contratar(j, base).erro, /Faltam/);
});

test('a cada 6 rodadas sai o relatório: sem o potencial exato, faixa pela estrela, posições pedidas; trazer recria o jovem', () => {
  const j = novo();
  contratar(j, { n: 2, temporadas: 1, pos: ['A'], liga: 'C' });
  contratar(j, { n: 5, temporadas: 1, pos: ['geral'], liga: 'FR1' });
  jogarRodada(j, 5);
  assert.equal(j.run('userClub().relatorio'), undefined, 'ainda não');
  jogarRodada(j, 1);
  const rel = j.run('userClub().relatorio');
  assert.ok(rel.length >= 1 + 3 && rel.length <= 2 + 4, `${rel.length} jovens`);
  for (const e of rel) {
    assert.equal(e.pot, undefined, 'sem o potencial exato no estado');
    assert.ok(!JSON.stringify(e).includes('"pot"'));
    if (e.n === 2) { assert.equal(e.faixa[1] - e.faixa[0], 2); assert.equal(e.posicao, 'A'); assert.ok(e.faixa[1] <= 5) }
    if (e.n === 5) assert.equal(e.faixa[0], e.faixa[1], '5 estrelas: exato');
    assert.ok(e.idade >= 15 && e.idade <= 17);
  }
  const e = rel[0], base = j.run('userClub().base.length'), caixa = j.run('userClub().balance');
  assert.equal(j.run(`trazerDoRelatorio('${e.id}').ok`), true);
  const p = j.run(`userClub().base.find(p => p.id === '${e.id}')`);
  assert.ok(p, 'chegou à base');
  assert.equal(p.ovr, e.ovr); assert.equal(p.name, e.nome);
  const estrelas = j.run(`estrelasPot(userClub().base.find(p => p.id === '${e.id}'))`);
  assert.ok(estrelas >= e.faixa[0] && estrelas <= e.faixa[1], 'o potencial real está na faixa mostrada');
  assert.equal(j.run('userClub().base.length'), base + 1);
  assert.ok(Math.abs(j.run('userClub().balance') - (caixa - e.taxa)) < 1e-6);
  assert.ok(!j.run('userClub().relatorio').some(x => x.id === e.id));
  assert.equal(j.run(`dispensarDoRelatorio('${rel[1].id}').ok`), true);
  // base cheia
  j.run('while (userClub().base.length < BASE_MAX) userClub().base.push({ ...userClub().base[0], id: "x" + userClub().base.length })');
  assert.match(j.run(`trazerDoRelatorio('${rel[2].id}').erro`), /base está cheia/);
  // o relatório vence em 6 rodadas
  jogarRodada(j, 6);
  assert.ok(!(j.run('userClub().relatorio') || []).some(x => x.id === rel[2].id));
});

test('o contrato acaba no prazo e o olheiro sai', () => {
  const j = novo();
  contratar(j, { n: 2, temporadas: 1, pos: ['geral'], liga: 'B' });
  j.run('userClub().olheiros[0].fim = { s: S.season, r: S.round + 1 }');
  jogarRodada(j, 1);
  assert.deepEqual(j.run('userClub().olheiros'), []);
  assert.match(j.run('tec().news.map(n => n.t).join("|")'), /Acabou o contrato do olheiro/);
});

test('olheiro não muda os resultados dos jogos (sorteio próprio)', () => {
  const placares = comOlheiro => {
    const j = novo(77);
    if (comOlheiro) contratar(j, { n: 5, temporadas: 1, pos: ['geral'], liga: 'GB1' });
    jogarRodada(j, 7);
    return j.run('S.fixtures.slice(0, 7).flat().map(g => g.hg + "x" + g.ag).join(",")');
  };
  assert.equal(placares(true), placares(false));
});

test('liga online: as ações passam pelo MERCADO, conferidas', () => {
  const j = novo();
  assert.match(j.run(`acaoMercadoLiga(S, S.atual, { tipo: 'contratarOlheiro', n: 9, temporadas: 1, pos: ['geral'], liga: 'A' }).erro`), /Nível/);
  assert.equal(j.run(`acaoMercadoLiga(S, S.atual, { tipo: 'contratarOlheiro', n: 4, temporadas: 1, pos: ['M'], liga: 'IT1' }).ok`), true);
  assert.equal(j.run('userClub().olheiros.length'), 1);
  assert.match(j.run(`acaoMercadoLiga(S, S.atual, { tipo: 'trazerRelatorio', id: 'nada' }).erro`), /não encontrado/);
});
