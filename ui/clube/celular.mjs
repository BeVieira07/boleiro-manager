import { jogadorDaOferta } from '../../core/base.mjs';
import { RENOVA_ATE, renovaveis } from '../../core/contratos.mjs';
import { P, S, tec, userClub } from '../../core/estado.mjs';
import { clubeDe } from '../../core/estrangeiros.mjs';
import { unavailable } from '../../core/escalacao.mjs';
import { posDSigla } from '../../core/posicoes.mjs';
import { descrever } from '../../core/propostas.mjs';
import { contrasDeCompra } from '../../core/mercado.mjs';
import { esc, money } from '../../core/utils.mjs';
import { chaveJogoAtual, save, ui } from '../estado.mjs';
import { store } from '../utils.mjs';
import { icone } from '../icones.mjs';
import { animacoesLigadas } from '../partida/festa.mjs';
import { closeModal, crest, openModal } from '../partida/partida.mjs';
import { go } from '../telas.mjs';
import { renovarTodosUI } from './elenco.mjs';
import { abrirFicha } from './ficha-jogador.mjs';
import { fotoJogador } from './foto.mjs';
import { propostasAbertas } from './propostas-recebidas.mjs';

const chaveLiga = () => 'celular:' + chaveJogoAtual() + ':' + S.atual;
function caixa() {
  const dados = ui.liga ? store.get(chaveLiga()) : tec().celular;
  return dados?.clube === tec().clubId && dados?.ano === S.season ? dados :
    { clube: tec().clubId, ano: S.season, lidas: {}, conversas: {} };
}
function gravar(dados) {
  if (ui.liga) store.set(chaveLiga(), dados);
  else { tec().celular = dados; save() }
}

// Cada mensagem diz quem manda: pid (foto do jogador), clube (escudo) ou ic (ícone). Conversas gravadas antes da #571 não têm nada disso e mostram a inicial.
function mensagens(dados) {
  const clube = userClub(), tecnico = tec(), lista = [];
  for (const o of contrasDeCompra()) lista.push({id:'compra-'+o.id, de:o.clube, clube:o.vendedor, assunto:'Contraproposta por '+o.jogador,
    texto:'Recebemos sua oferta de '+money(o.lance,3)+'. Aceitamos vender por '+money(o.valor,3)+'. '+o.motivo, destino:'contras'});
  for (const o of propostasAbertas()) {
    const nome = jogadorDaOferta(o).name;
    lista.push({ id:'oferta-'+o.id, de:clubeDe(o.from)?.name || 'Mercado', clube:o.from, assunto:'Proposta por '+nome,
      texto:o.emprestimo ? 'Queremos '+nome+' por empréstimo por uma temporada, com salário dividido.' : 'Oferecemos '+money(o.amount)+' pela transferência de '+nome+'.', destino:'mercado' });
  }
  for (const p of S.propostas || []) if (p.para === tecnico.id) lista.push({
    id:'liga-'+p.id, de:S.managers[p.de]?.nome || 'Outro técnico', clube:S.managers[p.de]?.clubId, assunto:'Proposta entre técnicos', texto:descrever(p), destino:'liga'
  });
  if (S.round >= 3) {
    const aptos = clube.players.filter(p => !unavailable(p));
    const reserva = aptos.filter(p => (p.jt || 0) < S.round / 3).sort((a,b) => b.ovr-a.ovr)[0];
    const titular = aptos.filter(p => p.jt >= S.round * .7).sort((a,b) => b.jt-a.jt)[0];
    if (reserva) lista.push({id:'reserva-'+reserva.id, de:reserva.name, pid:reserva.id, assunto:'Espaço no time', texto:'Professor, tenho começado poucos jogos. O que posso fazer para ganhar uma oportunidade?', respostas:['Vou considerar você na próxima escalação.', 'Por enquanto, preciso de você como opção no banco.']});
    if (titular) lista.push({id:'titular-'+titular.id, de:titular.name, pid:titular.id, assunto:'Satisfeito com a sequência', texto:'Estou feliz com a sequência como titular. Obrigado pela confiança!', respostas:['Você conquistou esse espaço.', 'Continue assim nos treinos.']});
  }
  const fase = tecnico.conf < 55 ? 'cobranca' : tecnico.conf >= 80 ? 'elogio' : 'meta';
  const avaliacao = {cobranca:'Precisamos de uma reação da equipe.', elogio:'Estamos muito satisfeitos com seu trabalho.', meta:'Estamos acompanhando a campanha.'};
  lista.push({id:'diretoria-'+fase, de:'Diretoria', ic:'escudo', assunto:'Desempenho do clube', texto:avaliacao[fase]+' Nosso objetivo nesta temporada é: '+(tecnico.meta?.texto || 'melhorar a campanha')+'.'});
  // #571: os contratos que acabam numa mensagem só, com a lista e o "Renovar todos"
  const emprestados = new Set((S.loans || []).map(l => l.pid));
  const fim = clube.players.filter(p => p.contrato === 1 && !emprestados.has(p.id));
  if (fim.length && fim.every(p => dados.lidas['contrato-'+p.id])) dados.lidas.contratos = true; // save da #566: já leu cada contrato na mensagem avulsa
  if (fim.length) lista.push({id:'contratos', de:'Departamento de futebol', ic:'etiqueta', destino:'contratos', contratos:fim.map(p => p.id),
    assunto:fim.length === 1 ? 'Contrato de '+fim[0].name : fim.length+' contratos acabam nesta temporada',
    texto:(fim.length === 1 ? 'Este contrato termina' : 'Estes contratos terminam')+' ao fim desta temporada. Sem renovação, '+(fim.length === 1 ? 'o jogador sai' : 'os jogadores saem')+' de graça na virada.'});
  for (const conversa of Object.values(dados.conversas)) if (!lista.some(m => m.id === conversa.id)) lista.push(conversa);
  return lista;
}

/** As mensagens de agora (com as conversas já respondidas), na ordem da lista. */
export const mensagensCelular = () => mensagens(caixa());

function avatar(m) {
  const p = m.pid && P[m.pid], c = !p && m.clube && clubeDe(m.clube);
  const dentro = p ? fotoJogador(p) : c ? crest(c) : m.ic ? icone(m.ic) : esc(m.de.slice(0, 1));
  return `<span class="celular-avatar" aria-hidden="true">${dentro}</span>`;
}
const rotuloBotao = n => n ? `Celular, ${n} ${n === 1 ? 'mensagem nova' : 'mensagens novas'}` : 'Celular';

function disponivel() {
  return S && tec() && !tec().demitido && !['aovivo','inicio','menu','landing','lobby','ligas'].includes(ui.view);
}
// #575: o ícone treme e o aparelho vibra quando surge mensagem que ainda não tinha sido avisada; trocar de tela, abrir o save ou mudar de temporada não avisa
function avisarNovas(novas) {
  const chave = chaveJogoAtual() + ':' + S.atual + ':' + S.season, antes = ui.celularAvisado;
  ui.celularAvisado = { chave, ids: novas };
  if (antes?.chave !== chave || !novas.some(id => !antes.ids.includes(id)) || !animacoesLigadas()) return false;
  globalThis.navigator?.vibrate?.(200); // Android; o Safari do iPhone não vibra
  return true;
}
/** #571: botão do menu (ícone no topo; item "Celular" na barra lateral do computador), com o número de mensagens novas. */
export function botaoCelular() {
  if (!disponivel()) return '';
  const dados = caixa(), novas = mensagens(dados).filter(m => !dados.lidas[m.id]).map(m => m.id), n = novas.length;
  return `<button type="button" class="btn fantasma icone-so celular-abrir${avisarNovas(novas) ? ' celular-novo' : ''}" id="abrir-celular" data-acao="abrirCelular" aria-haspopup="dialog" aria-label="${rotuloBotao(n)}">${icone('celular')}<span class="celular-rotulo">Celular</span><span id="celular-contagem" class="nav-contagem" aria-hidden="true">${n || ''}</span></button>`;
}

function conversa(m, dados) {
  const resposta = dados.conversas[m.id]?.resposta;
  const jogadores = (m.contratos || []).map(pid => P[pid]).filter(Boolean), renovar = m.destino === 'contratos' ? renovaveis().length : 0;
  const destino = m.destino === 'contratos' ? (renovar ? `${renovar > jogadores.length ? `<small>Renovar todos propõe a renovação a quem tem até ${RENOVA_ATE} temporadas de contrato: ${renovar} jogadores.</small>` : ''}<button class="btn" data-acao="renovarCelular">Renovar todos (${renovar})</button>` : '')
    : m.destino ? `<button class="btn" data-acao="destinoCelular|${esc(m.id)}">${m.destino === 'contras' ? 'Ver contrapropostas' : 'Ver propostas'}</button>` : '';
  return `<div class="celular-chat"><small>${esc(m.assunto)}</small><p>${esc(m.texto)}</p>
    ${jogadores.length ? `<div class="celular-jogadores">${jogadores.map(p => `<button class="celular-linha" data-acao="fichaCelular|${esc(p.id)}">${avatar({ pid: p.id })}<span><b>${esc(p.name)}</b><small>${esc(posDSigla(p))} · ${p.ovr} · ver contrato</small></span></button>`).join('')}</div>` : ''}
    ${resposta ? `<p class="celular-enviada">Você · ${esc(resposta)}</p>` : (m.respostas || []).map((r,i) => `<button class="btn sec celular-resposta" data-acao="responderCelular|${esc(m.id)}|${i}">${esc(r)}</button>`).join('')}
    ${destino}</div>`;
}
export function abrirCelular(id) {
  if (!disponivel()) return;
  const dados = caixa(), lista = mensagens(dados), m = lista.find(x => x.id === id);
  if (m && !dados.lidas[id]) {
    dados.lidas[id] = true;
    gravar(dados);
    const n = lista.filter(x => !dados.lidas[x.id]).length, badge = document.getElementById('celular-contagem');
    if (badge) badge.textContent = n || '';
    document.getElementById('abrir-celular')?.setAttribute?.('aria-label', rotuloBotao(n));
  }
  openModal(`<div class="celular-tela"><div class="celular-status"><span>${S.season}</span><i></i><span>Rod. ${S.round+1}</span></div>
    <header>${m ? `<button class="btn fantasma icone-so" data-acao="abrirCelular" aria-label="Voltar às mensagens">${icone('voltar')}</button>${avatar(m)}` : ''}<div><small>CELULAR DO TREINADOR</small><h2>${esc(m?.de || 'Mensagens')}</h2></div>
    <button class="btn fantasma icone-so" data-acao="closeModal" aria-label="Fechar celular">${icone('fechar')}</button></header>
    <div class="celular-corpo">${m ? conversa(m, dados) : lista.map(x => `<button class="celular-linha" data-acao="abrirCelular|${esc(x.id)}">${avatar(x)}<span><b>${esc(x.de)}</b><small>${esc(x.assunto)}</small></span>${dados.lidas[x.id] ? '' : '<i aria-hidden="true">●</i><span class="sr">Nova mensagem</span>'}</button>`).join('')}</div><div class="celular-gesto"></div></div>`);
}
export function responderCelular(id, opcao) {
  if (!disponivel()) return;
  const dados = caixa(), m = mensagens(dados).find(x => x.id === id);
  const resposta = m?.respostas?.[Number(opcao)];
  if (!resposta || dados.conversas[id]) return;
  dados.conversas[id] = {...m, resposta};
  gravar(dados); abrirCelular(id);
}
export function destinoCelular(id) {
  if (!disponivel()) return;
  const m = mensagens(caixa()).find(x => x.id === id);
  closeModal();
  if (m?.destino === 'mercado') { ui.mf.aba = 'propostas'; go('mercado') }
  if (m?.destino === 'contras') { ui.mf.aba = 'contras'; go('mercado') }
  if (m?.destino === 'liga') go('liga');
}
export function fichaCelular(pid) {
  if (!disponivel()) return;
  closeModal(); abrirFicha(pid);
}
export function renovarCelular() {
  if (!disponivel()) return;
  closeModal(); renovarTodosUI();
}
