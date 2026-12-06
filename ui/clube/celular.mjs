import { jogadorDaOferta } from '../../core/base.mjs';
import { S, tec, userClub } from '../../core/estado.mjs';
import { clubeDe } from '../../core/estrangeiros.mjs';
import { unavailable } from '../../core/escalacao.mjs';
import { descrever } from '../../core/propostas.mjs';
import { contrasDeCompra } from '../../core/mercado.mjs';
import { esc, money } from '../../core/utils.mjs';
import { chaveJogoAtual, save, ui } from '../estado.mjs';
import { store } from '../utils.mjs';
import { icone } from '../icones.mjs';
import { closeModal, openModal } from '../partida/partida.mjs';
import { go } from '../telas.mjs';
import { abrirFicha } from './ficha-jogador.mjs';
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

function mensagens(dados) {
  const clube = userClub(), tecnico = tec(), lista = [];
  for (const o of contrasDeCompra()) lista.push({id:'compra-'+o.id, de:o.clube, assunto:'Contraproposta por '+o.jogador,
    texto:'Recebemos sua oferta de '+money(o.lance,3)+'. Aceitamos vender por '+money(o.valor,3)+'. '+o.motivo, destino:'contras'});
  for (const o of propostasAbertas()) {
    const nome = jogadorDaOferta(o).name;
    lista.push({ id:'oferta-'+o.id, de:clubeDe(o.from)?.name || 'Mercado', assunto:'Proposta por '+nome,
      texto:o.emprestimo ? 'Queremos '+nome+' por empréstimo por uma temporada, com salário dividido.' : 'Oferecemos '+money(o.amount)+' pela transferência de '+nome+'.', destino:'mercado' });
  }
  for (const p of S.propostas || []) if (p.para === tecnico.id) lista.push({
    id:'liga-'+p.id, de:S.managers[p.de]?.nome || 'Outro técnico', assunto:'Proposta entre técnicos', texto:descrever(p), destino:'liga'
  });
  if (S.round >= 3) {
    const aptos = clube.players.filter(p => !unavailable(p));
    const reserva = aptos.filter(p => (p.jt || 0) < S.round / 3).sort((a,b) => b.ovr-a.ovr)[0];
    const titular = aptos.filter(p => p.jt >= S.round * .7).sort((a,b) => b.jt-a.jt)[0];
    if (reserva) lista.push({id:'reserva-'+reserva.id, de:reserva.name, assunto:'Espaço no time', texto:'Professor, tenho começado poucos jogos. O que posso fazer para ganhar uma oportunidade?', respostas:['Vou considerar você na próxima escalação.', 'Por enquanto, preciso de você como opção no banco.']});
    if (titular) lista.push({id:'titular-'+titular.id, de:titular.name, assunto:'Satisfeito com a sequência', texto:'Estou feliz com a sequência como titular. Obrigado pela confiança!', respostas:['Você conquistou esse espaço.', 'Continue assim nos treinos.']});
  }
  const fase = tecnico.conf < 55 ? 'cobranca' : tecnico.conf >= 80 ? 'elogio' : 'meta';
  const avaliacao = {cobranca:'Precisamos de uma reação da equipe.', elogio:'Estamos muito satisfeitos com seu trabalho.', meta:'Estamos acompanhando a campanha.'};
  lista.push({id:'diretoria-'+fase, de:'Diretoria', assunto:'Desempenho do clube', texto:avaliacao[fase]+' Nosso objetivo nesta temporada é: '+(tecnico.meta?.texto || 'melhorar a campanha')+'.'});
  const emprestados = new Set((S.loans || []).map(l => l.pid));
  for (const p of clube.players) if (p.contrato === 1 && !emprestados.has(p.id)) lista.push({id:'contrato-'+p.id, de:'Departamento de futebol', assunto:'Contrato de '+p.name,
    texto:'O contrato de '+p.name+' termina ao fim desta temporada.', destino:'ficha', pid:p.id});
  for (const conversa of Object.values(dados.conversas)) if (!lista.some(m => m.id === conversa.id)) lista.push(conversa);
  return lista;
}

function disponivel() {
  return S && tec() && !tec().demitido && !['aovivo','inicio','menu','landing','lobby','ligas'].includes(ui.view);
}
export function botaoCelular() {
  if (!disponivel()) return '';
  const dados = caixa(), n = mensagens(dados).filter(m => !dados.lidas[m.id]).length;
  return `<button class="btn celular-abrir" id="abrir-celular" data-acao="abrirCelular" aria-haspopup="dialog">${icone('celular')} Celular <span id="celular-contagem" role="status" aria-label="${n} mensagens novas">${n || ''}</span></button>`;
}
export function abrirCelular(id) {
  if (!disponivel()) return;
  const dados = caixa(), lista = mensagens(dados), m = lista.find(x => x.id === id);
  if (m && !dados.lidas[id]) {
    dados.lidas[id] = true;
    gravar(dados);
    const badge = document.getElementById('celular-contagem'), n = lista.filter(x => !dados.lidas[x.id]).length;
    if (badge) { badge.textContent = n || ''; badge.setAttribute('aria-label', n+' mensagens novas') }
  }
  const resposta = dados.conversas[id]?.resposta;
  const conversa = m && `<div class="celular-chat"><small>${esc(m.assunto)}</small><p>${esc(m.texto)}</p>
    ${resposta ? `<p class="celular-enviada">Você · ${esc(resposta)}</p>` : (m.respostas || []).map((r,i) => `<button class="btn sec" data-acao="responderCelular|${esc(id)}|${i}">${esc(r)}</button>`).join('')}
    ${m.destino ? `<button class="btn" data-acao="destinoCelular|${esc(id)}">${m.pid ? 'Ver contrato' : m.destino === 'contras' ? 'Ver contrapropostas' : 'Ver propostas'}</button>` : ''}</div>`;
  openModal(`<div class="celular-tela"><div class="celular-status"><span>${S.season}</span><i></i><span>Rod. ${S.round+1}</span></div>
    <header>${m ? '<button class="btn fantasma" data-acao="abrirCelular" aria-label="Voltar às mensagens">‹</button>' : ''}<div><small>CELULAR DO TREINADOR</small><h2>${esc(m?.de || 'Mensagens')}</h2></div>
    <button class="btn fantasma" data-acao="closeModal" aria-label="Fechar celular">${icone('fechar')}</button></header>
    <div class="celular-corpo">${conversa || lista.map(x => `<button class="celular-linha" data-acao="abrirCelular|${esc(x.id)}"><span class="celular-avatar" aria-hidden="true">${esc(x.de.slice(0,1))}</span><span><b>${esc(x.de)}</b><small>${esc(x.assunto)}</small></span>${dados.lidas[x.id] ? '' : '<i aria-hidden="true">●</i><span class="sr">Nova mensagem</span>'}</button>`).join('')}</div><div class="celular-gesto"></div></div>`);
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
  if (m?.destino === 'ficha') abrirFicha(m.pid);
  if (m?.destino === 'mercado') { ui.mf.aba = 'propostas'; go('mercado') }
  if (m?.destino === 'contras') { ui.mf.aba = 'contras'; go('mercado') }
  if (m?.destino === 'liga') go('liga');
}
