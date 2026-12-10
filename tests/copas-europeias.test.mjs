// #578: a copa nacional de cada país europeu (FA Cup, Copa del Rey, Coppa Italia, Coupe de France, Taça de Portugal)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, problemasNasTelas } from './jogo.mjs';

function iniciar(pais, liga) {
  const j = carregarJogo();
  const id = j.run(`DADOS_EUROPA.clubs.find(c => c.liga === '${liga}').id`);
  j.run(`criarJogo('${id}', DADOS_EUROPA, { pais: '${pais}' })`);
  return j;
}
const avancar = j => j.run(`(() => { tec().confBaixa = 0; if (validateLineup()) userClub().lineup = autoXI(userClub()); return jogarRodada() })()`);
const resumo = j => j.run(`(() => { const c = S.copa, f = c.fases[0].jogos; return { nome: nomeCopa(), confrontos: f.length,
  folgas: f.filter(x => !temJogo(x)).length, convidados: c.convidados.length, pernas: c.pernas, neutra: c.finalNeutra } })()`);

test('FA Cup: Premier League, Championship e 20 da League One e da League Two, em jogo único', () => {
  const j = iniciar('Inglaterra', 'GB1');
  assert.deepEqual(resumo(j), { nome: 'FA Cup', confrontos: 32, folgas: 0, convidados: 20, pernas: [1, 1, 1, 1, 1, 1], neutra: true });
  assert.deepEqual(j.run('[...new Set(S.copa.convidados.map(id => clubById(id).liga))].sort()'), ['GB3', 'GB4']);
  assert.equal(j.run('S.copa.convidados.some(id => S.clubs.some(c => c.id === id))'), false, 'os de baixo não entram em S.clubs');
  assert.equal(j.run('nomeFase(S.copa.fases[0])'), 'Terceira fase');
  assert.ok(j.run('S.copa.datas.at(-1) < rodadasDaDivisao("GB1")'), 'a final antes do fim da Premier League');

  let final = null;
  while (!j.run('S.copa.campeao')) {
    const r = avancar(j);
    assert.equal(r.erro, undefined);
    if (r.copa.length === 1) final = r.copa[0];
  }
  assert.equal(final.neutro, true, 'a final é em campo neutro');
  assert.ok(final.copa.unico);
  assert.ok(j.run('S.copa.fases.every(f => f.jogos.every(x => x.v && !x.ida && (!temJogo(x) || x.volta)))'), 'jogo único: só o jogo decisivo');
  assert.ok(j.run(`tec().news.some(n => /FA Cup/.test(n.t))`));
  const guest = j.run('S.copa.convidados[0]'), pid = j.run(`clubById('${guest}').players[0].id`);
  assert.doesNotMatch(j.run('JSON.stringify(S)'), new RegExp(`"id":"${pid}"`), 'os elencos dos de baixo ficam fora do save');
  j.run("go('competicoes'); verCompeticao('copa')");
  assert.match(j.html(), /FA Cup/);
  assert.match(j.html(), /Também jogam 20 clubes da (League One|League Two)/);
  assert.deepEqual(problemasNasTelas(j), []);
});

test('Coppa Italia: os mais fortes folgam na primeira fase e a semifinal é em ida e volta', () => {
  const j = iniciar('Itália', 'IT1');
  const r = resumo(j), n = j.run('S.clubs.length + S.copa.convidados.length');
  assert.equal(r.nome, 'Coppa Italia');
  assert.equal(r.confrontos * 2 - r.folgas, n, 'quem não folga joga');
  assert.deepEqual(r.pernas, [1, 1, 1, 1, 2, 1]);
  assert.ok(j.run(`(() => { const f = S.copa.fases[0].jogos, forca = id => clubById(id).strength;
    const folgam = f.filter(x => !temJogo(x)).map(x => forca(x.h)), jogam = f.filter(temJogo).flatMap(x => [forca(x.h), forca(x.a)]);
    return !folgam.length || Math.min(...folgam) >= Math.max(...jogam) })()`), 'as folgas são dos mais fortes');
  assert.deepEqual(j.run('[datasDaFase(4).ida != null, datasDaFase(5).ida]'), [true, null]);
  while (!j.run('S.copa.campeao')) assert.equal(avancar(j).erro, undefined);
  assert.ok(j.run('S.copa.fases[4].jogos.every(x => x.ida && x.volta)'), 'semifinal com ida e volta');
  j.run("go('competicoes'); verCompeticao('copa')");
  assert.match(j.html(), /semifinal em ida e volta/);
  assert.deepEqual(problemasNasTelas(j), []);
});

test('#580: as quatro copas convidam clubes da terceira divisão sem abrir as ligas para carreira', () => {
  for (const [pais, liga, inferior, vagas] of [
    ['Espanha', 'ES1', 'ES3', 22], ['Itália', 'IT1', 'IT3', 4],
    ['França', 'FR1', 'FR3', 17], ['Portugal', 'PO1', 'PO3', 20]
  ]) {
    const j = iniciar(pais, liga);
    const convidados = j.run('S.copa.convidados.map(id => clubById(id))');
    assert.equal(convidados.length, vagas, pais);
    assert.ok(convidados.every(c => c.liga === inferior && c.players.length >= 11));
    assert.equal(j.run(`divisions().includes('${inferior}')`), false);
    if (inferior === 'IT3') assert.deepEqual(convidados.map(c => c.id).sort(), ['e1584','e1709','e516','e9539']);
  }
});

test('Copa del Rey: o jogo único é na casa do clube da divisão mais baixa', () => {
  const j = iniciar('Espanha', 'ES1');
  assert.equal(j.run('nomeCopa()'), 'Copa del Rey');
  const nivel = "id => Number(clubById(id).division?.slice(2)) || 3";
  while (!j.run('S.copa.campeao')) {
    const fase = j.run('S.copa.fases.length - 1');
    assert.ok(j.run(`(() => { const nivel = ${nivel}; return pernasDaFase(${fase}) === 2 || S.copa.fases[${fase}].jogos.filter(temJogo).every(x => nivel(x.a) >= nivel(x.h)) })()`), `fase ${fase}`);
    assert.equal(avancar(j).erro, undefined);
  }
});

test('Coupe de France e Taça de Portugal: nome real e copa completa', () => {
  for (const [pais, liga, nome] of [['França', 'FR2', 'Coupe de France'], ['Portugal', 'PO1', 'Taça de Portugal']]) {
    const j = iniciar(pais, liga);
    assert.equal(j.run('nomeCopa()'), nome);
    while (!j.run('S.copa.campeao')) assert.equal(avancar(j).erro, undefined, pais);
    assert.match(j.run('tec().news.map(n => n.t).join(" ")'), new RegExp(nome));
  }
});

test('save europeu de antes da #578: joga sem copa e a copa começa na temporada seguinte', () => {
  const j = iniciar('Inglaterra', 'GB2');
  j.run('delete S.copa');
  for (let i = 0; i < 10; i++) assert.deepEqual(avancar(j).copa, []);
  j.run(`while (S.round < S.fixtures.length) { tec().confBaixa = 0; if (validateLineup()) userClub().lineup = autoXI(userClub()); jogarRodada() }
    while (!jogarRodada().fim) {}
    fecharTemporada(); iniciarTemporada()`);
  assert.equal(j.run('S.copa.temporada'), j.run('S.season'));
  assert.equal(j.run('nomeCopa()'), 'FA Cup');
});

test('Brasil: a Copa do Brasil continua em ida e volta, sem convidados', () => {
  const j = carregarJogo();
  j.run(`criarJogo(DADOS_PADRAO.clubs.find(c => c.division === 'A').id, DADOS_PADRAO)`);
  assert.equal(j.run('nomeCopa()'), 'Copa do Brasil');
  assert.deepEqual(j.run('[S.copa.pernas, S.copa.convidados, S.copa.finalNeutra]'), [undefined, undefined, undefined]);
  assert.equal(j.run('S.copa.datas.length'), j.run('2 * Math.log2(S.copa.fases[0].jogos.length * 2)'));
});

test('FA Cup ao vivo: o jogo único contra um clube da League Two abre, termina e entra no chaveamento', () => {
  const j = carregarJogo({ boot: true });
  j.run(`criarJogo(DADOS_EUROPA.clubs.find(c => c.liga === 'GB1').id, DADOS_EUROPA, { pais: 'Inglaterra' }); save()`);
  // o adversário do usuário na terceira fase vira um convidado (clube fora de S.clubs)
  j.run(`(() => { const f = S.copa.fases[0].jogos, me = tec().clubId, meu = f.find(x => x.h === me || x.a === me);
    const g = f.find(x => x !== meu && S.copa.convidados.includes(x.a)), lado = meu.h === me ? 'a' : 'h';
    [meu[lado], g.a] = [g.a, meu[lado]] })()`);
  let vivo = false;
  for (let n = 0; n < 12 && j.run('S.copa.fases.length') === 1; n++) {
    j.run('tec().confBaixa = 0; if (validateLineup()) userClub().lineup = autoXI(userClub())');
    j.acao('playRound');
    for (let k = 0; k < 4 && j.run('!!ui.vivo'); k++) {
      if (j.run('!!ui.vivo?.g?.copa')) {
        vivo = true; j.run('ui.vivo.min = 50; render()');
        assert.match(j.html(), /FA Cup · Terceira fase/);
        assert.deepEqual(problemasNasTelas(j), []);
      }
      j.acao('avPular'); j.run('render()'); j.acao('avContinuar');
    }
  }
  assert.ok(vivo, 'o jogo da copa passou ao vivo');
  assert.ok(j.run(`(() => { const me = tec().clubId, x = S.copa.fases[0].jogos.find(x => x.h === me || x.a === me);
    return S.copa.convidados.includes(x.h === me ? x.a : x.h) && x.volta && x.v })()`));
});

test('save inglês reaberto antes da base da Europa chegar: a tela espera e depois mostra a copa e os artilheiros', () => {
  const j = carregarJogo({ boot: true });
  j.run(`criarJogo(DADOS_EUROPA.clubs.find(c => c.liga === 'GB1').id, DADOS_EUROPA, { pais: 'Inglaterra' }); save()`);
  while (!j.run('S.copa.campeao')) assert.equal(avancar(j).erro, undefined);
  assert.ok(j.run('Object.values(S.copa.gols).some(x => S.copa.convidados.includes(x.clube))'), 'convidados entre os artilheiros');
  const id = j.run('save(); S.saveId');
  j.run('voltarMenu(); definirBaseEuropa(null)');
  j.run(`abrirSave('${id}')`);
  assert.match(j.html(), /Carregando os clubes da copa/);
  j.run('definirBaseEuropa(DADOS_EUROPA); reindex(); render()'); // o que carregarEuropa faz quando a base chega
  assert.deepEqual(problemasNasTelas(j), []);
  j.run("go('competicoes'); verCompeticao('copa')");
  assert.match(j.html(), /Artilheiros/);
  assert.deepEqual(problemasNasTelas(j), []);
});
