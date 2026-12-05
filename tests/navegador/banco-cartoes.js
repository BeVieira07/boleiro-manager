// LARGURA=390 [VIVO=1] node scripts/navegador.mjs http://localhost:3000/ tests/navegador/banco-cartoes.js (#519)
// mede a grade do banco na Escalação; com VIVO no endereço (?vivo), abre a pausa do jogo ao vivo
(async () => {
  await import('/ui/main.mjs');
  const est = await import('/core/estado.mjs');
  const { DADOS_PADRAO } = await import('/core/dados-padrao.mjs');
  const { go } = await import('/ui/telas.mjs');
  est.usarEstado(est.criarJogo('c127', DADOS_PADRAO));
  const vivo = location.search.includes('vivo');
  if (vivo) {
    go('clube');
    (await import('/ui/temporada/motor.mjs')).playRound();
    await new Promise(r => setTimeout(r, 2500));
    (await import('/ui/partida/aovivo.mjs')).avPausar();
    await new Promise(r => setTimeout(r, 300));
    document.querySelector('.exp-reservas')?.scrollIntoView();
  } else {
    go('escalacao');
    document.querySelector('.banco-cartoes')?.scrollIntoView();
  }
  await document.fonts.ready;
  await new Promise(r => setTimeout(r, 300));
  const cartoes = [...document.querySelectorAll('.cartao-banco')];
  const raiz = document.documentElement, caixa = el => el.getBoundingClientRect();
  const colunas = new Set(cartoes.map(c => Math.round(caixa(c).left))).size;
  return {
    cartoes: cartoes.length,
    colunas,
    menorCartao: cartoes.length ? Math.round(Math.min(...cartoes.map(c => Math.min(caixa(c).width, caixa(c).height)))) : null,
    transborda: cartoes.filter(c => c.scrollWidth > c.clientWidth + 1).length,
    sugeridas: !!document.querySelector('[data-acao="trocasSugeridasTela"],[data-acao="avExpSugeridas"]'),
    rolagemPagina: raiz.scrollWidth - raiz.clientWidth,
  };
})().catch(erro => ({ erros: [erro.stack] }));
