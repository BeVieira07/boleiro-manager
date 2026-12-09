/* ================= Escalação visual (#61) =================
   Campo com uma carta por vaga, força do time por setor, aviso de quem joga fora de posição (com sugestão de troca)
   e os reservas ao lado. Toque num titular e depois num reserva (ou noutro titular) para trocar. */
import { energiaDe, fatorEnergia } from '../../core/energia.mjs';
import { BANCO_MAX, relacionados } from '../../core/lances.mjs';
import { definirFormacao, slotLayout, slotsDe, trocarNaEscalacao, unavailable } from '../../core/escalacao.mjs';
import { P, userClub } from '../../core/estado.mjs';
import { getXI, power, titularesPossiveis } from '../../core/motor.mjs';
import { POSD, ovrNaPosicao, penalidadePosicao, posDNome, posDSigla } from '../../core/posicoes.mjs';
import { FORMS, PORD, esc } from '../../core/utils.mjs';
import { barra, chip, corEnergia, energiaBarra, ovrChip } from '../componentes.mjs';
import { save, ui } from '../estado.mjs';
import { icone } from '../icones.mjs';
import { botaoFicha } from './ficha-jogador.mjs';
import { potTag } from './base.mjs';
import { tendenciaTag } from './forma.mjs';
import { posTag } from './posicoes.mjs';
import { fotoJogador } from './foto.mjs';
import { autoLineup, render } from '../telas.mjs';
import { avisar } from '../avisos.mjs';

export function setFormation(f) { definirFormacao(f); ui.selEsc = null; save(); render() }
export function clickEsc(pid) {
  const uc = userClub(), xi = getXI(uc), p = P[pid];
  // #378: com vaga livre, tocar num reserva disponível o escala sem mexer nos outros (goleiro só se não houver outro em campo)
  if (ui.selEsc == null && !xi.includes(pid) && !unavailable(p) && xi.length < titularesPossiveis(uc) && !(p.pos === 'G' && xi.some(id => P[id].pos === 'G'))) {
    const vagas = slotLayout(uc).map(s => s.id); vagas[vagas.indexOf(null)] = pid; // entra na vaga livre, os outros ficam onde estão
    uc.lineup = vagas.filter(Boolean); save(); render(); return;
  }
  if (ui.selEsc == null || ui.selEsc === pid) { ui.selEsc = ui.selEsc === pid ? null : pid; render(); return }
  const a = ui.selEsc, b = pid; ui.selEsc = null;
  const L = slotLayout(uc).map(s => s.id).filter(Boolean);
  if (!L.includes(a) && !L.includes(b)) {
    const r = trocarRelacionado(uc, a, b); if (r?.erro) avisar(r.erro, 'erro'); else if (!r) ui.selEsc = b; else save();
    render(); return;
  }
  const r = trocarComBanco(uc, a, b); if (r.erro) { avisar(r.erro,'erro'); render(); return }
  save(); render();
}
/* #519: o banco (#518) na tela. Mexer nele grava a lista (uc.relacionados); "Deixar a IA escalar" volta ao automático. */
// titular sai, reserva entra: quem sai fica no lugar de quem entrou (no banco ou fora dele), e o banco não passa de 10
function trocarComBanco(uc, a, b) {
  const L = slotLayout(uc).map(s => s.id).filter(Boolean), rel = relacionados(uc, L);
  const r = trocarNaEscalacao(a, b); if (r.erro) return r;
  const sai = L.includes(a) ? a : b, entra = sai === a ? b : a, i = rel.indexOf(entra);
  if (!L.includes(entra)) { if (i >= 0) rel[i] = sai; uc.relacionados = rel }
  return r;
}
// relacionado <-> não relacionado (null: nenhum dos dois casos, só muda a seleção)
function trocarRelacionado(uc, a, b) {
  const rel = relacionados(uc, getXI(uc)), ia = rel.indexOf(a), ib = rel.indexOf(b);
  if ((ia < 0) === (ib < 0)) return null;
  const novo = ia < 0 ? a : b, u = unavailable(P[novo]);
  if (u) return { erro: `${P[novo].name} está ${u} e não pode ser relacionado.` };
  rel[ia < 0 ? ib : ia] = novo; uc.relacionados = rel;
  return { ok: true };
}
export function abaBanco(aba) { ui.abaBanco = aba; render() }
export function deixarIaEscalar() { delete userClub().relacionados; escalarMelhoresTela() }

/** #519: trocas sugeridas: cada titular indisponível, cansado ou fora de posição dá lugar ao reserva (dos ids) que rende
 *  claramente mais na vaga. Serve à Escalação (energia de agora) e ao jogo ao vivo (energia do minuto). Devolve [{sai, entra}]. */
export function trocasSugeridas(xi, form, reservas, energia = p => energiaDe(p), indisp = unavailable) {
  const vagas = slotsDe(form), livres = new Set(reservas), out = [];
  const valor = (p, d) => indisp(p) ? 0 : ovrNaPosicao(p, d) * fatorEnergia(p, energia(p));
  xi.forEach((id, i) => {
    const t = P[id], d = vagas[i]; if (!t) return;
    if (!indisp(t) && energia(t) >= 60 && penalidadePosicao(t, d).tipo !== 'fora') return;
    let melhor = null, nota = valor(t, d) + 2;
    for (const r of livres) { const p = P[r]; if (!p || (p.pos === 'G') !== (i === 0)) continue; const v = valor(p, d); if (v > nota) { melhor = r; nota = v } }
    if (melhor) { out.push({ sai: id, entra: melhor }); livres.delete(melhor) }
  });
  return out;
}
export function trocasSugeridasTela() {
  const uc = userClub(); ui.selEsc = null;
  for (const s of sugestoesTroca(slotLayout(uc))) trocarNaEscalacao(s.a, s.b); // primeiro, titulares trocados de vaga entre si
  const xi = slotLayout(uc).map(s => s.id);
  const feitas = trocasSugeridas(xi, uc.formation, uc.players.filter(p => !xi.includes(p.id)).map(p => p.id))
    .filter(s => !trocarComBanco(uc, s.sai, s.entra).erro);
  save(); render();
  avisar(feitas.length ? `Trocas feitas: ${feitas.map(s => `${P[s.entra].name} no lugar de ${P[s.sai].name}`).join('; ')}.` : 'Nenhuma troca sugerida: os titulares estão inteiros e nas posições deles.', feitas.length ? 'ok' : 'info');
}

/** #519: cartão de um jogador do banco, na Escalação e na janela do jogo ao vivo. o = {acao, sel, energia, motivo, nota} */
export function cartaoBanco(p, o = {}) {
  const e = o.energia ?? energiaDe(p), motivo = o.motivo;
  const desc = `${p.name}, ${posDNome(p)}, força ${p.ovr}, energia ${Math.round(e)}${motivo ? ', ' + motivo : o.nota ? ', ' + o.nota : ''}`;
  return `<li><button type="button" class="cartao-banco${o.sel ? ' sel' : ''}${motivo ? ' indisp' : ''}" data-acao="${o.acao}|${esc(p.id)}" aria-pressed="${!!o.sel}" aria-label="${esc(desc)}">
    <span class="cb-topo">${fotoJogador(p)}${posTag(p)}<span class="cb-ovr">${p.ovr}</span></span>
    <span class="cb-nome">${p.number != null ? `<span class="cb-camisa">${p.number}</span>` : ''}${esc(p.name)}${p.ovr !== (p.o0 ?? p.ovr) ? tendenciaTag(p) : ''}</span>
    ${energiaBarra(p, e)}
    <span class="cb-pe">${potTag(p)}${motivo ? `<small class="cb-motivo">${esc(motivo)}</small>` : o.nota ? `<small class="cb-nota">${esc(o.nota)}</small>` : ''}</span></button></li>`;
}
/** #542: força por setor (ATA, MEI, DEF) e condição (energia média dos titulares) em números grandes, com barra. */
export function setoresHtml(pw, xi) {
  const cond = xi.length ? Math.round(xi.reduce((t, id) => t + energiaDe(P[id]), 0) / xi.length) : 0;
  const item = (rotulo, nome, v, cor, unid = '') => `<div><dt><abbr title="${nome}">${rotulo}</abbr></dt><dd>${v}${unid && `<small>${unid}</small>`}</dd>${barra(v, cor, 'fina')}</div>`;
  return `<dl class="setores">${item('ATA', 'Ataque', Math.round(pw.att), 'var(--pos-a)')}${item('MEI', 'Meio', Math.round(pw.mid), 'var(--pos-m)')}${item('DEF', 'Defesa', Math.round(pw.def), 'var(--pos-d)')}${item('Condição', 'Energia média dos titulares', cond, corEnergia(cond), '%')}</dl>`;
}
/** Troca dois titulares de vaga (sugestão do aviso de posição). */
export function trocarTitulares(a, b) { const r = trocarNaEscalacao(a, b); if (r.erro) { avisar(r.erro,'erro'); return } ui.selEsc = null; save(); render() }
export function escalarMelhoresTela() { ui.selEsc = null; autoLineup() }

/** Pares de titulares fora de posição que rendem mais trocando de vaga entre si (ex.: PE e PD trocados). */
export function sugestoesTroca(lay) {
  const fora = lay.filter(s => s.id && penalidadePosicao(P[s.id], s.d).tipo === 'fora'), out = [];
  for (let i = 0; i < fora.length; i++) for (let k = i + 1; k < fora.length; k++) {
    const a = fora[i], b = fora[k], antes = penalidadePosicao(P[a.id], a.d).pen + penalidadePosicao(P[b.id], b.d).pen;
    const depois = penalidadePosicao(P[a.id], b.d).pen + penalidadePosicao(P[b.id], a.d).pen;
    if (depois < antes && !out.some(x => [x.a, x.b].includes(a.id) || [x.a, x.b].includes(b.id))) out.push({ a: a.id, b: b.id, ganho: Math.round((antes - depois) * 100) });
  }
  return out;
}

function carta(s, o, i) {
  const acao = o.acao || 'clickEsc', selId = 'sel' in o ? o.sel : ui.selEsc;
  const expulso = o.expulsos?.get(i), destino = o.mover && i > 0 && !o.somenteLeitura;
  if (expulso) {
    const miolo = `<span class="carta-vaga">${destino ? s.d : 'Expulso'}</span><s class="carta-nome">${esc(expulso)}</s>`;
    const cls = 'carta vazia exp-carta-vermelha';
    if (destino) return `<button type="button" class="${cls} exp-destino" data-acao="avExpVaga|${i}" aria-label="Mover ${esc(o.mover)} para cá, vaga de ${s.d} de ${esc(expulso)}, expulso">${miolo}<small>Mover aqui</small></button>`;
    // #326: sem ninguém escolhido, tocar na vaga do expulso marca a vaga; o próximo jogador tocado vai para ela
    if (o.vagaAcao && i > 0 && !o.somenteLeitura) {
      const marcada = o.vagaSel === i;
      return `<button type="button" class="${cls}${marcada ? ' sel' : ''}" data-acao="${o.vagaAcao}|${i}" aria-pressed="${marcada}" aria-label="Vaga de ${s.d} de ${esc(expulso)}, expulso: escolher quem vai para ela">${miolo}<small>${marcada ? 'Toque em quem vem' : 'Trocar de posição'}</small></button>`;
    }
    return `<div class="${cls}">${miolo}<span aria-hidden="true">—</span></div>`;
  }
  if (!s.id) return `<div class="carta vazia"><span class="carta-vaga">${s.d}</span><span>vaga livre</span></div>`;
  const p = P[s.id], u = o.emCampo ? null : unavailable(p), pp = penalidadePosicao(p, s.d), sel = selId === p.id;
  const est = u ? 'indisp' : pp.tipo === 'fora' ? 'fora' : '', nota = u ? (p.inj > 0 ? `${p.inj} rod.` : `susp. ${p.susp}`) : pp.pen ? `-${Math.round(pp.pen * 100)}%` : '';
  const energia = o.energia?.(p) ?? energiaDe(p);
  const desc = `${POSD[s.d].nome}: ${p.name}, força ${ovrNaPosicao(p, s.d)}, energia ${Math.round(energia)}${u ? ', ' + u : pp.tipo === 'fora' ? ', fora de posição, ' + nota : ''}`;
  const energiaHtml = o.energia || !o.semEnergia ? energiaBarra(p, energia) : ''; // #516: a mesma barra no jogo ao vivo
  const pe = `${ovrChip(ovrNaPosicao(p, s.d))}${nota ? `<span class="carta-nota">${nota}</span>` : ''}`;
  // #542: na Escalação, foto, sigla ao lado do overall, número e estrelas; a versão pequena (pausa do jogo ao vivo) fica como era
  const miolo = o.mini
    ? `<span class="carta-vaga">${s.d}</span><span class="carta-nome">${esc(p.name)}</span>
    <span class="carta-pe">${pe}</span>${energiaHtml}`
    : `${fotoJogador(p)}<span class="carta-pe"><span class="carta-vaga">${s.d}</span>${pe}</span>
    <span class="carta-nome">${p.number != null ? `<span class="carta-num">${esc(String(p.number))}</span>` : ''}${esc(p.name)}</span>${energiaHtml}<span class="carta-pot">${potTag(p)}</span>`;
  const g = ` data-g="${POSD[s.d].grupo}"`, cls = `carta ${est}${sel ? ' sel' : ''}${destino && !sel ? ' exp-destino' : ''}`;
  if (o.somenteLeitura) return `<div class="${cls}"${g}>${miolo}</div>`;
  return `<button type="button" class="${cls}" data-acao="${acao}|${p.id}" aria-pressed="${sel}" aria-label="${esc(desc)}" title="${esc(p.name)}"${g}${o.bloqueado ? ' disabled' : ''}>${miolo}</button>`;
}

/** Campo com uma carta por vaga, no esquema do clube. o = {acao, sel, bloqueado, mini}: a ação do clique (padrão: trocar na
 *  Escalação), quem está selecionado, se as cartas ficam desabilitadas e a versão menor (substituições ao vivo, #172). */
export function campoHtml(uc, o = {}) {
  const lay = slotLayout(uc, o.emCampo), xi = lay.map(s => s.id).filter(Boolean);
  // vagas em linhas: ataque em cima, goleiro embaixo. Linhas desenhadas da esquerda para a direita do campo (LE à esquerda, LD à direita; #54)
  const sz = FORMS[uc.formation] || FORMS['4-4-2'], idx = (de, n) => Array.from({ length: n }, (_, k) => de + k);
  const linhas = [idx(1 + sz[0] + sz[1], sz[2]), idx(1 + sz[0], sz[1]), idx(1, sz[0]).reverse(), [0]];
  return `<section class="campo${o.mini ? ' mini' : ''}" aria-label="Campo: ${esc(uc.formation)}, ${xi.length} de 11 titulares">
      ${linhas.map(l => `<div class="linha">${l.map(i => carta(lay[i], o, i)).join('')}</div>`).join('')}
    </section>`;
}

export function vEscalacao() {
  const uc = userClub(), lay = slotLayout(uc), xi = lay.map(s => s.id).filter(Boolean), pw = power(uc);
  const rel = relacionados(uc, xi), porOvr = (a, b) => !!unavailable(a) - !!unavailable(b) || b.ovr - a.ovr || PORD[a.pos] - PORD[b.pos];
  const noBanco = rel.map(id => P[id]).sort(porOvr), fora = uc.players.filter(p => !xi.includes(p.id) && !rel.includes(p.id)).sort(porOvr);
  const aba = ui.abaBanco === 'fora' ? 'fora' : 'banco';
  const avisos = [];
  if (xi.length < 11) avisos.push(`Há vaga sem jogador: escale 11 titulares.`);
  if (xi.length === 11 && !xi.some(id => P[id].pos === 'G') && !uc.players.some(p => p.pos === 'G' && !unavailable(p))) avisos.push(`Nenhum goleiro disponível: ${P[lay[0].id]?.name ?? 'um jogador de linha'} joga improvisado no gol. Contrate um goleiro no Mercado.`); // #295
  for (const s of lay) if (s.id) { const p = P[s.id], u = unavailable(p); if (u) avisos.push(`${p.name} está ${u} e não pode jogar: troque por um reserva.`); else { const pp = penalidadePosicao(p, s.d); if (pp.aviso) avisos.push(pp.aviso) } }
  const sug = sugestoesTroca(lay);
  // vagas com problema: a carta do reserva mostra quem é natural dela
  const vagasRuins = new Set(lay.filter(s => !s.id || unavailable(P[s.id]) || penalidadePosicao(P[s.id], s.d).tipo === 'fora').map(s => s.d));
  const cartao = p => { const u = unavailable(p);
    return cartaoBanco(p, { acao: 'clickEsc', sel: ui.selEsc === p.id, motivo: u && u[0].toUpperCase() + u.slice(1),
      nota: vagasRuins.has(posDSigla(p)) ? `Natural de ${posDSigla(p)}` : '' }) };
  return `<div class="esc-topo"><p class="muted">Toque em um titular e depois em um reserva (ou em outro titular) para trocar. Lesionados e suspensos não podem entrar.</p>
    <div class="chips" role="group" aria-label="Formação">${Object.keys(FORMS).map(f => chip(f, `setFormation|${f}`, uc.formation === f)).join('')}</div></div>
  <div class="esc">
    ${campoHtml(uc)}
    <section class="card banco-cartoes" aria-labelledby="banco-titulo">
      <div class="banco-conteudo">
      <div class="banco-topo"><h2 id="banco-titulo" class="sr">Banco de reservas</h2>
        <div class="chips" role="group" aria-label="Banco de reservas">${chip(`Banco ${noBanco.length}`, 'abaBanco|banco', aba === 'banco')}${chip(`Não relacionados ${fora.length}`, 'abaBanco|fora', aba === 'fora')}</div>
        <div class="acoes"><button class="btn sm sec" data-acao="trocasSugeridasTela">Trocas sugeridas</button><button class="btn sm" data-acao="deixarIaEscalar">Deixar a IA escalar</button></div></div>
      ${(aba === 'banco' ? noBanco : fora).length ? `<ul class="grade-banco">${(aba === 'banco' ? noBanco : fora).map(cartao).join('')}</ul>` : `<p class="muted">${aba === 'banco' ? 'Ninguém disponível para o banco.' : 'Todo o elenco disponível está relacionado.'}</p>`}
      <p class="muted nota">Até ${BANCO_MAX} relacionados, sempre com um goleiro reserva quando houver. Toque em um titular e depois em um cartão para trocar; para mudar quem vai para o banco, toque em um relacionado e depois em um não relacionado (na outra aba).</p>
      </div>
    </section>
  </div>
  <div class="esc-lado">
    <section class="card"><div class="card-topo"><h2 class="t3">Força do time</h2><div class="acoes">${P[ui.selEsc] ? botaoFicha(P[ui.selEsc]) : ''}<button class="btn sm" data-acao="escalarMelhoresTela">Escalar melhores</button></div></div>
      <p class="muted titulares">Titulares: <b class="${xi.length === 11 ? 'ok' : 'bad'}">${xi.length}/11</b> · energia média <b>${xi.length ? Math.round(xi.reduce((t, id) => t + energiaDe(P[id]), 0) / xi.length) : 0}</b></p>
      ${setoresHtml(pw, xi)}
    </section>
    ${avisos.length ? `<section class="aviso-posicao" role="status">${icone('alerta', { tam: 20 })}<div><b>${avisos.length} aviso${avisos.length > 1 ? 's' : ''} na escalação</b>
      <ul>${avisos.map(a => `<li>${esc(a)}</li>`).join('')}</ul>
      ${sug.map(x => `<button class="btn sm" data-acao="trocarTitulares|${x.a}|${x.b}">Trocar ${esc(P[x.a].name)} e ${esc(P[x.b].name)} de vaga (+${x.ganho}%)</button>`).join('')}</div></section>` : ''}
  </div>`;
}
