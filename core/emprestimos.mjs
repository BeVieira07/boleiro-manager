import { BASE_IDADE_MAX, BASE_MAX, ELENCO_MAX } from './base.mjs';
import { P, S, addFin, addNews, addNewsTodos, clubById, clubDo, divOf, divisions, ehHumano, tec, tecnicos, userClub } from './estado.mjs';
import { novoContrato } from './contratos.mjs';
import { clubeDe } from './estrangeiros.mjs';
import { ehEuropaDoMercado } from './europa.mjs';
import { movePlayer } from './mercado.mjs';
import { ensureSquad, saidaAbaixoDoMinimo } from './partida.mjs';
import { numeroLivre } from './posicoes.mjs';
import { money, rnd } from './utils.mjs';

/* ================= empréstimos ================= */
// S.loans: from = clube dono, to = clube que recebeu.
// Empréstimo novo (#142): {pid, from, to, fim:{s, r}}. Dura 1 ano: o jogador volta na mesma rodada da temporada seguinte
//   (fim.s = temporada, fim.r = S.round em que volta), com o salário dividido 50/50 e sem opção de compra.
// Formato antigo (empréstimos feitos antes da #142, e os entre clubes da IA da #103): {pid, from, to, until, payer, buy}:
//   until = rodada (S.round) em que volta, na mesma temporada; payer = quem paga o salário; buy = opção de compra ou null.
export const loans=()=>S.loans||(S.loans=[]);
export const loanOf=pid=>loans().find(l=>l.pid===pid);
export const loansOut=c=>loans().filter(l=>l.from===c.id);
export const loansIn=c=>loans().filter(l=>l.to===c.id);
// #465: no máximo MAX_RECEBIDOS jogadores emprestados a um clube ao mesmo tempo
export const MAX_RECEBIDOS=3;
export const lotadoDeEmprestimos=c=>loansIn(c).length>=MAX_RECEBIDOS;
export const avisoLotado=c=>`${c.name} já tem ${MAX_RECEBIDOS} jogadores emprestados, o máximo por clube.`;
export const UM_ANO=()=>({s:S.season+1,r:S.round});
/** O empréstimo terminou (o jogador volta agora)? */
export const acabou=l=>l.fim?S.season>l.fim.s||(S.season===l.fim.s&&S.round>=l.fim.r):S.round>=l.until;
/** Rodadas que faltam (no formato novo, contando a temporada seguinte com o tamanho da atual). */
export const loanLeft=l=>Math.max(0,l.fim?(l.fim.s-S.season)*S.fixtures.length+l.fim.r-S.round:l.until-S.round);
/** "até a rodada 12 da temporada 2025" / "até o fim da temporada 2024" / "até a rodada 12" (formato antigo). */
export const fimTxt=l=>l.fim?(l.fim.r?`até a rodada ${l.fim.r} da temporada ${l.fim.s}`:`até o fim da temporada ${l.fim.s-1}`):`até a rodada ${l.until}`;
/** Quem paga o salário, em texto. */
// empréstimo antigo prorrogado (#436) ganha fim, mas mantém quem paga (payer)
const divideSalario=l=>l.fim&&!l.payer;
export const salarioTxt=l=>divideSalario(l)?'dividido 50/50':l.payer==='from'?'pago por quem cede':'pago por quem recebe';
// folha salarial real do clube: o salário do emprestado é dividido 50/50 (#142); no formato antigo, quem paga arca com ele
const parte=(l,dono)=>divideSalario(l)?0.5:(l.payer==='from')===dono?1:0;
// bicho por vitória (#459): fração da folha da rodada; era 15% e pesava demais em quem vence muito
export const BICHO=0.05;
export const bichoDe=c=>Math.round(wageBill(c)*BICHO*1000)/1000;
export function wageBill(c){
  let w=0;
  for(const p of c.players){const l=loanOf(p.id);w+=l&&l.to===c.id?p.wage*parte(l,false):p.wage}
  for(const l of loansOut(c))if(P[l.pid])w+=P[l.pid].wage*parte(l,true);
  for(const p of c.base||[])if(p.salarioPro)w+=p.salarioPro; // #499: jovem da base com contrato profissional
  return w;
}
/* #142: só jogador da lista de empréstimo (p.emprestar). A IA põe na lista as sobras jovens (#103); o técnico põe os
   dele no Elenco, e os clubes da IA mandam propostas por eles (motor.mjs). Como o jogador já está na lista, a IA aceita quase sempre. */
export const CHANCE_LISTA=0.95;
// #463: jogador de overall 80 ou mais não vai para empréstimo, só à venda
export const OVR_MAX_EMPRESTIMO=79;
export const emprestavel=p=>p.ovr<=OVR_MAX_EMPRESTIMO;
export const naoEmpresta=p=>`${p.name} tem overall ${p.ovr}: jogador desse nível só sai vendido, não emprestado.`;
// regra: pedir emprestado um jogador de um clube da IA. Devolve {erro} ou {ok, msg} (ok=false: recusou).
export function proporEmprestimo({pid},imediato=false){
  const p=P[pid],lender=p&&clubeDe(p.clubId),uc=userClub();
  if(!lender)return {erro:'Jogador inválido para esta ação.'};
  if(lender.id===uc.id)return {erro:'Para emprestar um jogador seu, ponha-o na lista de empréstimo no Elenco.'};
  if(ehHumano(lender))return {erro:'O clube é de outro técnico: faça uma proposta a ele.'};
  if(!p.emprestar)return {erro:`${lender.name} não pôs ${p.name} na lista de empréstimo.`};
  if(!emprestavel(p))return {erro:naoEmpresta(p)};
  const err=loanCheck(p,lender,uc);if(err)return {erro:err};
  if(!imediato&&rnd()>=CHANCE_LISTA){addNews(`❌ ${lender.name} recusou o empréstimo de ${p.name}.`);return {ok:false,msg:`${lender.name} recusou a proposta de empréstimo.`}}
  const l={pid,from:lender.id,to:uc.id,fim:UM_ANO()};
  startLoan(l);return {ok:true,msg:`Empréstimo fechado! ${p.name} vem do ${lender.name} ${fimTxt(l)}, com o salário dividido entre os dois clubes.`};
}
export const emprestimoJa=pid=>proporEmprestimo({pid},true);
export function loanCheck(p,lender,borrower){
  if(loanOf(p.id))return `${p.name} já está emprestado.`;
  if(borrower.players.length>=32)return `${borrower.name} já tem 32 jogadores.`;
  if(lotadoDeEmprestimos(borrower))return avisoLotado(borrower);
  if(ehHumano(lender)){const m=saidaAbaixoDoMinimo(lender,p);if(m)return m} // #410
  if(ehHumano(lender)&&lender.players.length<=16)return 'Seu elenco ficaria pequeno demais (mínimo 16).';
  if(!ehHumano(lender)){
    if(p.bidRound===S.round+'_'+S.season)return `${lender.name} não quer negociar ${p.name} de novo nesta rodada.`;
    p.bidRound=S.round+'_'+S.season;
    if(lender.players.filter(x=>x.pos===p.pos).length<=(p.pos==='G'?2:3))return `${lender.name} recusou: não pode ficar sem reposição na posição.`;
  }
  return null;
}
export function startLoan(l){
  const p=P[l.pid],to=clubeDe(l.to);movePlayer(p,to,true); // movePlayer só completa o elenco de quem cedeu se for clube da IA; o do técnico já foi barrado por saidaAbaixoDoMinimo
  loans().push(l);
  const msg=`🤝 ${p.name} emprestado do ${clubeDe(l.from).name} ao ${to.name} ${fimTxt(l)}.`;
  addNews(msg,l.from);addNews(msg,l.to); // para os técnicos dos dois clubes (clube da IA: descarta)
}
/* #436: a volta respeita o limite do elenco (ELENCO_MAX), no clube do técnico e nos da IA. O técnico é avisado
   ANTECEDENCIA_VOLTA rodadas antes (notícia e alerta no Elenco); sem vaga no dia, o empréstimo é prorrogado por uma
   temporada nas mesmas condições (salário, opção de compra). Nenhum caminho cria jogador nem dinheiro. */
const ANTECEDENCIA_VOLTA=3;
export const REGRA_VOLTA='Sem vaga no dia da volta, o empréstimo é prorrogado por uma temporada nas mesmas condições.';
const voltaParaBase=(l,p,from)=>l.base&&p.age<=BASE_IDADE_MAX&&(from.base||[]).length<BASE_MAX; // #495: não ocupa vaga no elenco
/** Vagas que faltam no elenco de c para os emprestados que voltam nas próximas rodadas (0 = cabem todos). */
export function vagasParaVoltas(c){
  const n=loansOut(c).filter(l=>P[l.pid]&&loanLeft(l)<=ANTECEDENCIA_VOLTA&&!voltaParaBase(l,P[l.pid],c)).length;
  return n?Math.max(0,c.players.length+n-ELENCO_MAX):0;
}
export const vagasTxt=n=>n===1?'Falta 1 vaga':`Faltam ${n} vagas`;
function avisarVoltas(){
  for(const t of tecnicos()){
    if(t.demitido)continue;
    const n=vagasParaVoltas(clubDo(t));if(!n)continue;
    const msg=`🔁 ${vagasTxt(n)} no elenco para receber os jogadores que voltam de empréstimo. Venda, empreste ou dispense alguém. ${REGRA_VOLTA}`;
    if(t.news.find(x=>x.t.startsWith('🔁'))?.t!==msg)addNews(msg,t.clubId);
  }
}
function prorrogar(l,p,from,to){
  if(!l.fim){l.payer??='to';delete l.until} // formato antigo: passa a ter fim, com as mesmas condições
  l.fim=UM_ANO();
  const msg=`🔁 O empréstimo de ${p.name} foi prorrogado ${fimTxt(l)}: o ${from.name} não tinha vaga no elenco.`;
  addNews(msg,from.id);if(to.id!==from.id)addNews(msg,to.id);
}
export function endLoan(l,back){ // back: devolve ao clube de origem
  const p=P[l.pid];
  if(p&&back&&!voltaParaBase(l,p,clubeDe(l.from))&&clubeDe(l.from).players.length>=ELENCO_MAX)return prorrogar(l,p,clubeDe(l.from),clubeDe(l.to));
  S.loans=loans().filter(x=>x!==l);
  if(!p||!back)return;
  const from=clubeDe(l.from),to=clubeDe(l.to);
  movePlayer(p,from,true);if(!ehEuropaDoMercado(to))ensureSquad(to);
  const d=l.ovr0!=null?p.ovr-l.ovr0:null,evolucao=d==null?'':d>0?`, com overall ${p.ovr} (+${d})`:`, com overall ${p.ovr}`; // #495
  const msg=`🔙 ${p.name} voltou ao ${from.name} (fim do empréstimo)${evolucao}.`;addNews(msg,from.id);if(to.id!==from.id)addNews(msg,to.id);
  if(l.base&&p.age<=BASE_IDADE_MAX&&(from.base||[]).length<BASE_MAX){ // #495: saiu da base, volta para a base
    from.players=from.players.filter(x=>x!==p);if(from.lineup)from.lineup=from.lineup.filter(id=>id!==p.id);delete P[p.id];(from.base??=[]).push(p);
  }
}

/* #495: emprestar um jovem (até JOVEM_RODAR anos, do elenco ou direto da base) para jogar num clube da IA de divisão menor
   (ou o mais fraco da mesma, se já está na última): o mais forte em que ele ainda seria titular (força até o overall dele + 2).
   Dura 1 ano, como o empréstimo comum; a evolução extra vem da minutagem (#494), e a volta conta quanto ele cresceu. */
export const JOVEM_RODAR=21;
export function destinoParaRodar(p,uc){
  const ds=divisions(),i=ds.indexOf(divOf(uc)),abaixo=ds.slice(i+1);
  const livres=c=>!ehHumano(c)&&c.players.length<32&&!lotadoDeEmprestimos(c);
  const L=S.clubs.filter(c=>livres(c)&&(abaixo.length?abaixo.includes(divOf(c)):divOf(c)===ds[i]));
  const titular=L.filter(c=>c.strength<=p.ovr+2).sort((a,b)=>b.strength-a.strength);
  return titular[0]||[...L].sort((a,b)=>a.strength-b.strength)[0]||null;
}
/** Regra: empresta um jovem do seu elenco ou da base para rodar. Devolve {erro} ou {ok, msg}. */
export function emprestarParaRodar(pid){
  const uc=userClub(),daBase=(uc.base||[]).find(x=>x.id===pid),p=daBase||P[pid];
  if(!p||(!daBase&&p.clubId!==uc.id))return {erro:'Jogador inválido para esta ação.'};
  if(p.age>JOVEM_RODAR)return {erro:`Só jovens de até ${JOVEM_RODAR} anos saem para rodar.`};
  if(loanOf(p.id))return {erro:`${p.name} já está emprestado.`};
  const to=destinoParaRodar(p,uc);if(!to)return {erro:'Nenhum clube tem vaga para recebê-lo agora.'};
  if(daBase){
    if(uc.players.length>=32)return {erro:'Seu elenco está cheio: ele precisa passar pelo elenco para sair emprestado.'};
    uc.base=uc.base.filter(x=>x!==p);delete p.faixa;p.formadoEm=uc.id;p.number=numeroLivre(uc,p);uc.players.push(p);P[p.id]=p;
  }else{
    const m=saidaAbaixoDoMinimo(uc,p);if(m)return {erro:m};
    if(uc.players.length<=16)return {erro:'Seu elenco ficaria pequeno demais (mínimo 16).'};
  }
  const l={pid:p.id,from:uc.id,to:to.id,fim:UM_ANO(),ovr0:p.ovr,...(daBase&&{base:true})};
  startLoan(l);
  return {ok:true,msg:`${p.name} vai rodar no ${to.name} ${fimTxt(l)}.`};
}
// chamada a cada rodada, depois de S.round++, e no começo da temporada (empréstimo de 1 ano feito na rodada 0)
export function processLoans(){
  for(const l of [...loans()]){
    if(!acabou(l))continue;
    const p=P[l.pid];
    if(l.buy&&p&&ehHumano(l.from)&&!ehHumano(l.to)&&rnd()<0.4){ // clube de IA exerce a opção de compra (só empréstimos de antes da #142)
      addFin(`Opção de compra de ${p.name} (${clubById(l.to).name})`,l.buy,clubById(l.from));addNewsTodos(`💰 ${clubById(l.to).name} exerceu a opção de compra de ${p.name} por ${money(l.buy)}.`); // transferência com a IA: todos veem (#35)
      S.loans=loans().filter(x=>x!==l);novoContrato(p);continue;
    }
    endLoan(l,true);
  }
  avisarVoltas();
}
// regra: exerce a opção de compra de um jogador que peguei emprestado (só empréstimos de antes da #142; os novos não têm)
export function exercerOpcaoCompra(pid){
  const l=loanOf(pid),p=P[pid];if(!l||!l.buy||l.to!==tec().clubId)return {erro:'Sem opção de compra.'};
  if(l.buy>userClub().balance)return {erro:'Caixa insuficiente.'};
  addFin(`Compra de ${p.name} (opção de compra, ${clubById(l.from).name})`,-l.buy);
  if(ehHumano(l.from))addFin(`Venda de ${p.name} (opção de compra, ${userClub().name})`,l.buy,clubById(l.from)); // empréstimo entre técnicos (#36)
  S.loans=loans().filter(x=>x!==l);novoContrato(p);addNews(`✅ Opção de compra exercida: ${p.name} por ${money(l.buy)}.`);return {ok:true};
}
