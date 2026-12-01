/* ================= convites no fim da temporada (#484) =================
   Janela no centro da tela, que não fecha no Esc nem clicando fora: com convite pendente, a temporada só começa depois que o
   técnico aceita um clube ou recusa todos. Abre no fim de cada render (inclusive ao reabrir o save). */
import { S, clubById, clubDo, divOf, tec, DIVS } from '../../core/estado.mjs';
import { aceitarConvite, metaDoConvite, propostaDeFora, recusarConvites } from '../../core/carreira.mjs';
import { clubeEuropeu, nomeLigaEuropa } from '../../core/europa.mjs';
import { avisar } from '../avisos.mjs';
import { save, ui } from '../estado.mjs';
import { closeModal, crest, openModal } from '../partida/partida.mjs';
import { esc } from '../../core/utils.mjs';
import { go } from '../telas.mjs';

const pendentes = () => (S && !ui.liga && ui.view !== 'aovivo' && tec()?.convites) || [];

function linha(id) {
  const fora = propostaDeFora(id), c = fora ? clubeEuropeu(id) : clubById(id);
  if (!c) return '';
  const info = fora ? `${esc(nomeLigaEuropa(c.liga))} · ${esc(c.pais)}` : DIVS[divOf(c)];
  return `<li class="proposta-clube">${crest(c, 'm')}<div class="cresce"><b>${esc(c.name)}</b> <span class="muted">· ${info}</span><br><span class="texto2 convite-meta">Meta: ${esc(metaDoConvite(id).texto)}</span></div>
    <button class="btn" data-acao="aceitarConviteUI|${esc(id)}" aria-label="Aceitar o convite do ${esc(c.name)}">Aceitar</button></li>`;
}

/** Chamada no fim de render(): abre (ou mantém) a janela enquanto houver convite pendente. */
export function mostrarConvites() {
  const ids = pendentes(), linhas = ids.map(linha).join('');
  if (!linhas) return;
  const t = tec(), uc = clubDo(t), ult = t.historico.at(-1), n = ids.length;
  openModal(`<p class="convite-etiqueta">Fim da temporada ${ult.s}</p>
    <h2>Convites para a temporada ${S.season}</h2>
    <p class="muted">Você terminou em ${ult.pos}º com o ${esc(uc.name)} (meta: ${ult.alvo}º). ${n > 1 ? 'Dois clubes querem' : 'Um clube quer'} você. Para começar a temporada, aceite ${n > 1 ? 'um convite' : 'o convite'} ou fique no ${esc(uc.name)}. Ficar não tem custo.</p>
    <ul class="propostas-clube">${linhas}</ul>
    <div class="dialogo-acoes"><button class="btn sec" data-acao="recusarConvitesUI">${n > 1 ? 'Recusar todos' : 'Recusar'} e ficar no ${esc(uc.name)}</button></div>`, { fechavel: false });
}

export function aceitarConviteUI(id) {
  const r = aceitarConvite(id); if (r.erro) { avisar(r.erro, 'erro'); return }
  closeModal();
  if (r.novoPais) Object.assign(ui, { vDiv: null, lastRound: null, jogosRound: null, compSel: {}, compRodada: null, mf: { ...ui.mf, liga: '', club: '' } }); // o jogo é outro (#482)
  save(); go('clube'); avisar(r.msg, 'ok');
}
export function recusarConvitesUI() {
  recusarConvites(); closeModal(); save(); go('clube');
}
