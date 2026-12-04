// #518: no máximo 10 reservas relacionados por jogo, no clube do técnico, nos da IA e na liga online.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie, jogarRodada } from './jogo.mjs';

const novo = () => { const j = carregarJogo(); j.run(`newGame('${clubeDaSerie(j)}')`); return j };

test('nenhum jogo da rodada tem mais de 10 reservas, e há goleiro no banco quando o elenco tem um disponível', () => {
  const j = novo();
  jogarRodada(j);
  const r = j.run(`S.fixtures[S.round - 1].flatMap(g => ['h', 'a'].map(l => {
    const c = clubById(g[l]), e = g.escalacoes[l];
    const goleiroLivre = c.players.some(p => p.pos === 'G' && !e.xi.includes(p.id) && !unavailable(p));
    return { n: e.banco.length, goleiro: e.banco.some(id => P[id].pos === 'G'), goleiroLivre, livres: c.players.filter(p => !e.xi.includes(p.id) && !unavailable(p)).length };
  }))`);
  assert.ok(r.length >= 20);
  for (const x of r) {
    assert.ok(x.n <= 10, `${x.n} no banco`);
    assert.equal(x.n, Math.min(10, x.livres), 'o banco enche até 10 quando há gente');
    if (x.goleiroLivre) assert.ok(x.goleiro, 'goleiro reserva');
  }
});

test('os escolhidos pelo técnico valem; indisponível e titular saem; sem goleiro escolhido, um entra no lugar do último', () => {
  const j = novo();
  const { xi, linha, lesionado, goleiro } = j.run(`(() => {
    const uc = userClub(), xi = getXI(uc), fora = uc.players.filter(p => !xi.includes(p.id));
    const linha = fora.filter(p => p.pos !== 'G').sort((a, b) => a.ovr - b.ovr).map(p => p.id); // os piores de linha
    return { xi, linha, lesionado: linha[0], goleiro: fora.find(p => p.pos === 'G')?.id };
  })()`);
  assert.ok(goleiro && linha.length >= 11);
  const escolha = [xi[3], ...linha.slice(0, 10)]; // um titular (ignorado) e 10 de linha, sem goleiro
  j.run(`userClub().relacionados = ${JSON.stringify(escolha)}; P['${lesionado}'].inj = 2`);
  const banco = j.run('relacionados(userClub(), getXI(userClub()))');
  assert.equal(banco.length, 10);
  assert.ok(!banco.includes(xi[3]), 'titular não vai ao banco');
  assert.ok(!banco.includes(lesionado), 'lesionado não é relacionado');
  assert.ok(banco.includes(goleiro), 'o goleiro entra');
  assert.deepEqual(banco.slice(0, 8), linha.slice(1, 9), 'a ordem escolhida fica');
  j.run('delete userClub().relacionados');
  assert.equal(j.run('relacionados(userClub(), getXI(userClub())).length'), 10, 'sem escolha: automático');
});

test('no jogo ao vivo só os relacionados (e quem já saiu) aparecem para entrar', () => {
  const j = novo();
  const r = j.run(`(() => {
    const uc = userClub(), g = { h: uc.id, a: S.clubs.find(c => c !== uc).id, ev: [] };
    g.escalacoes = { h: elencoDoJogo(uc, getXI(uc)), a: elencoDoJogo(clubById(g.a), getXI(clubById(g.a))) };
    return { lista: banco(g, 10).map(b => b.p.id), rel: g.escalacoes.h.banco };
  })()`);
  assert.deepEqual([...r.lista].sort(), [...r.rel].sort());
});

test('liga online: a entrada leva os relacionados, conferidos', () => {
  const j = novo();
  const { meus, outro } = j.run(`({ meus: userClub().players.map(p => p.id), outro: S.clubs.find(c => c !== userClub()).players[0].id })`);
  j.run(`aplicarEntrada(userClub(), { formacao: userClub().formation, escalacao: { lineup: getXI(userClub()), relacionados: ${JSON.stringify([meus[20], outro, meus[20], ...meus.slice(0, 15)])} } })`);
  const rel = j.run('userClub().relacionados');
  assert.ok(rel.length <= 10 && !rel.includes('${outro}') && !rel.includes(outro));
  assert.equal(rel[0], meus[20]);
  assert.equal(new Set(rel).size, rel.length);
  j.run('aplicarEntrada(userClub(), { formacao: userClub().formation, escalacao: { lineup: getXI(userClub()) } })');
  assert.equal(j.run('userClub().relacionados'), undefined, 'sem escolha: automático');
});
