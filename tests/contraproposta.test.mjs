import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie } from './jogo.mjs';

function preparar(j, perfil = 'reserva') {
  j.run(`criarJogo('${clubeDaSerie(j)}', getData())`);
  return j.run(`(() => {
    const uc = userClub();
    uc.players = uc.players.slice(0, 28);
    uc.balance = 100;
    for (const clube of S.clubs.filter(c => c !== uc && divOf(c) === divOf(uc))) {
      const xi = autoXI(clube), sobras = sobrasDoElenco(clube);
      const melhores = [...clube.players].sort((a, b) => b.ovr - a.ovr).slice(0, 3);
      const jogador = clube.players.find(p => {
        const temReposicao = clube.players.filter(x => x.pos === p.pos).length > (p.pos === 'G' ? 2 : 3);
        if ('${perfil}' === 'crucial') return temReposicao && melhores.includes(p);
        if ('${perfil}' === 'semReposicao') return !temReposicao && !melhores.includes(p);
        if (!temReposicao || melhores.includes(p)) return false;
        if ('${perfil}' === 'titular') return xi.includes(p.id);
        return !xi.includes(p.id) && (sobras.includes(p) === ('${perfil}' === 'sobra'));
      });
      if (!jogador) continue;
      clube.balance = 100;
      Object.assign(jogador, { age: 25, forma: 0, pot: 70, value: 10, listed: false });
      return { pid: jogador.id, cid: clube.id };
    }
    throw new Error('Nenhum jogador com o perfil solicitado.');
  })()`);
}

const negociar = (j, pid, proposta = 7) => j.run(`proporCompra('${pid}', ${proposta})`);
const pDe = pid => `P['${pid}']`;
const cDe = cid => `clubeDe('${cid}')`;
const valor = (j, pid) => {
  j.run(`delete ${pDe(pid)}.bidRound`);
  return negociar(j, pid).contra;
};

test('contraproposta fecha pelo valor calculado e só pode ser usada uma vez', () => {
  const j = carregarJogo({ boot: true });
  const { pid, cid } = preparar(j);
  const r = negociar(j, pid);
  assert.equal(r.ok, false);
  assert.equal(r.contra.valor, 10);
  assert.equal(j.run(`${pDe(pid)}.clubId`), cid);
  assert.match(negociar(j, pid).erro, /de novo nesta rodada/);
  assert.doesNotMatch(j.run('JSON.stringify(S)'), /contraproposta|responder/i);
  assert.equal(r.contra.responder(r.contra.valor).ok, true);
  assert.equal(j.run(`${pDe(pid)}.clubId`), j.run('userClub().id'));
  assert.equal(j.run('userClub().balance'), 90);
  assert.equal(j.run(`${cDe(cid)}.balance`), 110);
  assert.equal(j.run('userClub().fin[0].amount'), -10);
  assert.match(r.contra.responder(r.contra.valor).erro, /não está mais disponível/);
});

test('proposta muito baixa e jogador crucial recebem recusa sem contraproposta', () => {
  const j = carregarJogo({ boot: true });
  const { pid } = preparar(j);
  const muitoBaixa = negociar(j, pid, 5.999);
  assert.match(muitoBaixa.msg, /proposta muito baixa/);
  assert.equal(muitoBaixa.contra, undefined);
  j.run(`delete ${pDe(pid)}.bidRound`);
  assert.equal(negociar(j, pid, 6).contra.valor, 10, '60% do pedido já admite contraproposta');
  for (const perfil of ['crucial', 'semReposicao']) {
    const { pid: crucial } = preparar(j, perfil);
    const r = negociar(j, crucial, 7.8);
    assert.equal(r.ok, false);
    assert.equal(r.contra, undefined);
    assert.match(r.msg, /peça importante/);
  }
});

test('forma, idade, potencial e caixa pesam no preço de modo determinístico', () => {
  const j = carregarJogo({ boot: true });
  const { pid, cid } = preparar(j);
  const p = pDe(pid), c = cDe(cid);
  for (const [forma, esperado] of [[1, 11.5], [1.5, 11.75], [2, 12], [4, 12]]) {
    j.run(`${p}.forma = ${forma}`);
    const primeira = valor(j, pid);
    assert.equal(primeira.valor, esperado);
    assert.match(primeira.motivo, /grande fase/);
    assert.equal(valor(j, pid).valor, primeira.valor);
  }
  j.run(`${c}.balance = wageBill(${c}) / 2`);
  assert.equal(valor(j, pid).valor, 10.8);
  j.run(`${c}.balance = -1`);
  assert.equal(valor(j, pid).valor, 10.2);
  j.run(`${p}.forma = 0`);
  const noPiso = valor(j, pid);
  assert.equal(noPiso.valor, 9);
  assert.match(noPiso.motivo, /precisa de caixa/);

  j.run(`${c}.balance = 100; ${p}.forma = -1`);
  assert.equal(valor(j, pid).valor, 9);
  assert.match(valor(j, pid).motivo, /má fase/);
  j.run(`${p}.forma = 0; ${p}.age = 32`);
  assert.equal(valor(j, pid).valor, 9);
  j.run(`${p}.age = 21; ${p}.pot = 80`);
  assert.equal(valor(j, pid).valor, 11);
});

test('titularidade, banco, classificação e janela afetam a contraproposta', () => {
  const j = carregarJogo({ boot: true });
  const sobra = preparar(j, 'sobra');
  assert.equal(valor(j, sobra.pid).valor, 9);
  assert.match(valor(j, sobra.pid).motivo, /poucas chances/);

  const { pid, cid } = preparar(j, 'titular');
  const p = pDe(pid), c = cDe(cid);
  assert.equal(valor(j, pid).valor, 11);
  j.run(`globalThis.partidaContraproposta = S.fixtures[0].find(g => g.h === '${cid}' || g.a === '${cid}')`);
  const placar = (pro, contra) => j.run(`{
    const g = globalThis.partidaContraproposta;
    [g.hg, g.ag] = g.h === '${cid}' ? [${pro}, ${contra}] : [${contra}, ${pro}];
  }`);
  j.run('S.round = 1');
  placar(5, 0);
  assert.equal(valor(j, pid).valor, 12.1);
  j.run('S.round = Math.floor(S.fixtures.length / 2)');
  assert.equal(valor(j, pid).valor, 12.705);
  j.run(`${p}.forma = 2; ${p}.age = 21; ${p}.pot = 80`);
  assert.equal(valor(j, pid).valor, 15);

  j.run(`S.round = 1; ${p}.forma = 1; ${p}.age = 25`);
  placar(0, 5);
  assert.equal(valor(j, pid).valor, 13.283);
  j.run(`${c}.balance = 0`);
  assert.equal(valor(j, pid).valor, 10.816);
});

test('contraproposta expira ao recusar, mudar de rodada, trocar de clube ou alterar o valor', () => {
  const j = carregarJogo({ boot: true });
  const casos = [
    [(j, p, c, contra) => contra.responder(), /não está mais disponível/],
    [j => j.run('S.round++'), /não está mais disponível/],
    [(j, p) => j.run(`${p}.clubId = userClub().id`), /não está mais disponível/],
    [(j, p) => j.run(`${p}.ovr = 95`), /não está mais disponível/],
    [(j, p) => j.run(`${p}.forma = 2`), /valor.*não é mais válido/],
    [j => j.run('userClub().balance = 9'), /Caixa insuficiente/],
    [j => j.run('while(userClub().players.length < 40) userClub().players.push(userClub().players[0])'), /40 jogadores/],
  ];
  for (const [alterar, erro] of casos) {
    const { pid, cid } = preparar(j);
    const contra = negociar(j, pid).contra;
    alterar(j, pDe(pid), cDe(cid), contra);
    assert.match(contra.responder(contra.valor).erro, erro);
    assert.equal(j.run(`userClub().players.some(p => p.id === '${pid}')`), false);
  }
  const { pid } = preparar(j);
  const contra = negociar(j, pid).contra;
  assert.match(contra.responder(contra.valor - 0.1).erro, /valor.*não é mais válido/);
});

test('aba de contrapropostas mantém os termos após salvar e aceita uma única vez', () => {
  const j = carregarJogo({ boot:true });
  const { pid } = preparar(j);
  j.run(`proporCompra('${pid}',7,{guardar:true}); save()`);
  const idSave = j.run('S.saveId');
  j.acao('voltarMenu');
  j.acao('abrirSave|'+idSave);
  j.acao('go|mercado');
  j.acao('filtrarMercado|aba|contras');
  assert.match(j.html(), /Sua oferta/);
  assert.match(j.html(), /Pedido do clube/);
  const [oferta] = j.run('contrasDeCompra()');
  assert.equal(oferta.lance,7);
  assert.equal(oferta.valor,10);
  j.acao('decidirContra|aceitar|'+oferta.id);
  assert.equal(j.run('userClub().balance'),90);
  assert.equal(j.run('contrasDeCompra().length'),0);
  assert.ok(j.run(`responderContraCompra('${oferta.id}',true).erro`));
});

test('contraproposta pendente pode ser recusada e expira após o prazo', () => {
  const j = carregarJogo();
  const { pid } = preparar(j);
  j.run(`proporCompra('${pid}',7,{guardar:true})`);
  const [oferta] = j.run('contrasDeCompra()');
  j.run('S.round++');
  assert.equal(j.run('contrasDeCompra().length'),1);
  assert.ok(j.run(`responderContraCompra('${oferta.id}',false).ok`));
  j.run(`proporCompra('${pid}',7,{guardar:true}); S.round+=3`);
  assert.equal(j.run('contrasDeCompra().length'),0);
});

test('#377: a contraproposta nunca fica abaixo do lance recusado', () => {
  const j = carregarJogo();
  j.run(`criarJogo('${clubeDaSerie(j)}', getData())`);
  const r = j.run(`(()=>{userClub().balance=500;let testados=0;const ruins=[];
    for(const c of S.clubs.filter(c=>!ehHumano(c)))for(const p of c.players){
      const top=[...c.players].sort((a,b)=>b.ovr-a.ovr).slice(0,3).includes(p),rep=c.players.filter(x=>x.pos===p.pos).length>(p.pos==='G'?2:3);
      if(top||!rep||p.value<2||testados>=40)continue;
      const lance=Math.round(precoPedido(p.id)*1.2*10)/10,x=proporCompra(p.id,lance);testados++;
      if(x.contra&&x.contra.valor<=lance)ruins.push(p.name+': lance '+lance+', contraproposta '+x.contra.valor);
    }return {testados,ruins}})()`);
  assert.equal(r.testados, 40);
  assert.deepEqual(r.ruins, []);
});
