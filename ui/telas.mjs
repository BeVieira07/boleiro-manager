import { clubeCont } from '../core/continental.mjs';
import { FOLHA_LIMITE, folhaSobreReceita, receitaEsperada } from '../core/diretoria.mjs';
import { vCarreira } from './clube/diretoria.mjs';
import { prefs, vConfig } from './inicio/configuracoes.mjs';
import { wageBill } from '../core/emprestimos.mjs';
import { escalarMelhores } from '../core/escalacao.mjs';
import { DIVS, S, clubById, divOf, divisions, hasTwoDivs, jogaNoBrasil, reindex, rodadasDaDivisao, table, tec, tvQuota, userClub, zonasDaDivisao } from '../core/estado.mjs';
import { definirBaseEuropa, europaCarregada } from '../core/europa.mjs';
import { fasePlayoff, jogosDaRodada, penaltiPlayoff } from '../core/playoffs.mjs';
import { clamp, esc, money } from '../core/utils.mjs';
import { formaRecente, vClube } from './clube/clube.mjs';
import { proximoCompromisso, telaDeCompeticao, vCompeticoes, verCompeticao } from './temporada/competicoes.mjs';
import { jogosContinentais } from './temporada/continental.mjs';
import { jogosCopa } from './temporada/copa.mjs';
import { jogosEstadual, proximoEstadual, rotuloRodada } from './temporada/estadual.mjs';
import { barra, chip, stat, tag } from './componentes.mjs';
import { encerrarVivo, vAoVivo, vivoAtivo } from './partida/aovivo.mjs';
import { vBase } from './clube/base.mjs';
import { vElenco } from './clube/elenco.mjs';
import { vEscalacao } from './clube/escalacao.mjs';
import { save, ui } from './estado.mjs';
import { aplicarTema } from './tema.mjs';
import { vInicio } from './inicio/escolha.mjs';
import { icone } from './icones.mjs';
import { TITULOS, barraAcoes, lateral } from './layout.mjs';
import { vLigas, vLobby } from './liga/liga.mjs';
import { bloqueadoNaLiga, vLigaJogo } from './liga/ligajogo.mjs';
import { vMercado } from './clube/mercado.mjs';
import { botaoRodada } from './temporada/motor.mjs';
import { crest, detalhePenaltis, newSeason, seasonEnd } from './partida/partida.mjs';
import { vMenu } from './inicio/saves.mjs';
import { mostrarConvites } from './clube/convites.mjs';
import { vLanding } from './inicio/landing.mjs';
import { vTecnico } from './clube/tecnico.mjs';
import { gravarRota } from './rotas.mjs';
import { linhaPublico } from './clube/estadio.mjs';

/* ================= telas ================= */
// #65: ao trocar de tela, o foco vai para o conteúdo (teclado e leitor de tela começam pelo título)
export function go(v){ui.view=v;ui.maisAberto=false;telaDesenhada=null;render();window.scrollTo(0,0);const a=document.getElementById('app');if(a&&a.focus)a.focus({preventScroll:true})}
export const curDiv=()=>ui.vDiv&&divisions().includes(ui.vDiv)?ui.vDiv:divOf(userClub());
export const inDiv=(g,d)=>divOf(clubById(g.h))===d;
export function divTabs(){
  if(!hasTwoDivs())return '';
  return `<div class="chips abas" role="group" aria-label="Série">${divisions().map(d=>chip(DIVS[d],`verDivisao|${d}`,curDiv()===d)).join('')}</div>`;
}
// #169: a rolagem da página e das áreas roláveis (tabelas, listas) sobrevive ao redesenho da MESMA tela; mudar de tela começa do topo
const ROLAVEIS='.tabela-rolavel,.tw,.nav-resto';
let telaDesenhada=null;
// #355: a base europeia entra no mercado ao abrir um jogo. A escolha de país também pode carregá-la (#448).
// Os testes desligam (tests/jogo.mjs) e põem a base direto, para nada chegar no meio de um teste.
export const EUROPA={baixar:true};
export let dadosEuropa;
let carregamentoDadosEuropa;
export function carregarDadosEuropa() {
  carregamentoDadosEuropa ??= import('../core/dados-europa.mjs').then(({ DADOS_EUROPA }) => {
    dadosEuropa = DADOS_EUROPA;
    return dadosEuropa;
  }).catch(erro => { carregamentoDadosEuropa = null; throw erro; });
  return carregamentoDadosEuropa;
}

let baixandoEuropa=null;
function carregarEuropa(){
  if(!EUROPA.baixar||europaCarregada()||baixandoEuropa)return;
  baixandoEuropa=carregarDadosEuropa().then(dados=>{definirBaseEuropa(dados);if(S){reindex();render()}})
    .catch(e=>{console.error('Clubes europeus não carregaram; o mercado segue sem eles.',e);baixandoEuropa=null});
}
export function render(){
  if(S)carregarEuropa();
  // #578: os convidados da copa europeia (fora de S.clubs) vêm da base da Europa; até ela chegar a tela espera, e carregarEuropa redesenha
  if(S?.copa?.convidados?.length&&!europaCarregada()){document.getElementById('app').innerHTML='<p class="muted" role="status">Carregando os clubes da copa…</p>';return}
  if(!S&&!['inicio','landing','ligas','lobby','config'].includes(ui.view))ui.view='menu';
  if(S&&telaDeCompeticao(ui.view))ui.view='competicoes'; // #409: Classificação, Artilharia e as telas de cada copa viraram a página Competições
  if(S&&!TITULOS[ui.view])ui.view='clube';
  if(S&&tec()&&tec().demitido&&!['carreira','tecnico','config'].includes(ui.view)&&!(ui.view==='aovivo'&&vivoAtivo()))ui.view='carreira'; // #37: sem clube, primeiro escolher o novo; #370: depois de ver o jogo da rodada em que foi demitido
  const mesma=telaDesenhada===ui.view;
  const areas=mesma?[...document.querySelectorAll(ROLAVEIS)]:[];
  const rol=areas.map(e=>[e.scrollLeft||0,e.scrollTop||0]),pag=mesma?[window.scrollX||0,window.scrollY||0]:null;
  // #65: redesenhar a tela não pode jogar o foco do teclado para o começo da página: volta ao mesmo botão/campo
  const at=document.activeElement,chave=at&&at.dataset&&(at.id?['id',at.id]:at.dataset.acao?['data-acao',at.dataset.acao]:at.dataset.digitar?['data-digitar',at.dataset.digitar]:null);
  const areaFocada=areas.indexOf(at);
  const selecao=typeof at?.selectionStart==='number'?[at.selectionStart,at.selectionEnd]:null;
  document.body.classList.toggle('em-jogo',!!S);
  aplicarTema(S?userClub():null); // #541: as cores do clube do técnico da vez
  document.documentElement?.classList?.toggle('sem-animacao',prefs().animacoes===false); // #551
  document.getElementById('lateral').innerHTML=lateral();
  const V={menu:vMenu,landing:vLanding,inicio:vInicio,clube:vClube,elenco:vElenco,escalacao:vEscalacao,base:vBase,competicoes:vCompeticoes,jogos:vJogos,mercado:vMercado,financas:vFin,tecnico:vTecnico,rodada:vRodada,aovivo:vAoVivo,ligas:vLigas,lobby:vLobby,liga:vLigaJogo,config:vConfig,carreira:vCarreira};
  const topo=S?barraAcoes(TITULOS[ui.view]):['menu','inicio','landing'].includes(ui.view)?'':`<div class="topo-simples"><button class="btn fantasma" data-acao="go|menu">${icone('voltar')}Tela inicial</button></div>`;
  document.getElementById('app').innerHTML=topo+V[ui.view]();
  if(pag){
    const els=[...document.querySelectorAll(ROLAVEIS)];
    if(els.length===rol.length){
      els.forEach((e,i)=>{e.scrollLeft=rol[i][0];e.scrollTop=rol[i][1]});
      if(areaFocada>=0)els[areaFocada].focus({preventScroll:true});
    }
    window.scrollTo(pag[0],pag[1]);
  }
  telaDesenhada=ui.view;
  gravarRota(); // #476
  mostrarConvites(); // #484
  if(chave&&at.isConnected===false){
    const n=document.querySelector(`[${chave[0]}="${(globalThis.CSS&&CSS.escape?CSS.escape(chave[1]):chave[1])}"]`);
    if(n?.focus){n.focus({preventScroll:true});if(selecao&&typeof n.selectionStart==='number')n.setSelectionRange(...selecao)}
    else if(mesma&&ui.view==='base'&&at.closest?.('.base-lista'))document.getElementById('titulo-base').focus();
    else if(mesma&&ui.view==='mercado'&&at.closest?.('.mer-proposta'))document.querySelector('[data-acao="filtrarMercado|aba|propostas"]')?.focus({preventScroll:true});
  }
}
export function autoLineup(){escalarMelhores();save();render()}

/* ---------- jogos e resultados (#63): cartões, o seu jogo em destaque ---------- */
export function jogoCard(g,me){
  const H=clubById(g.h),A=clubById(g.a),meu=me&&(g.h===me||g.a===me),feito=g.hg!=null;
  const v=(gp,gc)=>feito?(gp>gc?'venceu':gp<gc?'perdeu':''):'';
  const pen=g.playoff&&feito?detalhePenaltis(penaltiPlayoff(g),H,A):'';
  const agregado=feito&&g.agregado&&!g.neutro?`Agregado: ${g.agregado.h+g.hg} x ${g.agregado.a+g.ag}`:'';
  const detalhe=[agregado,pen].filter(Boolean).join(' · ');
  return `<li class="jogo${meu?' meu':''}"><span class="jogo-time casa ${v(g.hg,g.ag)}"><span>${esc(H.name)}</span> ${crest(H)}</span>
    <span class="jogo-placar">${feito?`${g.hg}<span aria-hidden="true"> x </span><span class="sr"> a </span>${g.ag}`:'<span class="muted">x</span>'}</span>
    <span class="jogo-time fora ${v(g.ag,g.hg)}">${crest(A)} <span>${esc(A.name)}</span></span>${detalhe?`<span class="jogo-detalhe">${detalhe}</span>`:''}</li>`;
}
export const listaJogos=(gs,me)=>gs.length?`<ul class="jogos">${[...gs].sort((a,b)=>(b.h===me||b.a===me)-(a.h===me||a.a===me)).map(g=>jogoCard(g,me)).join('')}</ul>`:'<p class="muted">Nenhum jogo nesta série.</p>';
function cartaoProximoJogo() {
  const p = proximoCompromisso();
  if (!p) return '<section class="card figma-jogo-seguinte"><h2 class="t3">Próximo jogo do clube</h2><p class="muted">Nenhum jogo agendado.</p></section>';
  const H = clubeCont(p.h), A = clubeCont(p.a);
  return `<section class="card figma-jogo-seguinte"><div class="card-topo">
    <h2 class="t3">Próximo jogo do clube</h2><span class="pill">${p.fase ? esc(p.fase) : 'Rodada ' + p.n} · ${esc(p.nome)}${p.perna ? ' · ' + esc(p.perna) : ''}</span></div>
    <div class="figma-confronto"><span class="club">${crest(H, 'm')} ${esc(H.name)}</span>
    <span class="figma-versus" aria-hidden="true">×</span><span class="sr">contra</span>
    <span class="club">${crest(A, 'm')} ${esc(A.name)}</span></div></section>`;
}

export function vJogos(){
  const n = S.fixtures.length, d = curDiv(), atual = Math.max(0, Math.min(S.round, n - 1));
  const r = clamp(ui.jogosRound ?? atual, 0, Math.max(0, n - 1));
  if (!n) return `<div class="figma-jogos">${r === 0 ? proximoEstadual() : ''}${cartaoProximoJogo()}</div>`;
  return `<div class="figma-jogos"><div class="figma-rodada-controles"><nav class="navega-rodada" aria-label="Rodadas">
    <button class="btn sec icone-so" data-acao="verRodadaJogos|${Math.max(0,r-1)}" aria-label="Rodada anterior"${r===0?' disabled':''}>${icone('voltar')}</button>
    <b>${fasePlayoff(r)||`Rodada ${r+1} <span class="muted">de ${n}</span>`}</b>${r<S.round?tag('encerrada','ok'):r===S.round?tag('próxima','aviso'):''}
    <button class="btn sec icone-so" data-acao="verRodadaJogos|${Math.min(n-1,r+1)}" aria-label="Próxima rodada"${r>=n-1?' disabled':''}>${icone('seguir')}</button>
    ${r!==atual?`<button class="btn fantasma sm" data-acao="verRodadaJogos|${atual}">Ir para a rodada atual</button>`:''}</nav>${divTabs()}</div>
  ${r===0?proximoEstadual():''}${listaJogos(jogosDaRodada(r).filter(g=>inDiv(g,d)),tec().clubId)}${jogosCopa(r)}${jogosContinentais(r)}${cartaoProximoJogo()}</div>`;
}
export function vRodada(){
  if(!ui.lastRound)return vClube();
  const me=tec().clubId,d=curDiv(),pre=ui.lastRound.pre!=null; // pre: data do estadual na pré-temporada (#132)
  const fase=fasePlayoff(ui.lastRound.round-1);
  const meu=ui.lastRound.games?.find(g=>g.h===me||g.a===me);
  return `${linhaPublico(meu)}${pre?`<p class="muted">Data ${ui.lastRound.pre+1} da pré-temporada encerrada.</p>${jogosEstadual(ui.lastRound.pre)}`:`<p class="muted">${fase?`Resultados · ${fase}`:`Rodada ${ui.lastRound.round} encerrada.`}</p>${fase?'':divTabs()}${listaJogos(fase?ui.lastRound.games:ui.lastRound.games.filter(g=>inDiv(g,d)),me)}${jogosCopa(ui.lastRound.round-1)}${jogosContinentais(ui.lastRound.round-1)}`}
  <div class="row" style="margin-top:var(--e4)">${S.round<S.fixtures.length?botaoRodada('btn big',`${icone('play',{tam:16})}Jogar ${rotuloRodada()}`):''}<button class="btn sec" data-acao="go|tabela">Ver classificação</button><button class="btn sec" data-acao="go|clube">Painel do clube</button></div>`;
}

/* ---------- classificação e artilharia ---------- */
// zonas da classificação de uma série: G (Libertadores ou acesso) e Z (rebaixamento)
export function zonas(d){
  const {acima,abaixo,acessoDireto,rebaixamento:bottom,playoffAte,repescagem=0}=zonasDaDivisao(d), brasil=jogaNoBrasil();
  const top=!acima&&brasil?6:acessoDireto;
  const nomeTop=top?acima?`Acesso à ${DIVS[acima]} (G${top})`:'Libertadores (G6)':'';
  return {top,bottom,playoffAte,repescagem,nomeRepescagem:repescagem?`Repescagem contra a ${DIVS[abaixo]} (${repescagem}º)`:'',nomeTop,nomeBottom:bottom?`Rebaixamento${abaixo?' para a '+DIVS[abaixo]:''} (Z${bottom})`:''};
}
export function legendaLiga(d) {
  const { top, bottom, nomeTop, nomeBottom, playoffAte, nomeRepescagem } = zonas(d);
  return `<div class="legenda">${nomeTop?`<span><i class="zona-cor lib" aria-hidden="true"></i>${esc(nomeTop)}</span>`:''}
    ${playoffAte?`<span>Mata-mata de acesso (${playoffAte > top + 1 ? `${top + 1}º ao ` : ''}${playoffAte}º)</span>`:''}
    ${nomeRepescagem?`<span>${esc(nomeRepescagem)}</span>`:''}
    ${bottom ? `<span><i class="zona-cor z4" aria-hidden="true"></i>${esc(nomeBottom)}</span>` : ''}</div>`;
}

function formaNaTabela(id) {
  const jogos = formaRecente(id).reverse();
  const nomes = { V: 'Vitória', E: 'Empate', D: 'Derrota' };
  return jogos.length ? `<span class="figma-forma">${jogos.map(j => `<span class="bola-forma ${j.res}" title="${nomes[j.res]} contra ${esc(j.adv.name)}"><span aria-hidden="true">${j.res}</span><span class="sr">${nomes[j.res]} contra ${esc(j.adv.name)}</span></span>`).join('')}</span>` : '—';
}

export function tabelaLiga(d, me) {
  const T = table(d), { top, bottom, nomeTop, nomeBottom, playoffAte, repescagem, nomeRepescagem } = zonas(d), total = rodadasDaDivisao(d);
  const zona = i => i < top ? ['zona-lib', nomeTop] : i < playoffAte ? ['', 'Mata-mata de acesso'] : i === repescagem - 1 ? ['', nomeRepescagem]
    : bottom && i >= T.length - bottom ? ['zona-z4', nomeBottom] : ['', ''];
  const rodada = total ? `Rodada ${Math.min(S.round + 1, total)} de ${total}` : 'Sem jogos agendados';
  const colunas = ['V', 'E', 'D', 'GP', 'GC'];
  return `<section class="card tabela-card figma-tabela-liga" aria-labelledby="titulo-classificacao">
    <header class="card-topo" id="titulo-classificacao"><h2>${esc(DIVS[d])} ${S.season}</h2><span class="muted">${rodada}</span></header>
    <label class="figma-estatisticas"><input type="checkbox" aria-controls="tabela-classificacao">Mostrar estatísticas completas</label>
    <div class="tw" tabindex="0" role="region" aria-labelledby="titulo-classificacao">
    <table class="classif" id="tabela-classificacao"><caption class="sr">Classificação da ${esc(DIVS[d])} ${S.season}</caption>
    <thead><tr><th scope="col">#</th><th scope="col">Clube</th><th scope="col" class="n">Pts</th><th scope="col" class="n">J</th>
    ${colunas.map(k => `<th scope="col" class="n figma-estat-extra">${k}</th>`).join('')}
    <th scope="col" class="n">SG</th><th scope="col" class="n figma-estat-extra">Últimos 5</th></tr></thead>
    <tbody>${T.map((t, i) => {
      const c = clubById(t.id), [z, nz] = zona(i);
      return `<tr class="${t.id === me ? 'me' : ''}"><td class="${z}"${nz ? ` title="${esc(nz)}"` : ''}>${i + 1}${nz ? `<span class="sr"> (${esc(nz)})</span>` : ''}${i >= top && i < playoffAte || i === repescagem - 1 ? ' <span aria-hidden="true">·</span>' : ''}</td>
      <th scope="row"><span class="club">${crest(c)} ${esc(c.name)}</span></th><td class="n"><b>${t.Pts}</b></td><td class="n">${t.J}</td>
      ${colunas.map(k => `<td class="n figma-estat-extra">${t[k]}</td>`).join('')}
      <td class="n">${t.GP - t.GC}</td><td class="n figma-estat-extra">${formaNaTabela(t.id)}</td></tr>`;
    }).join('')}</tbody></table></div></section>`;
}

export const verClassificacao = id => verCompeticao(id); // #409

/* ---------- finanças ---------- */
function resumoDespesas(lancamentos) {
  const categorias = [
    { nome: 'Salários', padrao: /^Salários do elenco$/, cor: 'var(--verde)' },
    { nome: 'Contratações', padrao: /^(?:Compra|Taxa de empréstimo) de /, cor: 'var(--ouro)' },
    { nome: 'Base e estrutura', padrao: /^(?:Investimento (?:na base|em estrutura)|Manutenção da estrutura|Custos da base)\b/i, cor: 'var(--info)' },
    { nome: 'Outras despesas', cor: 'var(--texto2)' }
  ].map(c => ({ ...c, total: 0 }));
  for (const f of lancamentos) {
    if (f.amount >= 0) continue;
    const categoria = categorias.find(c => c.padrao?.test(f.desc)) || categorias.at(-1);
    categoria.total -= f.amount;
  }
  const total = categorias.reduce((s, c) => s + c.total, 0);
  return `<aside class="card figma-despesas"><h2 class="t3">Para onde vai o dinheiro</h2>
    ${total ? `<ul>${categorias.filter(c => c.padrao || c.total).map(c => {
      const pct = c.total / total * 100;
      return `<li><div><span>${c.nome}</span><b>${c.total ? Math.round(pct) + '%' : 'Sem registros'}</b></div>${barra(pct, c.cor)}</li>`;
    }).join('')}</ul>` : '<p class="muted">Sem despesas nos lançamentos registrados.</p>'}</aside>`;
}

export function vFin() {
  const uc = userClub(), fin = uc.fin ?? [], w = wageBill(uc), val = uc.players.reduce((s, p) => s + p.value, 0);
  const q = folhaSobreReceita(uc), alta = q > FOLHA_LIMITE;
  const ent = fin.filter(f => f.amount > 0).reduce((s, f) => s + f.amount, 0);
  return `<div class="figma-financas"><div class="stats">
   ${stat({ rotulo: 'Caixa', valor: money(uc.balance), cor: uc.balance < 0 ? 'var(--perigo)' : 'var(--verde)' })}
   ${stat({ rotulo: 'Folha salarial', valor: money(w), unid: 'por rodada', cor: alta ? 'var(--perigo)' : '', sub: `${Math.round(q * 100)}% da receita esperada (${money(receitaEsperada(uc))} por rodada)${alta ? ` · acima do que a diretoria aceita (${Math.round(FOLHA_LIMITE * 100)}%)` : ''}` })}
   ${stat({ rotulo: 'Valor do elenco', valor: money(val), unid: `${uc.players.length} jogadores` })}
   ${stat({ rotulo: 'Receitas', valor: money(ent, 3), unid: 'registradas', sub: `${money(tvQuota(uc))} de TV por rodada` })}
  </div>
  <div class="figma-financas-corpo"><section class="card figma-lancamentos"><h2 class="t3">Lançamentos recentes</h2>
    ${fin.length ? `<ul class="lancamentos">${fin.map(f => {
      const entrada = f.amount >= 0;
      return `<li class="${entrada ? 'entrada' : 'saida'}">${icone(entrada ? 'subir' : 'descer', { rotulo: entrada ? 'Entrada' : 'Saída' })}
      <span class="lanc-desc">${esc(f.desc)}<span class="muted">Temporada ${f.s}, rodada ${f.r + 1}</span></span>
      <b class="num">${entrada ? '+' : ''}${money(f.amount, 3)}</b></li>`;
    }).join('')}</ul>` : '<p class="muted">Sem movimentações ainda.</p>'}</section>
    ${resumoDespesas(fin)}</div></div>`;
}

export function verRodadaJogos(n){ui.jogosRound=+n===Math.max(0,Math.min(S.round,S.fixtures.length-1))?null:+n;render()} // #379: na rodada atual, volta a acompanhar as próximas
export function verDivisao(d){ui.vDiv=d;render()}
export function proximaTemporada(){if(bloqueadoNaLiga())return;encerrarVivo();S.seasonClosed===S.season?newSeason():seasonEnd()} // #368: o jogo ao vivo da temporada não passa para a próxima
