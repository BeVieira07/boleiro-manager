import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, jogarRodada } from './jogo.mjs';

test('#550: todo clube do Brasil tem estádio real; quem não tem dado recebe a reserva pelo tamanho do clube', () => {
  const j = carregarJogo({ europa: true });
  const brasil = j.run('DADOS_PADRAO.clubs.map(c => c.id)');
  assert.equal(brasil.length, 80);
  assert.deepEqual(j.run('DADOS_PADRAO.clubs.filter(c => !ESTADIOS[c.id]).map(c => c.name)'), []);
  const maracana = j.run("estadioDe({ id: 'c127' })");
  assert.deepEqual([maracana.nome, maracana.cidade, maracana.cap], ['Maracanã', 'Rio de Janeiro', 78838]);
  assert.match(maracana.foto, /^https:\/\/(upload\.wikimedia\.org\/wikipedia\/commons\/|media\.api-sports\.io\/football\/venues\/)/, 'foto do Commons (#563) ou da API');
  const reserva = j.run("estadioDe({ id: 'zz', name: 'Time Novo', strength: 70 })");
  assert.equal(reserva.nome, 'Estádio do Time Novo');
  assert.equal(reserva.foto, null);
  assert.ok(reserva.cap >= 3000 && reserva.cap <= 50000);
  assert.ok(j.run('DADOS_EUROPA.clubs.every(c => estadioDe(c).cap > 0)'));
  assert.ok(j.run("Object.values(ESTADIOS).every(e => !e[3] || Number.isInteger(e[3]))"), 'a foto é só o número da API (a URL sai do core)');
});

test('#550: o público não usa o sorteio da rodada, não passa da capacidade e sobe em clássico e final', () => {
  const j = carregarJogo();
  j.run("newGame('c127')");
  const rng = j.run('S.rng');
  const g = "{ h: 'c127', a: 'c124' }";
  const comum = j.run(`publicoDoJogo(${g})`);
  assert.equal(j.run(`publicoDoJogo(${g})`), comum, 'mesmo jogo, mesmo público');
  assert.equal(j.run('S.rng'), rng, 'não mexe no rnd() da rodada');
  // mesmo jogo e mesmo sorteio, mas o visitante de outra cidade e estado: sem o peso do clássico (1,4)
  const semClassico = j.run(`publicoDoJogo(${g}, clubById('c127'), { ...clubById('c124'), id: 'fora', uf: 'XX' })`);
  assert.ok(Math.abs(comum / semClassico - 1.4) < 0.01, `clássico ${comum} x ${semClassico}`);
  // estádio grande e clube pequeno (Maranhão, Castelão de 75 mil): final enche muito mais que um jogo comum, sem passar do limite
  const liga = j.run("publicoDoJogo({ h: 'c7832', a: 'c155' })"), final = j.run("publicoDoJogo({ h: 'c7832', a: 'c155', final: 'volta', uf: 'MA' })");
  assert.ok(final > liga * 1.4, `final ${final} x liga ${liga}`);
  for (const id of j.run('S.clubs.map(c => c.id)')) {
    const p = j.run(`publicoDoJogo({ h: '${id}', a: 'c127', copa: { nome: 'Final' } })`);
    assert.ok(p > 0 && p <= j.run(`estadioDe(clubById('${id}')).cap`), `${id}: ${p}`);
  }
});

test('#550: cada jogo da rodada guarda o público; o Painel, o ao vivo e os resultados mostram estádio e público', () => {
  const j = carregarJogo({ boot: true });
  j.run("newGame('c127')");
  jogarRodada(j);
  const jogos = j.run('S.fixtures[0].map(g => [g.pub, estadioDe(clubById(g.h)).cap])');
  assert.ok(jogos.length > 0 && jogos.every(([p, cap]) => p > 0 && p <= cap));
  const meu = j.run("S.fixtures[0].find(g => g.h === 'c127' || g.a === 'c127')");
  const estadio = j.run(`estadioDe(clubById('${meu.h}')).nome`);
  j.run("ui.lastRound = { round: 1, games: S.fixtures[0] }; go('rodada')");
  assert.ok(j.html().includes(`<span>${estadio}</span> · <b>${meu.pub.toLocaleString('pt-BR')}</b> torcedores`), 'resultados da rodada');
  j.run(`iniciarVivo(S.fixtures[0], S.fixtures[0].find(g => g.h === '${meu.h}'), () => {}, { replay: true, rodada: 0 })`);
  assert.match(j.html(), /class="publico-jogo cab-publico"/, 'cabeçalho do ao vivo');
  j.run('encerrarVivo()');
  j.run("go('clube')");
  const html = j.html();
  assert.match(html, /class="card estadio-card"/);
  assert.match(html, /<h2 class="t3" id="estadio-nome">Maracanã<\/h2>/);
  assert.match(html, /78\.838 lugares/);
  assert.ok(html.includes(`<img src="${j.run("estadioDe({ id: 'c127' }).foto")}"`) && /<img [^>]*onerror="this\.remove\(\)"/.test(html), 'sem a foto, o desenho aparece');
  assert.match(j.run("fotoEstadioHtml({ id: 'zz', name: 'Time Novo', color: '#123456' })"), /class="estadio-svg"[\s\S]*#123456(?![\s\S]*<img)/, 'sem foto: só o desenho nas cores do clube');
});
