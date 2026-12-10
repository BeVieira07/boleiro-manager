import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie } from './jogo.mjs';

const modal = j => j.run("document.getElementById('mbox').innerHTML");

test('#572: promessa vale pelos dois jogos e o jogador manda nova mensagem pelo resultado', () => {
  for (const cumprida of [true, false]) {
    const j = carregarJogo({ boot:true });
    j.run("newGame('c127'); S.round = 3; for (const p of userClub().players) p.jt = 3");
    const id = j.run("userClub().players[0].jt = 0; userClub().players[0].forma = 0; userClub().players[0].id");
    j.acao('responderCelular|reserva-' + id + '|0');
    j.run(`{
      const p = P['${id}'], t = tec(), clube = userClub().id;
      acompanharPromessas(t, {h:clube, escalacoes:{h:{xi:[p.id]}}});
      S.round++;
      acompanharPromessas(t, {h:clube, escalacoes:{h:{xi:${cumprida} ? [p.id] : []}}});
      S.round++;
    }`);
    assert.equal(j.run(`P['${id}'].forma`), cumprida ? 0.65 : -0.65);
    const recado = j.run('mensagensCelular()').find(m => m.id === 'promessa-' + id);
    assert.match(recado.assunto, cumprida ? /Obrigado/ : /Ainda quero/);
    assert.equal(recado.rodada, 5);
  }
});

test('#572: ações na conversa usam a proposta e a confirmação de renovação do jogo', async () => {
  const j = carregarJogo({ boot:true });
  j.run("newGame('c127'); userClub().players.forEach(p => p.contrato = 3); userClub().players[0].contrato = 1");
  const id = j.run("userClub().players[0].id");
  j.acao('abrirCelular|contratos');
  assert.match(modal(j), new RegExp('renovarContratoCelular\\|' + id));
  j.acao('renovarContratoCelular|' + id);
  assert.ok(j.alertas.some(m => /pede \d+% de aumento/.test(m)));
  j.run(`tec().offers = ['teste1','teste2'].map(id => ({id,pid:userClub().players.at(-1).id,from:'c121',amount:15,until:3}))`);
  j.acao('abrirCelular|oferta-teste1');
  assert.match(modal(j), /Aceitar proposta/);
  await j.acao('propostaCelular|oferta-teste1|recusar');
  assert.equal(j.run("tec().offers.some(o => o.id === 'teste1')"), false);
  const negociado = j.run('tec().offers[0].pid');
  await j.acao('propostaCelular|oferta-teste2|aceitar');
  assert.equal(j.run(`P['${negociado}'].clubId`), 'c121');
});

test('#573: médico, base, torcida, diretoria e imprensa refletem os fatos da rodada', () => {
  const j = carregarJogo({ boot:true });
  j.run(`{
    newGame('c127');
    S.estaduais = null;
    const c = userClub(), p = c.players[0], rival = S.clubs.find(x => x.name === 'Fluminense');
    const partida = {h:c.id, a:rival.id, hg:2, ag:1, pub:capacidade(c), ev:[{t:'lesao', pid:p.id, name:p.name, side:'h', m:10, rodadas:3}]};
    S.fixtures[0] = [partida];
    S.fixtures[1] = [{h:rival.id, a:c.id}];
    aplicarDisponibilidade([partida]);
    S.round = 1;
    const jovem = c.base[0]; jovem.age = 18; jovem.faixa = [3,4];
    avisarJovemDaBase(tec());
    tec().confFat = [{t:'Vitória',v:1.5}];
  }`);
  const mensagens = j.run('mensagensCelular()');
  assert.match(mensagens.find(m => m.de === 'Médico').texto, /3 rodadas/);
  assert.match(mensagens.find(m => m.de === 'Torcida').assunto, /Vitória no clássico/);
  assert.match(mensagens.find(m => m.de === 'Base').assunto, /chance/);
  assert.match(mensagens.find(m => m.de === 'Diretoria').texto, /Confiança.*Vitória/);
  assert.deepEqual(mensagens.map(m => m.rodada), mensagens.map(m => m.rodada).sort((a,b) => b-a));
  const imprensa = mensagens.find(m => m.de === 'Imprensa');
  assert.equal(imprensa.rodada, 2);
  assert.equal(imprensa.respostas.length, 3);
  const antes = j.run('tec().conf');
  j.acao('responderCelular|' + imprensa.id + '|2');
  assert.equal(j.run('tec().conf'), antes + 1);
  j.acao('responderCelular|' + imprensa.id + '|2');
  assert.equal(j.run('tec().conf'), antes + 1);
  j.acao('abrirCelular');
  assert.match(modal(j), /Rodada 2/);
});

test('#573: o relatório chega ao celular e permite trazer ou dispensar o jovem', async () => {
  const j = carregarJogo({ boot:true });
  j.run(`newGame('c127'); userClub().balance = 100;
    contratarOlheiro({n:4,temporadas:1,pos:['geral'],liga:'A'});
    userClub().olheiros[0].faltam = 1; S.round = 6; rodadaOlheiros()`);
  const [primeiro, segundo] = j.run("mensagensCelular().filter(m => m.destino === 'olheiro')");
  assert.equal(primeiro.rodada, 6);
  j.acao('abrirCelular|' + primeiro.id);
  assert.match(modal(j), /Trazer para a base/);
  await j.acao('relatorioCelular|' + primeiro.id + '|trazer');
  assert.ok(j.run(`userClub().base.some(p => p.id === '${primeiro.jovem}')`));
  await j.acao('relatorioCelular|' + segundo.id + '|dispensar');
  assert.equal(j.run('mensagensCelular()').some(m => m.id === segundo.id), false);
});

test('#573: a torcida reage ao público do estadual e o aviso aparece uma vez', () => {
  const j = carregarJogo({ boot:true, estaduais:true });
  j.run(`{
    newGame('c127');
    const c = userClub(), rival = S.clubs.find(x => x.name === 'Fluminense');
    const torneio = torneioDe(c.id);
    torneio.rodadas[0] = [{h:c.id,a:rival.id}];
  }`);
  assert.equal(j.run("mensagensCelular().find(m => m.de === 'Imprensa')?.rodada"), 1);
  j.run('lateral()');
  j.run(`{
    const c = userClub(), rival = S.clubs.find(x => x.name === 'Fluminense'), torneio = torneioDe(c.id);
    Object.assign(torneio.rodadas[0][0], {hg:0,ag:2,pub:capacidade(c)});
    torneio.rodadas[1] = [{h:c.id,a:rival.id,hg:1,ag:1,pub:100}];
    S.estaduais.dia = 1;
  }`);
  assert.equal(j.run("mensagensCelular().find(m => m.de === 'Torcida')?.assunto"), 'Estádio lotado');
  j.run('lateral(); lateral()');
  assert.equal(j.alertas.filter(m => m === 'Nova mensagem de Torcida').length, 1);
  j.run('S.estaduais.dia = 2');
  assert.equal(j.run("mensagensCelular().find(m => m.de === 'Torcida')?.assunto"), 'Arquibancadas vazias');
});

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
