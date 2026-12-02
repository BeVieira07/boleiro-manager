// LARGURA=360 node scripts/navegador.mjs http://localhost:3000/ tests/navegador/elenco-celular.js (#435)
(async () => {
  await import('/ui/main.mjs');
  const est = await import('/core/estado.mjs');
  const { DADOS_PADRAO } = await import('/core/dados-padrao.mjs');
  const { go } = await import('/ui/telas.mjs');
  est.usarEstado(est.criarJogo('c127', DADOS_PADRAO));
  go('elenco');
  await document.fonts.ready;
  const raiz = document.documentElement;
  const linhas = [...document.querySelectorAll('#corpoElenco tr')];
  const visivel = el => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const textos = [...document.querySelectorAll('#corpoElenco *')].filter(el => visivel(el) && [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
  const alvos = [...document.querySelectorAll('#corpoElenco button')].filter(visivel).map(b => b.getBoundingClientRect());
  const r = {
    jogadores: linhas.length,
    alturaMedia: Math.round(linhas.reduce((s, tr) => s + tr.getBoundingClientRect().height, 0) / linhas.length),
    larguraTabela: Math.round(document.querySelector('.tabela-elenco').getBoundingClientRect().width),
    fonteMinima: Math.min(...textos.map(el => parseFloat(getComputedStyle(el).fontSize))),
    menores: [...new Set(textos.filter(el => parseFloat(getComputedStyle(el).fontSize) < 12).map(el => el.className || el.tagName))].slice(0, 6),
    menorAlvo: alvos.length ? Math.round(Math.min(...alvos.map(a => Math.min(a.width, a.height)))) : null,
    rolagemPagina: raiz.scrollWidth - raiz.clientWidth,
  };
  // abrir a 1ª linha: as ações aparecem
  const botao = document.querySelector('#corpoElenco [data-acao^="detalharJogador|"]');
  if (botao && visivel(botao)) {
    botao.click();
    const tr = botao.closest('tr');
    r.aberta = { expandido: botao.getAttribute('aria-expanded'), altura: Math.round(tr.getBoundingClientRect().height),
      acoes: [...tr.querySelectorAll('.c-acoes button')].filter(visivel).map(b => b.textContent.trim()) };
  }
  return r;
})().catch(erro => ({ erros: [erro.stack] }))
