/* ================= configurações (#106) =================
   Preferências deste navegador (localStorage), por aparelho, para todos os saves. Nada disso é regra do jogo: só muda
   como ele é mostrado, então não vai para o save nem para a liga. */
import { S, divOf, rodadasDaDivisao, table, userClub } from '../../core/estado.mjs';
import { esc } from '../../core/utils.mjs';
import { render } from '../telas.mjs';
import { store } from '../utils.mjs';

export const PREFS_KEY = 'boleiro_prefs';
// milissegundos por minuto de jogo ao vivo
export const VELOCIDADES = { lenta: 600, normal: 300, rapida: 120 }; // #407: um jogo de 93 minutos leva ~1 min, ~30 s e ~11 s
export const CATEGORIAS = { mercado: 'Mercado e contratos', lesoes: 'Lesões e suspensões', base: 'Categorias de base', forma: 'Forma dos jogadores', diretoria: 'Diretoria e finanças', outros: 'Outras (campeonato, aposentadorias…)' };
const PADRAO = { velocidade: 'normal', aoVivo: 'sempre', mapa: true, animacoes: true, penaltisInterativos: true, som: true, volume: 70, confirmar: true, noticias: Object.fromEntries(Object.keys(CATEGORIAS).map(k => [k, true])) };

export function prefs() {
  const p = store.get(PREFS_KEY) || {};
  return { ...PADRAO, ...p, noticias: { ...PADRAO.noticias, ...(p.noticias || {}) } };
}
/** data-mudar="mudarPref|chave" (ou "noticias.categoria"): select manda o valor, caixa de marcar manda o checked. */
export function mudarPref(chave, valor, ev) {
  const p = prefs(), alvo = ev && ev.target, v = alvo && alvo.type === 'checkbox' ? !!alvo.checked : valor;
  const [a, b] = String(chave).split('.');
  if (b) { if (b in CATEGORIAS) p[a][b] = v } else if (a in PADRAO) p[a] = v;
  store.set(PREFS_KEY, p);
  render();
}

/** Jogo decisivo: contra um dos 4 primeiros da tabela da sua série, ou nas 5 últimas rodadas. */
export function jogoDecisivo(g, rodada = S.round) {
  if (g.copa || g.playoff) return true;
  const uc = userClub(), adv = g.h === uc.id ? g.a : g.h, pos = table(divOf(uc)).findIndex(x => x.id === adv);
  return (pos >= 0 && pos < 4) || rodada > rodadasDaDivisao(divOf(uc)) - 5;
}
export function verAoVivo(g, rodada) { const v = prefs().aoVivo; return v === 'sempre' || (v === 'decisivos' && jogoDecisivo(g, rodada)) }

/** Categoria de uma notícia, pelo texto (as notícias são só texto). */
export function categoriaNoticia(t) {
  if (/lesionou|expuls|suspens/i.test(t)) return 'lesoes';
  if (/da base|na base|à base|base e foi/i.test(t)) return 'base';
  if (/grande fase|má fase/i.test(t)) return 'forma';
  if (/diretoria|demitiu|caixa negativo/i.test(t)) return 'diretoria';
  if (/vendid|contratad|recusou|emprest|proposta|ofereceu|opção de compra|negócio|contrato|renovou|voltou ao/i.test(t)) return 'mercado';
  return 'outros';
}
export const noticiaVisivel = n => prefs().noticias[categoriaNoticia(n.t)] !== false;

export function vConfig() {
  const p = prefs(), opcoes = (lista, atual) => lista.map(([v, r]) => `<option value="${v}"${v === atual ? ' selected' : ''}>${r}</option>`).join('');
  const marca = (chave, rotulo, ligado) => `<label class="opcao"><input type="checkbox" data-mudar="mudarPref|${chave}"${ligado ? ' checked' : ''}>${esc(rotulo)}</label>`;
  return `${S ? '' : '<h1>Configurações</h1>'}<div class="config">
  <section class="card"><h2 class="t3">Jogo ao vivo</h2>
   <div class="config-campo"><label for="cfgVelocidade">Velocidade</label>
    <select id="cfgVelocidade" data-mudar="mudarPref|velocidade">${opcoes([['lenta', 'Lenta (cerca de 1 min por jogo)'], ['normal', 'Normal (cerca de 30 s por jogo)'], ['rapida', 'Rápida (cerca de 10 s por jogo)']], p.velocidade)}</select></div>
   <div class="config-campo"><label for="cfgAoVivo">Ver os jogos do seu clube ao vivo</label>
    <select id="cfgAoVivo" data-mudar="mudarPref|aoVivo">${opcoes([['sempre', 'Sempre'], ['decisivos', 'Só os decisivos'], ['nunca', 'Nunca (direto para o resultado)']], p.aoVivo)}</select>
    <p class="muted">Decisivos: Copa do Brasil, jogos contra um dos 4 primeiros ou nas 5 últimas rodadas. Vale também para o replay da liga.</p></div>
   ${marca('mapa', 'Mostrar o mini campo com a bola', p.mapa)}
   ${marca('animacoes', 'Animações: entrada no estádio, comemoração de gol, torcida festejando e o celular tremendo (e vibrando) com mensagem nova', p.animacoes)}
   <p class="muted">O "reduzir movimento" do sistema também desliga as animações.</p>
   ${marca('penaltisInterativos', 'Disputa de pênaltis interativa: você escolhe o batedor e o canto das cobranças do seu time (#293)', p.penaltisInterativos)}
   <p class="muted">Desligada, a disputa é automática. Na liga online ela é sempre automática.</p>
  </section>
  <section class="card"><h2 class="t3">Som</h2>
   ${marca('som', 'Sons da partida ao vivo: apitos, gols, expulsões e pênaltis', p.som)}
   <div class="config-campo"><label for="cfgVolume">Volume</label>
    <input id="cfgVolume" type="range" min="0" max="100" step="5" value="${Number(p.volume) || 0}" data-mudar="mudarVolume"${p.som ? '' : ' disabled'}>
    <output for="cfgVolume">${Number(p.volume) || 0}%</output></div>
   <p class="muted">Ao soltar o controle toca um apito de amostra. No jogo ao vivo, o botão de som liga e desliga na hora.</p>
  </section>
  <section class="card"><h2 class="t3">Confirmações</h2>
   ${marca('confirmar', 'Pedir confirmação na venda rápida, e na venda de jovens da base', p.confirmar)}
   <p class="muted">Excluir um jogo salvo sempre pede confirmação.</p>
  </section>
  <section class="card"><h2 class="t3">Notícias no Painel do clube</h2>
   <fieldset class="config-grupo"><legend class="sr">Categorias de notícias que aparecem</legend>
    ${Object.entries(CATEGORIAS).map(([k, r]) => marca('noticias.' + k, r, p.noticias[k])).join('')}</fieldset>
  </section>
  <p class="muted">As configurações ficam neste navegador e valem para todos os seus jogos.</p></div>`;
}
