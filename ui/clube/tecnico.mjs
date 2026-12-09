import { faixaReputacao } from '../../core/carreira.mjs';
import { DIVS, S, clubById, tec } from '../../core/estado.mjs';
import { esc } from '../../core/utils.mjs';
import { barra } from '../componentes.mjs';
import { icone } from '../icones.mjs';
import { crest } from '../partida/partida.mjs';
import { retratoTreinador } from '../visual-treinador.mjs';

const SAIDAS = { demitido: 'Demitido', pediu: 'Pediu demissão' };
const dataDaPassagem = ({ s, r }) => `${s} · ${r ? `após a ${r}ª rodada` : 'início da temporada'}`;

function clube(id, nome) {
  const c = clubById(id);
  return `<span class="club">${c ? crest(c) : ''}<span>${esc(nome ?? c?.name ?? 'Clube desconhecido')}</span></span>`;
}

function tituloPainel(id, simbolo, texto) {
  return `<h2 class="carreira-titulo" id="${id}">${icone(simbolo)}${texto}</h2>`;
}

function perfil(t) {
  const { rotulo, nivel } = faixaReputacao(t);
  return `<section class="card carreira-perfil" aria-labelledby="carreira-nome">
    <div class="carreira-identidade">
      <div class="carreira-retrato">${retratoTreinador(t.visual) || icone('pessoas', { tam: 48 })}</div>
      <div>
        ${S.nomeCarreira ? `<p class="carreira-save">${esc(S.nomeCarreira)}</p>` : ''}
        <h2 id="carreira-nome">${esc(t.nome)}</h2>
        ${t.nacionalidade ? `<p class="muted">Nacionalidade: ${esc(t.nacionalidade)}</p>` : ''}
        ${t.demitido ? '<button type="button" class="btn sec" data-acao="go|carreira">Ver propostas de clubes</button>' : `<div class="carreira-vinculo">${clube(t.clubId)}</div>`}
      </div>
    </div>
    <div class="carreira-reputacao" data-nivel="${nivel}"><p>Reputação <strong>${rotulo}</strong></p>${barra(nivel * 20)}</div>
  </section>`;
}

function resumo(titulos, passagens, temporadas) {
  const clubes = new Set(passagens.map(p => p.clube)).size;
  return `<dl class="carreira-resumo">
    <div><dt>${icone('trofeu')} Títulos</dt><dd>${titulos.length}</dd></div>
    <div><dt>${icone('escudo')} Clubes</dt><dd>${clubes}</dd></div>
    <div><dt>${icone('jogos')} Temporadas concluídas</dt><dd>${temporadas.length}</dd></div>
  </dl>`;
}

function salaDeTrofeus(titulos) {
  const grupos = new Map();
  for (const t of [...titulos].sort((a, b) => b.s - a.s)) {
    const id = `${t.comp}:${t.nome}`;
    if (!grupos.has(id)) grupos.set(id, []);
    grupos.get(id).push(t);
  }
  return `<section class="card carreira-painel carreira-conquistas" aria-labelledby="carreira-conquistas">
    ${tituloPainel('carreira-conquistas', 'trofeu', 'Sala de troféus')}
    ${grupos.size ? `<div class="carreira-trofeus">${[...grupos.values()].map(lista => `<div>
      <h3>${esc(lista[0].nome)}</h3>
      <ul>${lista.map(t => `<li>${clube(t.clube)} <span class="pill">${t.s}</span></li>`).join('')}</ul>
    </div>`).join('')}</div>` : '<p class="muted carreira-vazio">Nenhum título ainda.</p>'}
  </section>`;
}

function passagem(p) {
  const situacao = p.ate ? SAIDAS[p.saida] ?? 'Passagem encerrada' : 'Clube atual';
  return `<li class="carreira-passagem${p.ate ? '' : ' atual'}">
    <div class="carreira-passagem-topo">${clube(p.clube, p.nome)}<span class="carreira-situacao">${situacao}</span></div>
    <dl class="carreira-periodo">
      <div><dt>Início</dt><dd>${dataDaPassagem(p.de)}</dd></div>
      <div><dt>Fim</dt><dd>${p.ate ? dataDaPassagem(p.ate) : 'Em andamento'}</dd></div>
    </dl>
  </li>`;
}

function trajetoria(passagens) {
  return `<section class="card carreira-painel" aria-labelledby="carreira-passagens">
    ${tituloPainel('carreira-passagens', 'relogio', 'Passagens por clube')}
    ${passagens.length ? `<ol class="carreira-passagens">${[...passagens].reverse().map(passagem).join('')}</ol>`
      : '<p class="muted carreira-vazio">Nenhuma passagem registrada.</p>'}
  </section>`;
}

function temporada(t) {
  const cumpriu = t.pos <= t.alvo;
  const meta = icone(cumpriu ? 'ok' : 'fechar', { rotulo: cumpriu ? 'Meta cumprida' : 'Meta não cumprida' });
  return `<tr><th scope="row">${t.s}</th><td>${clube(t.clube, t.nome)}</td><td>${esc(DIVS[t.div] ?? '—')}</td><td class="carreira-posicao">${t.pos}º</td>
    <td><span class="club">${t.alvo}º ou melhor <span class="tag ${cumpriu ? 'ok' : 'erro'}">${meta}</span></span></td></tr>`;
}

function historico(temporadas) {
  return `<section class="card carreira-painel" aria-labelledby="carreira-temporadas">
    ${tituloPainel('carreira-temporadas', 'jogos', 'Temporadas')}
    ${temporadas.length ? `<div class="tw" tabindex="0" role="region" aria-labelledby="carreira-temporadas">
      <table class="carreira-tabela">
        <caption class="sr">Resultados por temporada</caption>
        <thead><tr><th scope="col">Ano</th><th scope="col">Clube</th><th scope="col">Série</th><th scope="col">Posição</th><th scope="col">Meta</th></tr></thead>
        <tbody>${[...temporadas].reverse().map(temporada).join('')}</tbody>
      </table>
    </div>` : '<p class="muted carreira-vazio">Nenhuma temporada encerrada ainda.</p>'}
  </section>`;
}

function base(revelacoes) {
  return `<section class="card carreira-painel" aria-labelledby="carreira-revelacoes">
    ${tituloPainel('carreira-revelacoes', 'pessoas', 'Revelações da base')}
    ${revelacoes.length ? `<ul class="carreira-base">${[...revelacoes].reverse().map(r => `<li>
      <div><strong>${esc(r.nome)}</strong><div class="carreira-base-clube muted">${clube(r.clube)} <span>${r.s}</span></div></div>
      <div class="carreira-ovr"><span>Overall</span><strong>${r.ovr}</strong></div>
    </li>`).join('')}</ul>` : '<p class="muted carreira-vazio">Nenhuma revelação da base registrada.</p>'}
  </section>`;
}

export function vTecnico() {
  const t = tec();
  const { titulos = [], passagens = [], temporadas = [], revelacoes = [] } = t.carreira ?? {};
  return `<div class="carreira-pagina">
    ${perfil(t)}
    ${resumo(titulos, passagens, temporadas)}
    <div class="carreira-grid">
      ${trajetoria(passagens)}
      ${salaDeTrofeus(titulos)}
      ${historico(temporadas)}
      ${base(revelacoes)}
    </div>
  </div>`;
}
