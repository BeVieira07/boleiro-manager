import { clubeDe } from '../../core/estrangeiros.mjs';
import { JOVEM_RODAR, UM_ANO, destinoParaRodar, emprestarParaRodar, emprestimoJa as emprestimoJaCore, exercerOpcaoCompra, fimTxt, loanLeft, loanOf, loansIn, loansOut, proporEmprestimo, salarioTxt } from '../../core/emprestimos.mjs';
import { P, clubById, ehHumano, userClub } from '../../core/estado.mjs';
import { posDSigla } from '../../core/posicoes.mjs';
import { esc, money } from '../../core/utils.mjs';
import { save, ui } from '../estado.mjs';
import { render } from '../telas.mjs';
import { mercadoLiga } from '../liga/ligajogo.mjs';
import { avisar, confirmar } from '../avisos.mjs';
import { closeModal } from '../partida/partida.mjs';

export function loanTag(p){
  const l=loanOf(p.id);if(!l)return '';
  const incoming=l.to===p.clubId,c=clubeDe(incoming?l.from:l.to);
  return ` <span class="pill" title="Salário: ${salarioTxt(l)}">${incoming?'emprestado de':'emprestado a'} ${esc(c.name)} · ${fimTxt(l)}</span>`;
}
/* #142: pôr ou tirar da sua lista de empréstimo (Elenco). Pedir emprestado da IA fica no Mercado (loanForm). */
export function loanBtn(p){
  if(loanOf(p.id))return '';
  return rodarBtn(p)+`<button class="btn sm ${p.emprestar?'perigo':'sec'}" data-acao="toggleEmprestimo|${p.id}" aria-pressed="${!!p.emprestar}">${p.emprestar?'Para empréstimo':'Pôr para empréstimo'}</button>`;
}
/* #495: emprestar um jovem para rodar num clube de divisão menor (do elenco ou da base) */
export const rodarBtn=p=>p.age<=JOVEM_RODAR&&!loanOf(p.id)?`<button class="btn sec sm" data-acao="rodarJovem|${esc(p.id)}" aria-label="Emprestar ${esc(p.name)} para rodar">Rodar</button>`:'';
export function rodarJovem(pid){
  const uc=userClub(),p=(uc.base||[]).find(x=>x.id===pid)||P[pid];if(!p)return;
  const to=destinoParaRodar(p,uc);if(!to){avisar('Nenhum clube tem vaga para recebê-lo agora.','erro');return}
  confirmar({titulo:`Emprestar ${p.name} para rodar?`,ok:'Emprestar',texto:`Ele joga 1 ano no ${to.name} (${fimTxt({fim:UM_ANO()})}), com o salário dividido. Jogando como titular, volta mais evoluído.`},()=>{
    if(ui.liga)return mercadoLiga({tipo:'rodarJovem',pid});
    const r=emprestarParaRodar(pid);if(r.erro){avisar(r.erro,'erro');return}
    save();render();avisar(r.msg,'ok');
  });
}
/** Pedir emprestado um jogador da lista de um clube da IA (#142): 1 ano, salário dividido, sem opção de compra. */
export function loanForm(pid){confirmarEmprestimo(pid,false)}
export function emprestimoJa(pid){confirmarEmprestimo(pid,true)}
function confirmarEmprestimo(pid,imediato){
  const p=P[pid];if(!p?.clubId){avisar('Jogador inválido para esta ação.','erro');return}
  const c=clubeDe(p.clubId);
  if(!p.emprestar||ehHumano(c)){avisar(`${p.name} não está na lista de empréstimo.`,'erro');return}
  const titulo=imediato?`Pegar ${p.name} emprestado agora?`:`Pedir ${p.name} emprestado?`;
  confirmar({titulo,ok:imediato?'Pegar emprestado já':'Pedir emprestado',
    texto:`${posDSigla(p)}, força ${p.ovr}, do ${c.name}. Fica no seu clube por 1 ano (${fimTxt({fim:UM_ANO()})}). O salário de ${money(p.wage)} por rodada é dividido: ${money(p.wage/2)} para cada clube. Sem opção de compra.`},()=>{
    if(ui.liga){
      if(imediato)closeModal();
      return mercadoLiga({tipo:imediato?'emprestimoJa':'emprestimo',pid});
    }
    const r=imediato?emprestimoJaCore(pid):proporEmprestimo({pid});
    if(r.erro){avisar(r.erro,'erro');return}
    if(imediato)closeModal();
    save();render();avisar(r.msg,r.ok?'ok':'aviso');
  });
}
export function buyLoaned(pid){
  const l=loanOf(pid);if(!l||!l.buy)return;
  confirmar({titulo:'Exercer a opção de compra?',texto:`${P[pid].name} passa a ser do seu clube por ${money(l.buy)}, que saem do caixa (${money(userClub().balance)}).`,ok:`Comprar por ${money(l.buy)}`},()=>{
    if(ui.liga)return mercadoLiga({tipo:'opcaoCompra',pid},`${P[pid].name} foi comprado.`);
    const r=exercerOpcaoCompra(pid);if(r.erro){avisar(r.erro,'erro');return}save();render();avisar(`${P[pid].name} foi comprado.`,'ok')});
}
export function vLoans(){
  const uc=userClub(),inn=loansIn(uc),out=loansOut(uc);
  if(!inn.length&&!out.length)return '';
  const row=(l,isIn)=>{const p=P[l.pid];return `<tr><td><span class="pos ${p.pos}">${posDSigla(p)}</span> ${esc(p.name)}</td><td class="n ovr">${p.ovr}</td><td>${isIn?'de '+esc(clubeDe(l.from).name):'para '+esc(clubById(l.to).name)}</td><td>${fimTxt(l)} (${loanLeft(l)} rod.)</td><td>Salário: ${salarioTxt(l)}</td><td>${l.buy?'Opção de compra '+money(l.buy)+(isIn?` <button class="btn sm" data-acao="buyLoaned|${l.pid}">Comprar</button>`:''):'Sem opção de compra'}</td></tr>`};
  return `<div class="card"><h2 class="t3">Empréstimos</h2>
   ${inn.length?`<p class="muted" id="emprestados-ao-clube">Emprestados ao meu clube</p><div class="tw" tabindex="0" role="region" aria-labelledby="emprestados-ao-clube"><table>${inn.map(l=>row(l,true)).join('')}</table></div>`:''}
   ${out.length?`<p class="muted" id="emprestados-pelo-clube">Emprestados pelo meu clube</p><div class="tw" tabindex="0" role="region" aria-labelledby="emprestados-pelo-clube"><table>${out.map(l=>row(l,false)).join('')}</table></div>`:''}</div>`;
}
