/* ================= endereço de cada tela (#476) =================
   Rotas com # (o GitHub Pages serve sempre o index.html): #/menu, #/inicio, #/ligas, #/config fora do jogo;
   #/jogo/<save>/<tela> no solo e #/liga/<id>/<tela> na liga online. render() grava a rota da tela desenhada; o Voltar e o
   Avançar do navegador (popstate) e o F5 (iniciar) seguem a rota. O jogo ao vivo não tem rota: Voltar no meio dele não faz nada. */
import { S } from '../core/estado.mjs';
import { ui } from './estado.mjs';
import { abrirSave, indiceSaves, voltarMenu } from './inicio/saves.mjs';
import { go } from './telas.mjs';

const FORA = ['menu', 'inicio', 'ligas', 'config']; // telas sem jogo aberto (a landing é o endereço vazio)
const SEM_ROTA = new Set(['aovivo']);
const navegador = () => typeof location !== 'undefined' && typeof history !== 'undefined';
let ultima = null, seguindo = false;
// O login do Supabase devolve o token e os erros no # (#access_token=..., #error_code=...): isso não é rota e não se mexe
const ehRota = h => !h || h === '#' || h.startsWith('#/');

/** A rota da tela atual (ou null para a que não tem rota). */
export function rotaAtual() {
  if (SEM_ROTA.has(ui.view)) return null;
  if (!S) return ui.view === 'landing' ? '#/' : `#/${ui.view}`;
  return ui.liga ? `#/liga/${ui.liga.id}/${ui.view}` : `#/jogo/${S.saveId}/${ui.view}`;
}
/** Partes da rota: ['jogo', id, tela], ['liga', id, tela], ['menu'] ou [''] (landing). */
export const partesDaRota = (hash = navegador() ? location.hash : '') => hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);

/** Chamada no fim de render(): uma tela nova vira uma entrada no histórico; redesenhar a mesma tela não. */
export function gravarRota() {
  if (!navegador()) return;
  const r = rotaAtual();
  if (!r || r === ultima || !ehRota(location.hash)) return;
  const atual = location.hash || '#/';
  if (atual !== r) history[ultima && !seguindo ? 'pushState' : 'replaceState'](null, '', r); // seguindo a rota, não empilha
  ultima = r;
}

/** Vai para a tela da rota do endereço (Voltar/Avançar do navegador e F5). Devolve false fora do navegador. */
export function seguirRota() {
  if (!navegador() || !ehRota(location.hash)) return false;
  seguindo = true;
  try { irPara(partesDaRota()) } finally { seguindo = false }
  return true;
}
function irPara([tipo, id, tela]) {
  if (ui.view === 'aovivo') { history.pushState(null, '', ultima || '#/'); return } // o jogo ao vivo continua
  if (S) {
    const mesmoJogo = ui.liga ? tipo === 'liga' && id === ui.liga.id : tipo === 'jogo' && id === S.saveId;
    if (mesmoJogo && tela) { if (tela !== ui.view) go(tela); return }
    voltarMenu(); // outro destino: sai do jogo, salvando
  }
  if (tipo === 'jogo' && id && indiceSaves().list.some(x => x.id === id)) { abrirSave(id); if (tela && S) go(tela); return }
  if (tipo === 'liga') { go('ligas'); return } // entrar na liga pede login e o servidor: começa pela lista
  go(FORA.includes(tipo) ? tipo : tipo === '' ? 'landing' : 'menu');
}

/** Liga o Voltar/Avançar do navegador. */
export function ligarRotas() {
  if (navegador() && typeof window !== 'undefined') window.addEventListener('popstate', seguirRota);
}
/** Esquece a última rota gravada (para os testes começarem do zero). */
export function zerarRotas() { ultima = null }
