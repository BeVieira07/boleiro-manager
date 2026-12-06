import { criarBases, darPotencial } from './base.mjs';
import { wageBill } from './emprestimos.mjs';
import { BRASIL, CAMPEONATOS, datasPlayoff, playoffAte, regraLiga, repescagemDe } from './campeonatos.mjs';
import { abrirPassagem } from './carreira.mjs';
import { contratoInicial } from './contratos.mjs';
import { criarContinentais, vagasBrasileiras } from './continental.mjs';
import { criarCopa } from './copa.mjs';
import { criarEstaduais } from './estadual.mjs';
import { SQUAD_MIN, SQUAD_SHAPE, fakePlayer, forcaDoElenco, rate, refStrength, refreshEconomics } from './dados.mjs';
import { migrarDiretoria } from './diretoria.mjs';
import { clubeEuropeu, clubesEuropa, dadosParaCarreira, definirBaseEuropa, montarEuropa, nomeLigaEuropa } from './europa.mjs';
import { autoXI } from './motor.mjs';
import { atribuirPosicoes, converterPosicoesAntigas, numerarElenco } from './posicoes.mjs';
import { hashStr, money, mulberry32, novaSemente, shuffle } from './utils.mjs';
import { VERSAO_SAVE } from './versao.mjs';

/* ================= estado ================= */
export let S=null;        // jogo salvo
export let P={};          // índice jogador por id
// técnicos humanos (#28): S.managers[id] = {id, nome, clubId, conf, confBaixa, confFat, meta, demitido, news, offers}
// S.atual é o técnico da vez (no solo, sempre 'local'). Caixa e finanças ficam no clube (c.balance, c.fin).
export const tecnicos=()=>Object.values(S.managers||{});
export const tec=()=>S.managers[S.atual];
export const tecDoClube=id=>tecnicos().find(t=>t.clubId===id&&!t.demitido);
export const ehHumano=c=>!!tecDoClube(typeof c==='string'?c:c.id);
export const clubDo=t=>clubById(t.clubId);
export const userClub=()=>clubById(tec().clubId);
export function usarTecnico(id){if(!S.managers[id])throw new Error('Técnico desconhecido: '+id);S.atual=id}
const novoTecnico=(id,nome,clubId)=>({id,nome,clubId,conf:null,confBaixa:0,confFat:[],meta:null,demitido:false,news:[],offers:[]});
// saves de antes da #28: o usuário único vira o técnico 'local' e o caixa vai para o clube
export function migrarTecnicos(s){
  if(s.managers)return;
  const t=novoTecnico('local','Você',s.userClubId);
  for(const k of ['conf','confBaixa','confFat','meta','demitido','news','offers'])if(s[k]!=null)t[k]=s[k];
  s.managers={local:t};s.atual='local';
  const c=s.clubs.find(x=>x.id===s.userClubId);if(c){c.balance=s.balance??0;c.fin=s.fin||[]}
  for(const k of ['userClubId','balance','fin','conf','confBaixa','confFat','meta','demitido','news','offers'])delete s[k];
}
// #578: os clubes de fora de S.clubs que jogam a copa da temporada (League One na FA Cup...) também são achados, para o jogo e as telas
export const clubById=id=>S.clubs.find(c=>c.id===id)||(S.copa?.convidados?.includes(id)&&clubeEuropeu(id)||undefined);
export function usarEstado(s){S=s} // único jeito de trocar o jogo atual de fora deste módulo
// índice de jogadores; as migrações de saves antigos ficam em core/versao.mjs (#46)
export function reindex(){
  P={};for(const c of S.clubs)for(const p of c.players){p.clubId=c.id;P[p.id]=p}
  if(S.continentais)for(const c of Object.values(S.continentais.estrangeiros))for(const p of c.players)if(!P[p.id]){p.clubId=c.id;P[p.id]=p} // #172: os dos clubes estrangeiros também estão no mercado
  montarEuropa();for(const c of clubesEuropa())for(const p of c.players)if(!P[p.id]){p.clubId=c.id;P[p.id]=p} // #355: e os dos clubes europeus (fora de S)
}
/* ================= divisões ================= */
export const DIVS={A:'Série A',B:'Série B',C:'Série C',D:'Série D'};
for(const ligas of Object.values(CAMPEONATOS))for(const [id,liga] of Object.entries(ligas)){
  Object.defineProperty(DIVS,id,{enumerable:true,get:()=>nomeLigaEuropa(id)||liga.nome});
}
export const divOf=c=>(c&&c.division)||'A';
export const divsOf=clubs=>[...new Set(clubs.map(divOf))].sort();
export const divisions=()=>divsOf(S.clubs);
export const hasTwoDivs=()=>divisions().length>1;
export const jogaNoBrasil=()=>!S.pais||S.pais===BRASIL;
/* Receita (#456): a folha cresce ~3,4x a cada 10 pontos de força (folha/rodada ≈ e^(-9,11 + 0,122·força), R² 0,95 nas 14 ligas),
   então a receita segue a folha do próprio clube no começo da temporada (folhaRef), limitada a FOLHA_FAIXA da folha que a força
   justifica na liga, e divide pela margemDe (folha ÷ receita base). Contratar caro no meio da temporada sai do caixa; o lucro vem da
   campanha (bônus de bilheteria pela posição, premiação, copas) e das vendas. Simulação em docs/premiacoes.md. */
const FATOR_SERIE={A:1.09,B:1.15,C:1.11,D:1.08};
// folha ÷ receita base; no Brasil as copas e os estaduais dão bilheteria e prêmios a mais
export const MARGEM={brasil:1.13,europa:1.08}, FOLHA_FAIXA=[0.8,1.25];
export const margemDe=c=>c.pais?MARGEM.europa:MARGEM.brasil;
const folhaPelaForca=c=>(regraLiga(divOf(c))?.economia.fator??FATOR_SERIE[divOf(c)]??0.85)*Math.exp(-9.11+0.122*c.strength);
/** Fixa a folha de referência da temporada (começo do jogo e de cada temporada). */
export function fixarFolhas(clubes=S.clubs){for(const c of clubes)c.folhaRef={s:S.season,v:Math.round(wageBill(c)*1000)/1000}}
/** Receita esperada por rodada: metade cota de TV, metade bilheteria (um jogo em casa a cada duas rodadas). */
export function receitaPorRodada(c){
  if(S&&c.folhaRef?.s!==S.season)fixarFolhas([c]); // saves de antes da #456
  const f=folhaPelaForca(c), folha=S?c.folhaRef.v:c.players.reduce((t,p)=>t+p.wage,0); // sem jogo: prévia da escolha de clube
  return Math.min(FOLHA_FAIXA[1]*f,Math.max(FOLHA_FAIXA[0]*f,folha))/margemDe(c);
}
export const tvQuota=c=>Math.round(receitaPorRodada(c)/2*1000)/1000;
// bilheteria de um jogo em casa, antes do bônus pela posição na tabela
export const bilheteriaBase=c=>Math.round(receitaPorRodada(c)*1000)/1000;
// Premiação de fim de temporada, em rodadas da receita média da liga: o campeão leva PREMIO_RODADAS[0], o último PREMIO_RODADAS[1].
export const PREMIO_RODADAS=[8,1];
const valorPorForca=(forca,referencia,{base,porPonto,piso})=>Math.max(piso,base+(forca-referencia)*porPonto);
export function seasonPrize(div, pos) {
  const cs=S.clubs.filter(c=>divOf(c)===div), n=cs.length, media=cs.reduce((t,c)=>t+receitaPorRodada(c),0)/n;
  const [topo,piso]=PREMIO_RODADAS;
  return Math.round(media*(piso+(topo-piso)*(n-pos)/(n-1))*100)/100;
}
export function startBalance(div,s){
  const economia=regraLiga(div)?.economia;
  const valor=economia?valorPorForca(s,economia.forcaReferencia,economia.caixaInicial)
    :({A:10+(s-60)*1.5,B:Math.max(2,3+(s-55)*0.5),C:Math.max(1,1.5+(s-50)*0.2),D:Math.max(0.8,1+(s-48)*0.1)})[div];
  return Math.round(valor*10)/10;
}
export const MOVE_N=(clubes=S.clubs)=>Math.min(4,...divsOf(clubes).map(d=>clubes.filter(c=>divOf(c)===d).length-1));

export function zonasDaDivisao(div,clubes=S.clubs){
  const ds=divsOf(clubes), i=ds.indexOf(div), acima=ds[i-1], abaixo=ds[i+1], regra=regraLiga(div);
  if(regra)return {acima,abaixo,acessoDireto:regra.acessoDireto??0,rebaixamento:regra.rebaixamento??0,
    playoffAte:playoffAte(div),repescagem:repescagemDe(abaixo)};
  const vagas=ds.length>1?MOVE_N(clubes):4;
  return {acima,abaixo,acessoDireto:acima?vagas:0,rebaixamento:ds.length===1||abaixo?vagas:0,playoffAte:0};
}
export const rodadasRegulares=()=>S.fixtures.length-datasPlayoff(S.pais);
export const TEMPORADA_INICIAL=2026; // #535: o jogo novo começa em 2026, qualquer que seja o ano dos dados
const MESES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
/** #535: data do calendário da rodada r ("5 abr"), espalhada entre o começo e o fim do campeonato. Brasil: estaduais de
 *  18/jan a 22/mar e liga de 5/abr a 6/dez; Europa: liga de 15/ago a 24/mai do ano seguinte. estadual=true: r é a data do estadual. */
export function dataDaRodada(r,estadual=false){
  const y=S.season,[ini,fim,n]=estadual?[Date.UTC(y,0,18),Date.UTC(y,2,22),S.estaduais?.datas||1]
    :jogaNoBrasil()?[Date.UTC(y,3,5),Date.UTC(y,11,6),S.fixtures.length]:[Date.UTC(y,7,15),Date.UTC(y+1,4,24),S.fixtures.length];
  const d=new Date(ini+Math.round(Math.min(Math.max(r,0),n-1)/Math.max(n-1,1)*(fim-ini)/864e5)*864e5);
  return `${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`;
}
export function rodadasDaDivisao(div){
  const regra=regraLiga(div);
  return regra?2*(regra.clubes-1):rodadasRegulares();
}

// Prepara as cópias dos elencos usadas na campanha e na prévia da escolha de clube.
export function prepararElencos(clubs,{posv,europeu}){
  for(const c of clubs){
    if(!europeu&&posv!==2)converterPosicoesAntigas(c.players); // dados antigos (aba Dados) usam as siglas de antes da #23
    const minimo=c.players.length<16 ? SQUAD_SHAPE : SQUAD_MIN;
    const r=mulberry32(hashStr(c.id));let k=0;
    for(const [pos,n] of Object.entries(minimo)){
      const tem=c.players.filter(p=>p.pos===pos).length;
      for(let i=tem;i<n;i++)c.players.push(fakePlayer(c,k++,pos,r));
    }
    atribuirPosicoes(c.players);
    numerarElenco(c);
    const ref=europeu?c.strength:refStrength(c,clubs);
    c.players.forEach(p=>{
      if(!europeu||!Number.isFinite(p.ovr))p.ovr=rate(p,ref,divOf(c));
      p.contrato=contratoInicial(p);refreshEconomics(p);p.goals=0;p.amar=0;p.listed=false;
    });
    c.formation='4-4-2';c.fin=[];
  }
  // #174: a força do clube é a do elenco (média dos 11 titulares), depois de todos os overalls; a da tabela de 2024 ficou velha.
  // Só depois do laço: refStrength compara cada clube com a média da série, com as forças de antes
  for(const c of clubs)c.strength=forcaDoElenco(c);
}

// regra: monta a campanha nova a partir dos dados (sem tela nem armazenamento).
// `quem` é o id do clube (um técnico, o solo) ou uma lista [{id, nome, clubId}] (vários técnicos).
// Para uma carreira europeia, passe DADOS_EUROPA e { pais }.
export function criarJogo(quem,data,{pais=BRASIL}={}){
  const lista=Array.isArray(quem)?quem:[{id:'local',nome:'Você',clubId:quem}];
  if(!lista.length||new Set(lista.map(t=>t.clubId)).size!==lista.length)throw new Error('Cada técnico precisa de um clube diferente.');
  const europeu=pais!==BRASIL;
  const clubs=europeu?dadosParaCarreira(data,pais):JSON.parse(JSON.stringify(data.clubs));
  if(lista.some(t=>!clubs.some(c=>c.id===t.clubId)))throw new Error('Escolha um clube do país do jogo.');
  prepararElencos(clubs,{posv:data.posv,europeu});
  const seed=novaSemente();
  S={versao:VERSAO_SAVE,seed,rng:seed,posv:2,pais,season:TEMPORADA_INICIAL,dataSource:data.source,round:0,clubs,
     fixtures:makeAllFixtures(clubs,pais),history:[],
     managers:Object.fromEntries(lista.map(t=>[t.id,novoTecnico(t.id,t.nome,t.clubId)])),atual:lista[0].id};
  for(const c of S.clubs)c.balance=startBalance(divOf(c),c.strength); // clubes da IA também têm caixa
  darPotencial(S.clubs);
  if(europeu)definirBaseEuropa(data);
  reindex();criarBases();
  criarCopa(); // #578: também nos países europeus
  if(!europeu){criarEstaduais();criarContinentais(vagasBrasileiras())} // #133: na 1ª temporada, os mais fortes da Série A
  for(const t of tecnicos()){const uc=clubDo(t);abrirPassagem(t);uc.lineup=autoXI(uc);addNews(`${lista.length>1?t.nome+', você':'Você'} assumiu o comando do ${uc.name}! Caixa inicial: ${money(uc.balance)}.`,uc.id)}
  fixarFolhas();
  migrarDiretoria(S);
  return S;
}
// notícia: sem clube vai para o técnico da vez; com clube, para o técnico daquele clube (clube da IA: descarta)
export function addNews(t,clubeId,rodada=S.round,dados){
  const alvo=clubeId?tecnicos().filter(x=>x.clubId===clubeId):[tec()];
  for(const m of alvo){m.news.unshift({...dados,r:rodada,t});m.news=m.news.slice(0,40)}
}
export function addNewsTodos(t,rodada=S.round){for(const m of tecnicos()){m.news.unshift({r:rodada,t});m.news=m.news.slice(0,40)}}
// movimento de caixa (padrão: clube do técnico da vez)
export function addFin(desc,amount,clube=userClub(),rodada=S.round){
  clube.balance=Math.round((clube.balance+amount)*1000)/1000;
  if(!clube.fin)clube.fin=[];
  clube.fin.unshift({s:S.season,r:rodada,desc,amount});clube.fin=clube.fin.slice(0,80);
}

/* ================= calendário e tabela ================= */
export function makeFixtures(ids,r){ // r: outro gerador (as ligas de fora, #488); sem ele, o sorteio do jogo
  const t=shuffle([...ids],r);if(t.length%2)t.push(null);
  const n=t.length,rounds=[];
  for(let r=0;r<n-1;r++){
    const games=[];
    for(let i=0;i<n/2;i++){
      let h=t[i],a=t[n-1-i];
      if((i===0&&r%2===1)||(i>0&&(r+i)%2===1))[h,a]=[a,h];
      if(h&&a)games.push({h,a});
    }
    rounds.push(games);t.splice(1,0,t.pop());
  }
  return [...rounds,...rounds.map(g=>g.map(x=>({h:x.a,a:x.h})))];
}
// A rodada r junta os jogos da rodada r de cada série. As datas extras são preenchidas quando sair a classificação.
export function makeAllFixtures(clubs,pais=BRASIL){
  const per=divsOf(clubs).map(d=>makeFixtures(clubs.filter(c=>divOf(c)===d).map(c=>c.id)));
  const n=Math.max(...per.map(f=>f.length));
  return Array.from({length:n+datasPlayoff(pais)},(_,r)=>per.flatMap(f=>f[r]||[]));
}
/* Classificação de uma série (#199): a conta de cada jogo e o critério de desempate ficam num lugar só, usado pela tabela real
   (table) e pela provisória do ao vivo (tabelaNoMinuto, core/aovivo.mjs). Pontos, vitórias, saldo, gols pró e nome. */
export const linhaDaTabela=id=>({id,J:0,V:0,E:0,D:0,GP:0,GC:0,Pts:0});
/** Conta um jogo de placar gh x ga entre h e a (linhas da tabela); ignora quem não está na tabela. */
export function contarJogo(T,h,a,gh,ga){
  const x=T[h],y=T[a];if(!x||!y)return;
  x.J++;y.J++;x.GP+=gh;x.GC+=ga;y.GP+=ga;y.GC+=gh;
  if(gh>ga){x.V++;y.D++;x.Pts+=3}else if(gh<ga){y.V++;x.D++;y.Pts+=3}else{x.E++;y.E++;x.Pts++;y.Pts++}
}
export const ordenarTabela=T=>Object.values(T).sort((x,y)=>y.Pts-x.Pts||y.V-x.V||(y.GP-y.GC)-(x.GP-x.GC)||y.GP-x.GP||clubById(x.id).name.localeCompare(clubById(y.id).name));
export function table(div){
  div=div||divOf(userClub());
  const T={};for(const c of S.clubs)if(divOf(c)===div)T[c.id]=linhaDaTabela(c.id);
  for(let r=0;r<Math.min(S.round,rodadasDaDivisao(div));r++)for(const g of S.fixtures[r])if(g.hg!=null)contarJogo(T,g.h,g.a,g.hg,g.ag);
  return ordenarTabela(T);
}

// só jogador de clube do jogo (S.clubs): o estrangeiro emprestado que voltou ao clube de origem não tem clube aqui (#411)
export function topScorers(n=20,div){return Object.values(P).filter(p=>{if(!(p.goals>0))return false;const c=clubById(p.clubId);return !!c&&(!div||divOf(c)===div)}).sort((a,b)=>b.goals-a.goals||b.ovr-a.ovr).slice(0,n)}
