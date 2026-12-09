import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie } from './jogo.mjs';

test('celular usa dados do clube e preserva leitura e resposta no save', () => {
  const j = carregarJogo({ boot:true });
  j.run(`newGame('${clubeDaSerie(j)}')`);
  assert.match(j.run('lateral()'), /data-acao="abrirCelular"/);
  const id = j.run(`(() => {
    S.round = 5;
    const jogadores = userClub().players;
    for (const p of jogadores) p.jt = 5;
    jogadores[0].jt = 0;
    return jogadores[0].id;
  })()`);
  j.acao('abrirCelular|reserva-'+id);
  j.acao('responderCelular|reserva-'+id+'|1');
  const saveId = j.run('S.saveId');
  j.acao('voltarMenu');
  j.acao('abrirSave|'+saveId);
  const dados = j.run('tec().celular');
  assert.equal(dados.lidas['reserva-'+id], true);
  assert.match(dados.conversas['reserva-'+id].resposta, /banco/);
  j.acao('responderCelular|reserva-'+id+'|0');
  assert.deepEqual(j.run('tec().celular'), dados);
});

test('#571: botão no menu, contratos numa mensagem só e remetente com foto, escudo ou ícone', () => {
  const j = carregarJogo({ boot:true });
  j.run(`newGame('${clubeDaSerie(j)}')`);
  assert.doesNotMatch(j.html(), /abrirCelular/, 'o botão saiu de cima do conteúdo');
  const ids = j.run(`(() => {
    for (const p of userClub().players) p.contrato = 3;
    const ps = userClub().players.slice(0, 3);
    for (const p of ps) p.contrato = 1;
    return ps.map(p => p.id);
  })()`);
  const msgs = j.run('mensagensCelular()'), contratos = msgs.filter(m => m.de === 'Departamento de futebol');
  assert.equal(contratos.length, 1);
  assert.deepEqual(contratos[0].contratos, ids);
  assert.match(contratos[0].assunto, /^3 contratos acabam/);
  assert.ok(msgs.every(m => m.pid || m.clube || m.ic), 'toda mensagem diz de quem é a foto');
  const n = msgs.length;
  assert.match(j.run('lateral()'), new RegExp(`aria-label="Celular, ${n} mensage`));
  j.acao('abrirCelular|contratos');
  assert.match(j.run('lateral()'), new RegExp(n === 2 ? 'aria-label="Celular, 1 mensagem nova"' : `aria-label="Celular, ${n - 1} mensagens`));
  j.run(`tec().celular.lidas = { ${JSON.stringify(Object.fromEntries(ids.map(id => ['contrato-' + id, true]))).slice(1, -1)} }`);
  assert.ok(j.run('mensagensCelular()') && j.run('tec().celular.lidas.contratos'), 'quem leu os contratos avulsos (#566) não vê a mensagem nova como nova');
  j.run('S.round = 0; ui.view = "aovivo"');
  assert.doesNotMatch(j.run('lateral()'), /abrir-celular/, 'some no jogo ao vivo');
});

test('#575: o celular treme e vibra só quando chega mensagem nova, com as animações ligadas', () => {
  const j = carregarJogo({ boot:true });
  j.run(`newGame('${clubeDaSerie(j)}')`);
  const vibrou = [], nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  globalThis.matchMedia = () => ({ matches: false });
  Object.defineProperty(globalThis, 'navigator', { value: { vibrate: ms => vibrou.push(ms) }, configurable: true, writable: true });
  try {
    j.run('tec().conf = 60');
    assert.doesNotMatch(j.run('lateral()'), /celular-novo/, 'abrir o jogo com mensagens antigas não avisa');
    j.run('tec().conf = 40'); // a diretoria passa a cobrar: mensagem nova
    assert.match(j.run('lateral()'), /celular-abrir celular-novo/);
    assert.deepEqual(vibrou, [200]);
    assert.doesNotMatch(j.run('lateral()'), /celular-novo/, 'trocar de tela não avisa de novo');
    j.run("mudarPref('animacoes', false, { target: { type: 'checkbox', checked: false } })");
    j.run('tec().conf = 90');
    assert.doesNotMatch(j.run('lateral()'), /celular-novo/, 'animações desligadas: sem tremer');
    assert.equal(vibrou.length, 1, 'nem vibrar');
  } finally {
    delete globalThis.matchMedia;
    if (nav) Object.defineProperty(globalThis, 'navigator', nav); else delete globalThis.navigator;
  }
});
