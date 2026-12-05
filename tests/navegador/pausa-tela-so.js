// LARGURA=1366 ALTURA=768 node scripts/navegador.mjs http://localhost:3000/ tests/navegador/pausa-tela-so.js (#526)
// abre a pausa do jogo ao vivo e mede se a janela inteira cabe na tela, sem rolar
(async () => {
  await import('/ui/main.mjs');
  const est = await import('/core/estado.mjs');
  const { DADOS_PADRAO } = await import('/core/dados-padrao.mjs');
  const { go } = await import('/ui/telas.mjs');
  est.usarEstado(est.criarJogo('c127', DADOS_PADRAO));
  go('clube');
  (await import('/ui/temporada/motor.mjs')).playRound();
  await new Promise(r => setTimeout(r, 2500));
  (await import('/ui/partida/aovivo.mjs')).avPausar();
  await document.fonts.ready;
  await new Promise(r => setTimeout(r, 400));
  const janela = document.querySelector('.exp-janela'), conteudo = document.querySelector('.exp-conteudo');
  const alt = s => Math.round(document.querySelector(s)?.getBoundingClientRect().height ?? 0);
  return {
    tela: `${innerWidth}x${innerHeight}`,
    janela: alt('.exp-janela'), cab: alt('.exp-cab'), tatica: alt('.exp-tatica'), grade: alt('.exp-grade'), campo: alt('.exp-janela .campo'), lista: alt('.exp-reservas'), rodape: alt('.exp-rodape'),
    rolaConteudo: conteudo.scrollHeight - conteudo.clientHeight,
    rolaLista: (l => l.scrollHeight - l.clientHeight)(document.querySelector('.exp-reservas')),
    reservas: document.querySelectorAll('.exp-reservas .cartao-banco').length,
  };
})().catch(erro => ({ erros: [erro.stack] }));
