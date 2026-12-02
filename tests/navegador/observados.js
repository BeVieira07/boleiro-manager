// LARGURA=390 node scripts/navegador.mjs http://localhost:3000/ tests/navegador/observados.js (#419)
(async () => {
  await import('/ui/main.mjs');
  const est = await import('/core/estado.mjs');
  const { DADOS_PADRAO } = await import('/core/dados-padrao.mjs');
  const { ui } = await import('/ui/estado.mjs');
  const { go } = await import('/ui/telas.mjs');
  const { alternarObservado } = await import('/ui/clube/mercado.mjs');

  est.usarEstado(est.criarJogo('c127', DADOS_PADRAO));
  est.S.saveId = 'teste-observados';
  const alvos = Object.values(est.P).filter(p => p.clubId !== 'c127').slice(0, 3);
  for (const p of alvos) alternarObservado(p.id);
  ui.mf.aba = 'observados';
  go('mercado');
  await document.fonts.ready;
  const raiz = document.documentElement, tabela = document.querySelector('.figma-mercado .tabela-rolavel');
  const aba = document.querySelector('[data-acao="filtrarMercado|aba|observados"]');
  const botoes = [...document.querySelectorAll('#corpoMercado .observar-jogador')];
  return {
    linhas: document.querySelectorAll('#corpoMercado tr').length,
    contagemAba: aba?.querySelector('.n')?.textContent,
    marcados: botoes.filter(b => b.getAttribute('aria-pressed') === 'true').length,
    rolagemPagina: raiz.scrollWidth - raiz.clientWidth,
    abasCabem: [...document.querySelectorAll('.mer-aba')].every(b => b.getBoundingClientRect().right <= raiz.clientWidth + 1),
    tabelaRola: tabela ? tabela.scrollWidth - tabela.clientWidth : null,
  };
})().catch(erro => ({ erros: [erro.stack] }))
