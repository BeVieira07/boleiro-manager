// LARGURA=390 node scripts/navegador.mjs http://localhost:3000/ tests/navegador/energia-ao-vivo.js (#516)
(async () => {
  await import('/ui/main.mjs');
  const est = await import('/core/estado.mjs');
  const { DADOS_PADRAO } = await import('/core/dados-padrao.mjs');
  const { go } = await import('/ui/telas.mjs');
  const motor = await import('/ui/temporada/motor.mjs');
  const vivo = await import('/ui/partida/aovivo.mjs');
  est.usarEstado(est.criarJogo('c127', DADOS_PADRAO));
  go('clube');
  motor.playRound();
  await new Promise(r => setTimeout(r, 2500));
  vivo.avPausar();
  await new Promise(r => setTimeout(r, 300));
  document.querySelector(".exp-reservas")?.scrollIntoView();
  await new Promise(r => setTimeout(r, 400));
  const janela = document.querySelector('.exp-janela');
  const raiz = document.documentElement;
  const caixa = el => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) } };
  return {
    janela: !!janela,
    barrasCampo: janela?.querySelectorAll('.carta .energia .barra').length,
    barrasBanco: janela?.querySelectorAll('.exp-reserva .energia .barra').length,
    textoAntigo: /Energia \d+<\/small>/.test(janela?.innerHTML || ''),
    barraCampo: janela && caixa(janela.querySelector('.carta .energia .barra')),
    barraBanco: janela?.querySelector('.exp-reserva .energia .barra') && caixa(janela.querySelector('.exp-reserva .energia .barra')),
    rolagemPagina: raiz.scrollWidth - raiz.clientWidth,
    rolagemJanela: janela ? janela.scrollWidth - janela.clientWidth : null,
  };
})().catch(erro => ({ erros: [erro.stack] }));
