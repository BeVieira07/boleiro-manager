/* ================= categorias de base e potencial na tela (#50) ================= */
import { BASE_IDADE_MAX, BASE_MAX, elencoMax, NIVEIS_BASE, REGIAO_FORA_NIVEL, REGIOES_BASE, custoProximoNivel, assinarContratoBase, custoRegiao, escolherFocoBase, escolherRegiaoBase, FOCOS_BASE, focoPermitido, faixaPot, investirBase, manutencaoBase, nivelBase, promoverDaBase, regiaoBase, valorVendaBase, venderDaBase } from '../../core/base.mjs';
import { S, clubById, userClub } from '../../core/estado.mjs';
import { esc, money } from '../../core/utils.mjs';
import { confirmar } from '../avisos.mjs';
import { chip, ovrChip, stat } from '../componentes.mjs';
import { ui } from '../estado.mjs';
import { mercadoLiga } from '../liga/ligajogo.mjs';
import { feito } from './mercado.mjs';
import { chipsGrupo, filtrar } from './jogadores.mjs';
import { posTag } from './posicoes.mjs';
import { rodarBtn } from './emprestimos.mjs';
import { render } from '../telas.mjs';
import { secaoOlheiros, secaoRelatorio } from './olheiros.mjs';

/** Potencial como faixa de 1 a 5 estrelas (o número não aparece). */
export function potTag(p) {
  const [lo, hi] = faixaPot(p), n = lo; // #492: na base, enquanto não revelado, é uma faixa
  if (lo < hi) return `<span class="estrelas" aria-hidden="true" title="Potencial estimado">${'★'.repeat(lo)}<span class="incerta">${'★'.repeat(hi - lo)}</span><span class="apagada">${'★'.repeat(5 - hi)}</span></span><span class="sr">Potencial estimado: de ${lo} a ${hi} estrelas</span>`;
  return `<span class="estrelas" aria-hidden="true">${'★'.repeat(n)}<span class="apagada">${'★'.repeat(5 - n)}</span></span><span class="sr">Potencial: ${n} de 5 estrelas</span>`;
}

// selos do cartão: joia (5 estrelas), promissor (4) e último ano (dispensado na virada)
function selos(p) {
  const n = faixaPot(p)[0], L = []; // #492: só o que o técnico já sabe
  if (n === 5) L.push('<span class="tag aviso">Joia</span>');
  else if (n === 4) L.push('<span class="tag ok">Promissor</span>');
  if (p.age >= BASE_IDADE_MAX) L.push('<span class="tag erro">Último ano</span>');
  if (p.salarioPro) L.push('<span class="tag info">Profissional</span>'); // #499
  return L.join('');
}
const permanencia = p => p.age >= BASE_IDADE_MAX ? 'Sai da base na virada' : `Pode ficar até ${S.season + BASE_IDADE_MAX - p.age}`;

// #499: pedido do primeiro contrato profissional
function pedido(p) {
  if (!p.pedido) return '';
  return `<div class="base-pedido"><span>Pede contrato: <b>${money(p.pedido.salario)}</b> por rodada, até a rodada ${p.pedido.ate.r}</span>
    <button type="button" class="btn sm" data-acao="assinarNaBase|${esc(p.id)}" aria-label="Assinar contrato de ${esc(p.name)}">Assinar</button></div>`;
}
export function assinarNaBase(id) {
  if (ui.liga) return mercadoLiga({ tipo: 'assinarBase', pid: id });
  const r = assinarContratoBase(id); feito(r, r.msg);
}
// #493: foco de treino (da posição: cresce mais; de outra: cresce menos e pode trocar de posição)
function treino(p) {
  const id = esc(p.id), dica = f => FOCOS_BASE[f].pos === p.pos ? ' (cresce mais)' : ' (pode mudar de posição)';
  const ops = Object.keys(FOCOS_BASE).filter(f => focoPermitido(p, f)).map(f => `<option value="${f}"${p.foco === f ? ' selected' : ''}>${esc(FOCOS_BASE[f].nome)}${dica(f)}</option>`);
  return `<label class="base-treino"><span class="muted">Treino</span><select data-mudar="focoNaBase|${id}" aria-label="Foco de treino de ${esc(p.name)}"><option value="">Sem foco</option>${ops.join('')}</select></label>`;
}
export function focoNaBase(id, foco) {
  if (ui.liga) return mercadoLiga({ tipo: 'focoBase', pid: id, foco });
  const r = escolherFocoBase(id, foco); feito(r, r.msg);
}

function jovem(p, cheio) {
  const nome = esc(p.name), id = esc(p.id), n = faixaPot(p)[0];
  return `<li class="base-card${n === 5 ? ' joia' : ''}">
    <div class="base-card-topo">${posTag(p)} <b>${nome}</b><span class="base-selos">${selos(p)}</span></div>
    <div class="base-card-meio">
      <div class="base-ovr"><span class="muted">Overall</span>${ovrChip(p.ovr)}</div>
      <div class="base-pot"><span class="muted">Potencial</span>${potTag(p)}</div>
    </div>
    <p class="base-card-info muted">${p.age} anos · ${permanencia(p)} · ${money(p.value)}</p>
    ${pedido(p)}
    ${treino(p)}
    <div class="acoes">
      <button type="button" class="btn sm" data-acao="promoverBase|${id}" aria-label="Promover ${nome} ao elenco"${cheio ? ` disabled title="Elenco principal cheio (${elencoMax(userClub())})"` : ''}>Promover</button>
      <button type="button" class="btn sec sm" data-acao="venderBase|${id}" aria-label="Vender ${nome}">Vender</button>
      ${rodarBtn(p)}
    </div>
  </li>`;
}

const ORDENS = [['pot', 'Potencial'], ['ovr', 'Overall'], ['idade', 'Idade']];
export function vBase() {
  const uc = userClub(), todos = uc.base || [], f = ui.bf, max = elencoMax(uc), cheio = uc.players.length >= max;
  const base = filtrar(todos, f), proxima = S.season + 1;
  const joias = todos.filter(p => faixaPot(p)[0] >= 4).length, ultimo = todos.filter(p => p.age >= BASE_IDADE_MAX).length;
  return `<div class="figma-base">
    <div class="stats">
      ${stat({ rotulo: 'Jovens na base', valor: todos.length, unid: `de ${BASE_MAX}`, pct: todos.length / BASE_MAX * 100 })}
      ${stat({ rotulo: 'Promissores', valor: joias, sub: '4 ou 5 estrelas de potencial' })}
      ${stat({ rotulo: 'No último ano', valor: ultimo, sub: ultimo ? 'Promova ou venda antes da virada' : 'Ninguém sai na virada', cor: ultimo ? 'var(--perigo-claro)' : '' })}
      ${stat({ rotulo: 'Elenco principal', valor: uc.players.length, unid: `de ${max}`, sub: cheio ? 'Cheio: venda alguém para promover' : `${max - uc.players.length} vagas para promover` })}
    </div>
    ${investimento(uc)}
    ${secaoOlheiros(uc)}${secaoRelatorio(uc)}
    <section class="card" aria-labelledby="titulo-base">
      <header class="card-topo"><h2 class="t3" id="titulo-base" tabindex="-1">Jovens da base</h2>
        <span class="muted">Sub-${BASE_IDADE_MAX} · novos jovens em ${proxima}</span></header>
      ${todos.length ? `<div class="filtros">${chipsGrupo(todos, f, 'filtrarBase')}
        <div class="chips" role="group" aria-label="Ordenar"><span class="muted">Ordenar</span>${ORDENS.map(([k, r]) => chip(r, `filtrarBase|ord|${k}`, f.ord === k)).join('')}</div></div>
      ${base.length ? `<ul class="base-lista" role="list">${base.map(p => jovem(p, cheio)).join('')}</ul>` : '<p class="muted">Nenhum jovem nessa posição.</p>'}`
        : `<p class="muted">Nenhum jovem na base agora. Novos jovens chegam no início da temporada ${proxima}.</p>`}
    </section>
    <p class="muted nota">Jovens da base ficam fora da folha salarial, menos os que assinaram contrato profissional. Quem passa dos ${BASE_IDADE_MAX} anos sem ser promovido é dispensado.</p>
  </div>`;
}

/** Filtro da base: posição ou ordem (sempre da maior para a menor). */
export function filtrarBase(campo, valor) {
  ui.bf[campo] = valor; if (campo === 'ord') ui.bf.dir = -1;
  render();
}

/* ---------- investimento nas categorias de base (#490) ---------- */
const efeitos = (c, n) => {
  const x = NIVEIS_BASE[n - 1];
  return [['Jovens por ano', x.novos], ['Chance de craque', `${Math.round(x.craque * 100)}%`], ['Potencial', x.pot ? `+${x.pot}` : 'Normal'],
    ['Crescimento por ano', `+${x.cresce[0]} a ${x.cresce[1]}`], ['Manutenção', x.manut ? `${money(manutencaoBase(c, n))}/ano` : 'Sem custo']];
};
function investimento(c) {
  const n = nivelBase(c), max = NIVEIS_BASE.length, custo = custoProximoNivel(c), agora = efeitos(c, n), depois = n < max ? efeitos(c, n + 1) : null;
  return `<section class="card base-nivel" aria-labelledby="titulo-nivel">
    <header class="card-topo"><h2 class="t3" id="titulo-nivel">Categorias de base</h2>
      <span class="base-pips" role="img" aria-label="Nível ${n} de ${max}">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}<b>Nível ${n}</b></span></header>
    <div class="tw"><table><thead><tr><th scope="col">Efeito</th><th scope="col">Agora</th>${depois ? `<th scope="col">Nível ${n + 1}</th>` : ''}</tr></thead>
      <tbody>${agora.map(([k, v], i) => `<tr><td class="muted">${k}</td><td>${v}</td>${depois ? `<td${depois[i][1] !== v ? ' class="melhora"' : ''}>${depois[i][1]}</td>` : ''}</tr>`).join('')}</tbody></table></div>
    ${depois ? `<div class="acoes"><button type="button" class="btn" data-acao="investirNaBase"${c.balance < custo ? ` disabled title="Caixa insuficiente"` : ''}>Investir ${money(custo)}</button>
      <span class="muted">Caixa: ${money(c.balance)}</span></div>` : '<p class="muted">Base no nível máximo.</p>'}
    ${regiao(c)}
  </section>`;
}
// #491: de onde vêm os jovens da academia (os olheiros contratados, #532, são outra fonte)
function regiao(c) {
  const atual = regiaoBase(c), trocou = c.baseRegiaoEm === S.season, n = nivelBase(c);
  const botao = ([id, rg]) => {
    const on = rg === atual, bloq = !on && (trocou || (rg.fora && n < REGIAO_FORA_NIVEL));
    const motivo = trocou ? 'Já mudou nesta temporada' : `Só com a base no nível ${REGIAO_FORA_NIVEL}`;
    return `<button type="button" class="chip${on ? ' on' : ''}" aria-pressed="${on}" data-acao="regiaoNaBase|${id}"${bloq ? ` disabled title="${motivo}"` : ''}>${esc(rg.nome)}</button>`;
  };
  return `<div class="base-regiao"><h3 class="t3">Região da academia</h3>
    <p class="muted">A academia capta jovens em <b>${esc(atual.nome)}</b>: ${esc(atual.desc.toLowerCase())}. Vale para os jovens da próxima virada.${trocou ? ' Já mudou nesta temporada.' : ''}</p>
    <div class="chips" role="group" aria-label="Região da academia">${Object.entries(REGIOES_BASE).map(botao).join('')}</div></div>`;
}
export function regiaoNaBase(id) {
  const c = userClub(), rg = REGIOES_BASE[id]; if (!rg || regiaoBase(c) === rg) return;
  confirmar({ titulo: `Buscar jovens em ${rg.nome}?`, texto: `${rg.desc}. Custa ${money(custoRegiao(c, id))} e só dá para mudar uma vez por temporada.`, ok: 'Mudar' }, () => {
    if (ui.liga) return mercadoLiga({ tipo: 'regiaoBase', regiao: id });
    const r = escolherRegiaoBase(id); feito(r, r.msg);
  });
}
export function investirNaBase() {
  const c = userClub(), custo = custoProximoNivel(c); if (custo == null) return;
  confirmar({ titulo: `Investir ${money(custo)} na base?`, texto: `A base sobe para o nível ${nivelBase(c) + 1}. A manutenção passa a ${money(manutencaoBase(c, nivelBase(c) + 1))} por temporada, cobrada na virada.`, ok: 'Investir' }, () => {
    if (ui.liga) return mercadoLiga({ tipo: 'investirBase' });
    const r = investirBase(); feito(r, r.msg);
  });
}

export function promoverBase(id) {
  if (ui.liga) return mercadoLiga({ tipo: 'promoverBase', pid: id });
  const r = promoverDaBase(id); feito(r, r.msg);
}
export function venderBase(id) {
  const p = (userClub().base || []).find(x => x.id === id); if (!p) return;
  confirmar({ dispensavel: true, titulo: `Vender ${p.name}?`, texto: `Ele sai da base por ${money(valorVendaBase(p))}, metade do valor de mercado. A venda não pode ser desfeita.`, ok: 'Vender', perigo: true }, () => {
    if (ui.liga) return mercadoLiga({ tipo: 'venderBase', pid: id });
    const r = venderDaBase(id); feito(r, r.msg);
  });
}

/** #496: selo do jogador formado na base: "Cria da casa" no clube que o formou, "Formado no X" fora dele. */
export function criaTag(p) {
  if (!p.formadoEm) return '';
  if (p.formadoEm === p.clubId) return ' <span class="tag ok" title="Formado nas categorias de base do clube">Cria da casa</span>';
  const c = clubById(p.formadoEm);
  return c ? ` <span class="tag" title="Formado nas categorias de base do ${esc(c.name)}">Formado no ${esc(c.name)}</span>` : '';
}
