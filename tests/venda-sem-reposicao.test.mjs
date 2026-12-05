// #410: vender, emprestar ou negociar não gera jogador de graça para o clube do técnico
// #520: o clube do técnico tem de 16 a 40 jogadores, sem mínimo por posição; a IA segue com o mínimo por posição e até 32
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie, jogarRodada } from './jogo.mjs';

const novo = () => {
  const j = carregarJogo();
  j.run(`usarEstado(criarJogo('${clubeDaSerie(j)}',getData()))`);
  return j;
};
// deixa o clube do técnico com um goleiro só (e o resto do elenco acima de 16)
const umGoleiro = j => j.run(`(()=>{const uc=userClub();
  uc.players=uc.players.filter(p=>p.pos!=='G'||uc.players.filter(x=>x.pos==='G').indexOf(p)<1);
  return [uc.players.filter(p=>p.pos==='G').length,uc.players.length]})()`);

test('o técnico vende, aceita oferta e empresta o último goleiro, sem jogador novo no clube', () => {
  for (const jeito of ['venderJa', 'venda', 'emprestimo', 'loanCheck']) {
    const j = novo();
    const [gs, n] = umGoleiro(j);
    assert.equal(gs, 1);
    assert.ok(n > 16);
    const r = j.run(`(()=>{const uc=userClub(),p=uc.players.find(x=>x.pos==='G'),b=S.clubs.find(c=>!ehHumano(c)&&c.players.length<ELENCO_MAX);b.balance=999;
      const ids=Object.keys(P).length,n=uc.players.length;
      if('${jeito}'==='loanCheck')return {e:loanCheck(p,uc,b),n,fim:n,ids,idsFim:ids};
      let e;
      if('${jeito}'==='venderJa')e=venderJa(p.id);
      else{tec().offers.push({id:'o1',pid:p.id,from:b.id,amount:2,until:S.round+3,emprestimo:'${jeito}'==='emprestimo'});e=aceitarOferta('o1')}
      return {e,n,fim:uc.players.length,gs:uc.players.filter(x=>x.pos==='G').length,ids,idsFim:Object.keys(P).length}})()`);
    if (jeito === 'loanCheck') { assert.equal(r.e, null); continue }
    assert.ok(r.e.ok, `${jeito}: ${JSON.stringify(r.e)}`);
    assert.equal(r.fim, r.n - 1, jeito);
    assert.equal(r.gs, 0, jeito);
    assert.equal(r.idsFim, r.ids, `${jeito}: nenhum jogador criado`);
  }
});

test('vender em sequência para nos 16, sem criar jogador nem dinheiro sem fim', () => {
  const j = novo();
  const r = j.run(`(()=>{const uc=userClub();let vendas=0;const ini=uc.players.length,ids=Object.keys(P).length;
    for(let i=0;i<200;i++){const [p]=[...uc.players].sort((a,b)=>b.value-a.value);
      const e=venderJa(p.id);if(e.erro){globalThis.ultimo=e.erro;break}vendas++}
    return {vendas,ini,fim:uc.players.length,ids,idsFim:Object.keys(P).length,erro:globalThis.ultimo}})()`);
  assert.equal(r.fim, 16);
  assert.equal(r.vendas, r.ini - 16);
  assert.equal(r.idsFim, r.ids);
  assert.match(r.erro, /mínimo 16/);
});

test('com 16 jogadores, venda, oferta, empréstimo e proposta entre técnicos são recusadas e nada muda', () => {
  const j = novo();
  const r = j.run(`(()=>{const uc=userClub();uc.players=uc.players.slice(0,16);
    const p=uc.players[0],b=S.clubs.find(c=>!ehHumano(c));b.balance=999;
    tec().offers.push({id:'o16',pid:p.id,from:b.id,amount:1,until:S.round+3});
    const antes=[uc.players.length,uc.balance];
    return {v:venderJa(p.id).erro,o:aceitarOferta('o16').erro,l:loanCheck(p,uc,b),antes,depois:[uc.players.length,uc.balance]}})()`);
  for (const e of [r.v, r.o, r.l]) assert.match(e, /mínimo 16/);
  assert.deepEqual(r.depois, r.antes);
});

test('aceitarProposta entre técnicos aceita o último goleiro e recusa abaixo de 16', () => {
  const j = carregarJogo();
  const a = clubeDaSerie(j, 'A', 2), b = clubeDaSerie(j, 'B', 4);
  j.run(`criarJogo([{id:'ana',nome:'Ana',clubId:'${a}'},{id:'bia',nome:'Bia',clubId:'${b}'}],getData())`);
  const r = j.run(`(()=>{const ca=clubById('${a}'),cb=clubById('${b}');cb.balance=999;
    ca.players=ca.players.filter(p=>p.pos!=='G'||ca.players.filter(x=>x.pos==='G').indexOf(p)<1);
    const g=ca.players.find(p=>p.pos==='G');
    S.propostas=[{id:'pp1',de:'bia',para:'ana',pid:g.id,negocio:'transferencia',valor:1,r:0}];usarTecnico('ana');
    const ok=aceitarProposta('pp1');
    ca.players=ca.players.slice(0,16);
    S.propostas=[{id:'pp2',de:'bia',para:'ana',pid:ca.players[0].id,negocio:'transferencia',valor:1,r:0}];
    const e=aceitarProposta('pp2');
    return {ok,e,gs:ca.players.filter(p=>p.pos==='G').length,fim:ca.players.length}})()`);
  assert.ok(r.ok.ok, JSON.stringify(r.ok));
  assert.match(r.e.erro, /menos de 16/);
  assert.equal(r.gs, 0);
  assert.equal(r.fim, 16);
});

test('ensureSquad: o técnico só é completado até 16 no total; a IA, por posição', () => {
  const j = novo();
  const r = j.run(`(()=>{const uc=userClub(),ia=S.clubs.find(c=>!ehHumano(c));
    uc.players=uc.players.filter(p=>p.pos!=='G').slice(0,20);ensureSquad(uc);
    const semGoleiro=[uc.players.length,uc.players.filter(p=>p.pos==='G').length];
    uc.players=uc.players.slice(0,13);ensureSquad(uc);
    const pequeno=uc.players.length;
    ia.players=ia.players.filter(p=>p.pos!=='G');ensureSquad(ia);
    return {semGoleiro,pequeno,iaG:ia.players.filter(p=>p.pos==='G').length}})()`);
  assert.deepEqual(r.semGoleiro, [20, 0], 'sem goleiro e com 20: nada é criado');
  assert.equal(r.pequeno, 16);
  assert.equal(r.iaG, MINIMO_G);
});
const MINIMO_G = 2;

test('fim de empréstimo recebido não cria jogador no clube do técnico com 16 ou mais', () => {
  const j = novo();
  const r = j.run(`(()=>{const uc=userClub(),ia=S.clubs.find(c=>!ehHumano(c));
    const g=ia.players.find(p=>p.pos==='G');movePlayer(g,uc,true);
    loans().push({pid:g.id,from:ia.id,to:uc.id,until:0,payer:'to',buy:null});
    uc.players=uc.players.filter(p=>p.pos!=='G'||p===g); // o técnico fica só com o emprestado como goleiro
    const n=uc.players.length;endLoan(loans()[0],true);
    return {n,fim:uc.players.length,gs:uc.players.filter(p=>p.pos==='G').length}})()`);
  assert.ok(r.n > 17);
  assert.equal(r.fim, r.n - 1);
  assert.equal(r.gs, 0);
});

test('clube da IA que perde jogador continua sendo completado', () => {
  const j = novo();
  const r = j.run(`(()=>{const uc=userClub(),ia=S.clubs.find(c=>!ehHumano(c));
    ia.players=ia.players.filter(p=>p.pos!=='G'||ia.players.filter(x=>x.pos==='G').indexOf(p)<2);
    const g=ia.players.find(p=>p.pos==='G');movePlayer(g,uc);
    return ia.players.filter(p=>p.pos==='G').length})()`);
  assert.equal(r, 2);
});

test('elenco do técnico vai até 40; a IA segue com 32', () => {
  const j = novo();
  const r = j.run(`(()=>{const uc=userClub(),ia=S.clubs.find(c=>!ehHumano(c));
    let i=0;while(uc.players.length<39){const n={...uc.players[0],id:'x'+i++};P[n.id]=n;uc.players.push(n)}
    const alvo=S.clubs.find(c=>!ehHumano(c)&&c!==ia).players.find(p=>!loanOf(p.id));
    const com39=podeProporCompra(alvo.id,{imediata:true});
    const n={...uc.players[0],id:'x'+i++};P[n.id]=n;uc.players.push(n);
    const com40=podeProporCompra(alvo.id,{imediata:true});
    while(ia.players.length<32){const m={...ia.players[0],id:'y'+i++};P[m.id]=m;ia.players.push(m)}
    return {com39,com40,ia:loanCheck(uc.players.find(p=>!loanOf(p.id)),uc,ia)}})()`);
  assert.equal(r.com39, null);
  assert.match(r.com40, /já tem 40 jogadores/);
  assert.match(r.ia, /já tem 32 jogadores/);
});

test('sem goleiro, o clube do técnico joga a rodada com alguém fora de posição', () => {
  const j = carregarJogo({ boot: true });
  j.run(`newGame('${clubeDaSerie(j)}')`);
  j.run(`(()=>{const uc=userClub();uc.players=uc.players.filter(p=>p.pos!=='G');uc.lineup=autoXI(uc)})()`);
  const r0 = j.run('S.round');
  jogarRodada(j);
  assert.equal(j.run('S.round'), r0 + 1);
  assert.equal(j.run(`userClub().players.filter(p=>p.pos==='G').length`), 0);
  assert.equal(j.run('getXI(userClub()).length'), 11);
});
