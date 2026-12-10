import { jogadorDaOferta } from '../../core/base.mjs';
import { RESPOSTAS_IMPRENSA, RESPOSTAS_RESERVA, entrevistaDoCelular, recadosTorcida, reservaDoCelular, responderEntrevista, responderReserva, respostaDaReserva } from '../../core/celular.mjs';
import { RENOVA_ATE, renovaveis } from '../../core/contratos.mjs';
import { P, S, divOf, table, tec, userClub } from '../../core/estado.mjs';
import { clubeDe } from '../../core/estrangeiros.mjs';
import { unavailable } from '../../core/escalacao.mjs';
import { posDSigla } from '../../core/posicoes.mjs';
import { descrever } from '../../core/propostas.mjs';
import { contrasDeCompra } from '../../core/mercado.mjs';
import { RELATORIO_VALIDO } from '../../core/olheiros.mjs';
import { esc, money } from '../../core/utils.mjs';
import { avisar } from '../avisos.mjs';
import { chaveJogoAtual, save, ui } from '../estado.mjs';
import { store } from '../utils.mjs';
import { icone } from '../icones.mjs';
import { animacoesLigadas } from '../partida/festa.mjs';
import { closeModal, crest, openModal } from '../partida/partida.mjs';
import { go } from '../telas.mjs';
import { mercadoLiga, responderProposta } from '../liga/ligajogo.mjs';
import { renovar, renovarTodosUI } from './elenco.mjs';
import { abrirFicha } from './ficha-jogador.mjs';
import { fotoJogador } from './foto.mjs';
import { acceptOffer, rejectOffer } from './mercado.mjs';
import { dispensarOlheiro, trazerOlheiro } from './olheiros.mjs';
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

function diretoria(t, clube) {
  const fase = t.conf < 55 ? 'cobranca' : t.conf >= 80 ? 'elogio' : 'meta';
  const avaliacao = {cobranca:'Precisamos de uma reação da equipe.', elogio:'Estamos muito satisfeitos com seu trabalho.', meta:'Estamos acompanhando a campanha.'};
  const fatores = t.confFat ?? [];
  const variacao = fatores.map(f => `${f.t} (${f.v > 0 ? '+' : ''}${f.v.toLocaleString('pt-BR')})`).join(', ');
  const pos = S.round && table(divOf(clube)).findIndex(c => c.id === clube.id) + 1;
  const falta = pos && t.meta ? Math.max(0, pos - t.meta.alvo) : null;
  const progresso = falta == null ? '' : falta === 0 ? ' O clube está dentro da meta.' : ` Faltam ${falta} ${falta === 1 ? 'posição' : 'posições'} para a meta.`;
  const texto = `${avaliacao[fase]} Confiança ${t.conf.toLocaleString('pt-BR')}/100. Meta da temporada: ${t.meta?.texto || 'melhorar a campanha'}.${progresso}${variacao ? ' Na última avaliação: ' + variacao + '.' : ''}`;
  return { id: fatores.length ? 'diretoria-' + fase + '-' + S.round : 'diretoria-' + fase, de: 'Diretoria', ic: 'escudo',
    assunto: 'Desempenho do clube', texto, rodada: Math.max(1, S.round) };
}

// Cada mensagem diz quem manda: pid (foto do jogador), clube (escudo) ou ic (ícone). Conversas gravadas antes da #571 não têm nada disso e mostram a inicial.
function mensagens(dados) {
  const clube = userClub(), tecnico = tec(), lista = [];
  for (const o of contrasDeCompra()) lista.push({id:'compra-'+o.id, de:o.clube, clube:o.vendedor, assunto:'Contraproposta por '+o.jogador,
    texto:'Recebemos sua oferta de '+money(o.lance,3)+'. Aceitamos vender por '+money(o.valor,3)+'. '+o.motivo, destino:'contras'});
  for (const o of propostasAbertas()) {
    const nome = jogadorDaOferta(o).name;
    lista.push({ id:'oferta-'+o.id, de:clubeDe(o.from)?.name || 'Mercado', clube:o.from, assunto:'Proposta por '+nome,
      texto:o.emprestimo ? 'Queremos '+nome+' por empréstimo por uma temporada, com salário dividido.' : 'Oferecemos '+money(o.amount)+' pela transferência de '+nome+'.',
      destino:'mercado', oferta:o.id, rodada:Math.max(1,(o.until ?? S.round+2)-2) });
  }
  for (const p of S.propostas || []) if (p.para === tecnico.id) lista.push({
    id:'liga-'+p.id, de:S.managers[p.de]?.nome || 'Outro técnico', clube:S.managers[p.de]?.clubId, assunto:'Proposta entre técnicos',
    texto:descrever(p), destino:'liga', oferta:p.id, rodada:(p.r ?? 0) + 1
  });
  if (S.round >= 3) {
    const aptos = clube.players.filter(p => !unavailable(p));
    const reserva = reservaDoCelular(tecnico);
    const titular = aptos.filter(p => p.jt >= S.round * .7).sort((a,b) => b.jt-a.jt)[0];
    if (reserva) lista.push({id:'reserva-'+reserva.id, de:reserva.name, pid:reserva.id, assunto:'Espaço no time',
      texto:'Professor, tenho começado poucos jogos. Queria uma chance de ser titular nas próximas duas rodadas.',
      respostas:RESPOSTAS_RESERVA, acao:'reserva', opcao:respostaDaReserva(reserva.id, tecnico)});
    if (titular) lista.push({id:'titular-'+titular.id, de:titular.name, pid:titular.id, assunto:'Satisfeito com a sequência', texto:'Estou feliz com a sequência como titular. Obrigado pela confiança!', respostas:['Você conquistou esse espaço.', 'Continue assim nos treinos.']});
  }
  lista.push(diretoria(tecnico, clube));
  for (const n of tecnico.news ?? []) {
    if (n.celular?.ano === S.season && n.celular.clubeOrigem === clube.id) lista.push({ ...n.celular, rodada: n.r + 1 });
  }
  for (const e of clube.relatorio ?? []) lista.push({ id:'olheiro-'+e.id, de:e.olheiro || 'Olheiro', ic:'busca', assunto:'Relatório do olheiro',
    texto:`${e.nome}, ${e.idade} anos · ${e.pd} · força ${e.ovr} · taxa ${money(e.taxa)}.`, destino:'olheiro', jovem:e.id,
    rodada:Math.max(1,(e.ate?.r ?? S.round) - RELATORIO_VALIDO) });
  lista.push(...recadosTorcida(clube));
  const entrevista = entrevistaDoCelular(tecnico);
  if (entrevista) lista.push({ id:entrevista.id, de:'Imprensa', ic:'info', assunto:'Entrevista antes do clássico',
    texto:`O que você espera do clássico contra o ${entrevista.adversario.name}?`, respostas:RESPOSTAS_IMPRENSA,
    acao:'entrevista', opcao:entrevista.opcao, rodada:entrevista.rodada });
  // #571: os contratos que acabam numa mensagem só, com a lista e o "Renovar todos"
  const emprestados = new Set((S.loans || []).map(l => l.pid));
  const fim = clube.players.filter(p => p.contrato === 1 && !emprestados.has(p.id));
  if (fim.length && fim.every(p => dados.lidas['contrato-'+p.id])) dados.lidas.contratos = true; // save da #566: já leu cada contrato na mensagem avulsa
  if (fim.length) lista.push({id:'contratos', de:'Departamento de futebol', ic:'etiqueta', destino:'contratos', contratos:fim.map(p => p.id),
    assunto:fim.length === 1 ? 'Contrato de '+fim[0].name : fim.length+' contratos acabam nesta temporada',
    texto:(fim.length === 1 ? 'Este contrato termina' : 'Estes contratos terminam')+' ao fim desta temporada. Sem renovação, '+(fim.length === 1 ? 'o jogador sai' : 'os jogadores saem')+' de graça na virada.', rodada:1});
  for (const conversa of Object.values(dados.conversas)) if (!lista.some(m => m.id === conversa.id)) lista.push(conversa);
  return lista.map(m => ({...m, rodada:dados.rodadas?.[m.id] ?? m.rodada ?? Math.max(1,S.round)})).sort((a,b) => b.rodada-a.rodada);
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
  const rodada = S.round + ':' + (S.estaduais?.dia ?? '');
  ui.celularAvisado = { chave, ids: novas.map(m => m.id), rodada };
  const recente = antes?.chave === chave && novas.find(m => !antes.ids.includes(m.id));
  if (!recente) return false;
  if (antes.rodada !== rodada) avisar('Nova mensagem de ' + recente.de);
  if (!animacoesLigadas()) return false;
  globalThis.navigator?.vibrate?.(200); // Android; o Safari do iPhone não vibra
  return true;
}
/** #571: botão do menu (ícone no topo; item "Celular" na barra lateral do computador), com o número de mensagens novas. */
export function botaoCelular() {
  if (!disponivel()) return '';
  const dados = caixa(), novas = mensagens(dados).filter(m => !dados.lidas[m.id]), n = novas.length;
  return `<button type="button" class="btn fantasma icone-so celular-abrir${avisarNovas(novas) ? ' celular-novo' : ''}" id="abrir-celular" data-acao="abrirCelular" aria-haspopup="dialog" aria-label="${rotuloBotao(n)}">${icone('celular')}<span class="celular-rotulo">Celular</span><span id="celular-contagem" class="nav-contagem" aria-hidden="true">${n || ''}</span></button>`;
}

function conversa(m, dados) {
  const resposta = dados.conversas[m.id]?.resposta ?? m.respostas?.[m.opcao];
  const jogadores = (m.contratos || []).map(pid => P[pid]).filter(Boolean);
  const disponiveis = m.destino === 'contratos' ? renovaveis() : [];
  return `<div class="celular-chat"><small>Rodada ${m.rodada} · ${esc(m.assunto)}</small><p>${esc(m.texto)}</p>
    ${jogadores.length ? `<div class="celular-jogadores">${jogadores.map(p => `<div class="celular-contrato">
      <button class="celular-linha" data-acao="fichaCelular|${esc(p.id)}">${avatar({ pid: p.id })}<span><b>${esc(p.name)}</b><small>${esc(posDSigla(p))} · ${p.ovr} · ver ficha</small></span></button>
      ${disponiveis.includes(p) ? `<button class="btn sec sm" data-acao="renovarContratoCelular|${esc(p.id)}" aria-label="Renovar com ${esc(p.name)}">Renovar</button>` : ''}
    </div>`).join('')}</div>` : ''}
    ${resposta ? `<p class="celular-enviada">Você · ${esc(resposta)}</p>` : (m.respostas || []).map((r,i) => `<button class="btn sec celular-resposta" data-acao="responderCelular|${esc(m.id)}|${i}">${esc(r)}</button>`).join('')}
    ${disponiveis.length ? `${disponiveis.length > jogadores.length ? `<small>Renovar todos inclui quem tem até ${RENOVA_ATE} temporadas de contrato.</small>` : ''}
      <button class="btn" data-acao="renovarCelular">Renovar todos (${disponiveis.length})</button>` : ''}
    ${m.oferta ? `<button class="btn" data-acao="propostaCelular|${esc(m.id)}|aceitar">Aceitar proposta</button>
      <button class="btn sec" data-acao="propostaCelular|${esc(m.id)}|recusar">Recusar proposta</button>` : ''}
    ${m.jovem ? `<button class="btn" data-acao="relatorioCelular|${esc(m.id)}|trazer">Trazer para a base</button>
      <button class="btn sec" data-acao="relatorioCelular|${esc(m.id)}|dispensar">Dispensar</button>` : ''}
    ${m.destino === 'contras' ? `<button class="btn" data-acao="destinoCelular|${esc(m.id)}">Ver contrapropostas</button>` : ''}
  </div>`;
}
export function abrirCelular(id) {
  if (!disponivel()) return;
  const dados = caixa(), lista = mensagens(dados), m = lista.find(x => x.id === id);
  if (m && !dados.lidas[id]) {
    dados.lidas[id] = true;
    (dados.rodadas ??= {})[id] = m.rodada;
    gravar(dados);
    const n = lista.filter(x => !dados.lidas[x.id]).length, badge = document.getElementById('celular-contagem');
    if (badge) badge.textContent = n || '';
    document.getElementById('abrir-celular')?.setAttribute?.('aria-label', rotuloBotao(n));
  }
  openModal(`<div class="celular-tela"><div class="celular-status"><span>${S.season}</span><i></i><span>Rod. ${S.round+1}</span></div>
    <header>${m ? `<button class="btn fantasma icone-so" data-acao="abrirCelular" aria-label="Voltar às mensagens">${icone('voltar')}</button>${avatar(m)}` : ''}<div><small>CELULAR DO TREINADOR</small><h2>${esc(m?.de || 'Mensagens')}</h2></div>
    <button class="btn fantasma icone-so" data-acao="closeModal" aria-label="Fechar celular">${icone('fechar')}</button></header>
    <div class="celular-corpo">${m ? conversa(m, dados) : lista.map(x => `<button class="celular-linha" data-acao="abrirCelular|${esc(x.id)}">${avatar(x)}<span><b>${esc(x.de)}</b><small>Rodada ${x.rodada} · ${esc(x.assunto)}</small></span>${dados.lidas[x.id] ? '' : '<i aria-hidden="true">●</i><span class="sr">Nova mensagem</span>'}</button>`).join('')}</div><div class="celular-gesto"></div></div>`);
}
export async function responderCelular(id, opcao) {
  if (!disponivel()) return;
  const dados = caixa(), m = mensagens(dados).find(x => x.id === id);
  const i = Number(opcao), resposta = Number.isInteger(i) && m?.respostas?.[i];
  if (!resposta || dados.conversas[id] || m.opcao != null) return;
  if (m.acao) {
    const reserva = m.acao === 'reserva';
    if (ui.liga) {
      const chave = chaveLiga(), liga = ui.liga.id;
      const r = await mercadoLiga({ tipo: reserva ? 'responderReserva' : 'responderEntrevista', pid:m.pid, id, opcao:i });
      if (!r?.ok || ui.liga?.id !== liga || chaveLiga() !== chave) return;
      const atual = caixa();
      atual.conversas[id] = {...m, resposta};
      gravar(atual); abrirCelular(id);
      return;
    }
    const r = reserva ? responderReserva(m.pid, i) : responderEntrevista(id, i);
    if (r.erro) { avisar(r.erro, 'erro'); return }
  }
  dados.conversas[id] = {...m, resposta};
  gravar(dados); abrirCelular(id);
}

export async function propostaCelular(id, decisao) {
  if (!disponivel() || !['aceitar', 'recusar'].includes(decisao)) return;
  const m = mensagens(caixa()).find(x => x.id === id);
  if (!m?.oferta) return;
  closeModal();
  if (m.destino === 'liga') await responderProposta(decisao + 'Proposta', m.oferta);
  else if (decisao === 'aceitar') await acceptOffer(m.oferta);
  else await rejectOffer(m.oferta);
}

export async function relatorioCelular(id, decisao) {
  if (!disponivel() || !['trazer', 'dispensar'].includes(decisao)) return;
  const m = mensagens(caixa()).find(x => x.id === id);
  if (!m?.jovem) return;
  if (decisao === 'trazer') await trazerOlheiro(m.jovem);
  else await dispensarOlheiro(m.jovem);
  abrirCelular(id);
}

export function renovarContratoCelular(pid) {
  if (!disponivel() || !mensagens(caixa()).some(x => x.contratos?.includes(pid))) return;
  renovar(pid, () => abrirCelular('contratos'));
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
