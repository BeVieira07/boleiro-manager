import { estrelasPot } from './base.mjs';
import { copaNaRodada, temJogo } from './copa.mjs';
import { aplicarConfianca } from './diretoria.mjs';
import { unavailable } from './escalacao.mjs';
import { emPreTemporada, jogosDaData, torneioDe } from './estadual.mjs';
import { capacidade, classicoLocal } from './estadio.mjs';
import { S, addNews, clubById, clubDo, tec } from './estado.mjs';
import { jogoDaPerna } from './gols-copa.mjs';

const novaAgenda = (t, ano = S.season) => ({ ano, clube: t.clubId, reservas: {}, entrevistas: {}, base: {} });
const agendaDe = t => t.celularAcoes?.ano === S.season && t.celularAcoes.clube === t.clubId ? t.celularAcoes : null;
const abrirAgenda = t => t.celularAcoes = agendaDe(t) ?? novaAgenda(t);

export function migrarCelular(estado) {
  for (const t of Object.values(estado.managers ?? {})) t.celularAcoes ??= novaAgenda(t, estado.season);
}

export const RESPOSTAS_RESERVA = ['Vou considerar você na próxima escalação.', 'Por enquanto, preciso de você como opção no banco.'];
export const RESPOSTAS_IMPRENSA = ['Provocar o rival', 'Manter a resposta neutra', 'Elogiar o rival'];

export function reservaDoCelular(t = tec()) {
  if (S.round < 3) return null;
  return clubDo(t).players.filter(p => !unavailable(p) && (p.jt || 0) < S.round / 3)
    .sort((a, b) => b.ovr - a.ovr)[0];
}

const ajustarForma = (p, pontos) => { p.forma = Math.round(((p.forma || 0) + pontos) * 100) / 100 };
export const respostaDaReserva = (pid, t = tec()) => agendaDe(t)?.reservas[pid]?.opcao;

export function responderReserva(pid, opcao, t = tec()) {
  if (t.demitido || !Number.isInteger(opcao) || !RESPOSTAS_RESERVA[opcao]) return { erro: 'Resposta inválida.' };
  if (respostaDaReserva(pid, t) != null) return { erro: 'Você já respondeu a este jogador.' };
  const jogador = reservaDoCelular(t);
  if (jogador?.id !== pid) return { erro: 'A mensagem deste jogador não está mais disponível.' };
  const registro = { opcao };
  if (opcao === 0) registro.promessa = { faltam: 2, titular: 0 };
  else ajustarForma(jogador, -0.15);
  abrirAgenda(t).reservas[pid] = registro;
  return { ok: true };
}

/** As partidas contam pela escalação registrada no apito inicial. Rodadas de folga não contam. */
export function acompanharPromessas(t, jogo) {
  const agenda = agendaDe(t);
  if (!agenda || !jogo) return;
  const titulares = jogo.escalacoes?.[jogo.h === t.clubId ? 'h' : 'a']?.xi;
  if (!titulares) return;
  const elenco = clubDo(t).players;
  for (const [pid, registro] of Object.entries(agenda.reservas)) {
    const promessa = registro.promessa;
    if (!promessa) continue;
    const p = elenco.find(x => x.id === pid);
    if (!p) { delete registro.promessa; continue }
    if (titulares.includes(pid)) promessa.titular++;
    if (--promessa.faltam > 0) continue;
    const cumpriu = promessa.titular === 2;
    ajustarForma(p, cumpriu ? 0.65 : -0.65);
    delete registro.promessa;
    const assunto = cumpriu ? 'Obrigado pela oportunidade' : 'Ainda quero uma chance';
    const texto = cumpriu ? 'Professor, obrigado por me colocar de titular nos dois jogos. Quero manter esse ritmo.'
      : 'Professor, esperava começar os dois jogos. Ainda estou esperando a sequência que combinamos.';
    addNews(p.name + ': ' + assunto, t.clubId, S.round, { celular: { id: 'promessa-' + pid, de: p.name, pid, assunto, texto, ano: S.season, clubeOrigem: t.clubId } });
  }
}

function jogosDaCopa(rodada) {
  if (S.copa?.pendente?.rodada === rodada) return S.copa.pendente.jogos;
  const q = copaNaRodada(rodada);
  const fase = q && S.copa.fases[q.fase];
  return fase ? fase.jogos.filter(temJogo).map(g => jogoDaPerna(g, q.volta)) : [];
}

function compromissos(clube, ultimo) {
  const e = S.estaduais;
  if (emPreTemporada() || (ultimo && !S.round && e?.temporada === S.season)) {
    const data = e.dia - Number(ultimo), torneio = torneioDe(clube);
    return torneio && data >= 0 ? [['estadual-' + data, data + 1, jogosDaData(torneio, data)]] : [];
  }
  const r = S.round - Number(ultimo);
  if (r < 0) return [];
  return [['liga-' + r, r + 1, S.fixtures[r] ?? []], ['copa-' + r, r + 1, jogosDaCopa(r)]];
}

export function entrevistaDoCelular(t = tec()) {
  if (t.demitido) return null;
  for (const [data, rodada, jogos] of compromissos(t.clubId, false)) {
    const jogo = jogos.find(g => (g.h === t.clubId || g.a === t.clubId) && g.hg == null);
    if (!jogo) continue;
    const adversario = clubById(jogo.h === t.clubId ? jogo.a : jogo.h);
    if (!classicoLocal(clubDo(t), adversario)) continue;
    const id = 'imprensa-' + data + '-' + adversario.id;
    return { id, adversario, rodada, opcao: agendaDe(t)?.entrevistas[id] };
  }
  return null;
}

export function recadosTorcida(clube) {
  const recados = [];
  for (const [data, rodada, jogos] of compromissos(clube.id, true)) {
    const jogo = jogos.find(g => g.h === clube.id && !g.neutro && g.pub != null && g.hg != null);
    if (!jogo) continue;
    const lotacao = jogo.pub / capacidade(clube), rival = clubById(jogo.a);
    const venceuClassico = jogo.hg > jogo.ag && classicoLocal(clube, rival);
    const assunto = venceuClassico ? 'Vitória no clássico' : lotacao >= .95 ? 'Estádio lotado' : lotacao < .35 ? 'Arquibancadas vazias' : null;
    if (!assunto) continue;
    const publico = jogo.pub.toLocaleString('pt-BR');
    const texto = venceuClassico ? `${publico} torcedores viram a vitória sobre o ${rival.name}. Que noite!`
      : lotacao >= .95 ? `Lotamos a casa com ${publico} torcedores.` : `Só ${publico} torcedores vieram. Queremos ver a casa cheia de novo.`;
    recados.push({ id: 'torcida-' + data, de: 'Torcida', ic: 'pessoas', assunto, texto, rodada });
  }
  return recados;
}

export function responderEntrevista(id, opcao, t = tec()) {
  const entrevista = entrevistaDoCelular(t);
  if (!entrevista || entrevista.id !== id || entrevista.opcao != null || !Number.isInteger(opcao) || !RESPOSTAS_IMPRENSA[opcao]) {
    return { erro: 'Esta entrevista não está disponível.' };
  }
  abrirAgenda(t).entrevistas[id] = opcao;
  const pontos = [-1, 0, 1][opcao];
  if (pontos) aplicarConfianca(t, [{ t: 'Entrevista antes do clássico', v: pontos }], 1);
  return { ok: true };
}

export function avisarJovemDaBase(t) {
  const clube = clubDo(t);
  const avisados = agendaDe(t)?.base ?? {};
  const jovem = (clube.base ?? []).filter(p => !avisados[p.id] && p.age >= 17 && (p.faixa?.[0] ?? estrelasPot(p)) >= 3)
    .sort((a, b) => b.ovr - a.ovr)[0];
  if (!jovem) return;
  abrirAgenda(t).base[jovem.id] = true;
  const assunto = 'Uma chance no elenco';
  const texto = jovem.name + ' vem se destacando na base e pediu uma chance no elenco principal.';
  addNews(texto, clube.id, S.round - 1, { celular: { id: 'base-' + jovem.id, de: 'Base', ic: 'pessoas', assunto, texto, ano: S.season, clubeOrigem: clube.id } });
}
