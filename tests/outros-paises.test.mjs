// #488: Competições mostram as ligas de todos os países, simuladas à parte
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie, jogarRodada } from './jogo.mjs';

const mundo = j => j.run("abasCompeticoes().find(a => a.id === 'mundo').lista.map(c => c.id)");
const premier = "abasCompeticoes().find(a => a.id === 'mundo').lista.find(c => c.id === 'mundo-GB1').liga";

test('save no Brasil: as 10 ligas europeias aparecem, simuladas sem mexer no sorteio do jogo', () => {
  const j = carregarJogo({ boot: true, europa: true });
  j.run(`newGame('${clubeDaSerie(j, 'A', 10)}')`);
  assert.deepEqual(mundo(j).sort(), ['GB1', 'GB2', 'ES1', 'ES2', 'IT1', 'IT2', 'FR1', 'FR2', 'PO1', 'PO2'].map(x => 'mundo-' + x).sort());
  assert.equal(j.run(`tabelaDeFora(${premier}).every(t => t.J === 0)`), true, 'antes da 1ª rodada, ninguém jogou');

  for (let r = 0; r < 5; r++) jogarRodada(j);
  const rng = j.run('JSON.stringify(S.rng)');
  j.acao('go|competicoes'); j.acao('verCompeticao|mundo-GB1');
  const h = j.html();
  assert.match(h, /Premier League \d+/); assert.match(h, /Artilheiros/); assert.match(h, /Líder/);
  assert.doesNotMatch(h, /undefined|NaN|\[object/);
  assert.equal(j.run('JSON.stringify(S.rng)'), rng, 'abrir a tela não gasta o sorteio do jogo');

  const t = j.run(`JSON.stringify(tabelaDeFora(${premier}))`), T = JSON.parse(t);
  assert.ok(T.every(x => x.J > 0 && x.J <= 38) && T[0].Pts >= T[19].Pts);
  assert.equal(T.reduce((s, x) => s + x.GP, 0), T.reduce((s, x) => s + x.GC, 0));
  j.run('usarEstado(JSON.parse(JSON.stringify(S)))'); // cache novo, mesmo jogo
  assert.equal(j.run(`JSON.stringify(tabelaDeFora(${premier}))`), t, 'mesmo jogo, mesma tabela');
  assert.ok(j.run(`artilheirosDeFora(${premier})[0].gols`) > 0);

  j.run('S.seasonClosed = S.season');
  assert.equal(j.run(`tabelaDeFora(${premier}).every(t => t.J === 38)`), true, 'temporada fechada: liga encerrada');
  assert.equal(j.run(`campeaoDeFora(${premier}).id === tabelaDeFora(${premier})[0].id`), true);
});

test('save na Inglaterra: as ligas inglesas ficam de fora e as séries do Brasil entram', () => {
  const j = carregarJogo({ europa: true });
  j.run("criarJogo(DADOS_EUROPA.clubs.find(c => c.liga === 'GB2').id, DADOS_EUROPA, { pais: 'Inglaterra' })");
  const ids = mundo(j);
  assert.ok(!ids.includes('mundo-GB1') && !ids.includes('mundo-GB2'));
  assert.ok(['mundo-ES1', 'mundo-BRA', 'mundo-BRD'].every(x => ids.includes(x)));
  j.acao('go|competicoes'); j.acao('verCompeticao|mundo-BRA');
  assert.match(j.html(), /Série A \d+/);
  assert.doesNotMatch(j.html(), /undefined|NaN|\[object/);
});

test('sem a base europeia carregada, a aba fica desabilitada', () => {
  const j = carregarJogo({ boot: true });
  j.run(`newGame('${clubeDaSerie(j, 'A', 10)}')`);
  j.acao('go|competicoes');
  assert.match(j.html(), /disabled title="As ligas dos outros países ainda estão carregando\."/);
});
