import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo } from './jogo.mjs';

const novo = () => { const j = carregarJogo(); j.run("newGame('c127')"); return j };

test('#553: o peso do mando vai de 0,5 (vazio) a 1,5 (bem cheio); a ocupação normal da divisão = a vantagem de sempre', () => {
  const j = novo(), cap = j.run("capacidade(clubById('c127'))"), normal = j.run("ocupacaoDaDivisao('A')");
  assert.ok(normal > 0.3 && normal < 0.9, `Série A: ${normal}`);
  assert.ok(j.run("ocupacaoDaDivisao('D')") < normal, 'na Série D os estádios enchem menos');
  const f = pub => j.run(`fatorCasa({ h: 'c127', pub: ${pub} })`);
  assert.equal(j.run("fatorCasa({ h: 'c127' })"), 1, 'jogo sem público: como antes');
  assert.ok(Math.abs(f(cap * normal) - 1) < 1e-9);
  assert.ok(f(cap) > 1.3 && f(cap) <= 1.5, 'lotado');
  assert.ok(f(200) > 0.5 && f(200) < 0.52);
  // casa = 1 é exatamente a fórmula de antes (× 1,12 e × 0,9); o campo neutro ignora o público
  const ch = (casa, neutro = false) => j.run(`chancesDoJogo({ att: 70, def: 70, mid: 70 }, { att: 70, def: 70, mid: 70 }, ${neutro}, ${casa})`);
  assert.ok(Math.abs(ch(1).h - 1.1 * 1.12) < 1e-9 && Math.abs(ch(1).a - 1.1 * 0.9) < 1e-9);
  assert.ok(ch(1.5).h > ch(1).h && ch(1.5).a < ch(1).a && ch(0.5).h < ch(1).h);
  assert.deepEqual(ch(1.5, true), ch(0.5, true));
});

test('#553: o mesmo jogo, com os mesmos sorteios, rende mais gols ao mandante com o estádio cheio; final em campo neutro não muda', () => {
  const j = novo();
  const medir = (pub, neutro = false) => j.run(`(() => {
    const c = S.clubs.filter(c => c.division === 'A'), cap = id => capacidade(clubById(id));
    let hg = 0, ag = 0, lh = 0;
    for (let i = 0; i < 600; i++) {
      S.rng = semente('fator-casa', i);
      const h = c[i % 20].id, a = c[(i * 7 + 3) % 20].id; if (h === a) continue;
      const g = simulate({ h, a, pub: ${pub === 'cheio' ? 'cap(h)' : '200'}${neutro ? ', neutro: true' : ''} });
      hg += g.hg; ag += g.ag; lh += g.lh;
    }
    return { hg, ag, lh };
  })()`);
  const cheio = medir('cheio'), vazio = medir('vazio');
  assert.ok(cheio.lh > vazio.lh, 'mais chances do mandante');
  assert.ok(cheio.hg > vazio.hg && cheio.ag <= vazio.ag, `gols em casa ${cheio.hg} x ${vazio.hg}, fora ${cheio.ag} x ${vazio.ag}`);
  assert.deepEqual(medir('cheio', true), medir('vazio', true), 'campo neutro: o público não pesa');
});
