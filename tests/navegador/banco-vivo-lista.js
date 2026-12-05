// LARGURA=1366 node scripts/navegador.mjs http://localhost:3000/ tests/navegador/banco-vivo-lista.js (#524)
// abre a pausa do jogo ao vivo e mede se os reservas cabem na lista sem rolar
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
  const lista = document.querySelector('.exp-reservas'), linhas = [...lista.querySelectorAll('.cartao-banco')];
  lista.scrollIntoView({ block: 'end' });
  await new Promise(r => setTimeout(r, 200));
  const alturas = linhas.map(l => l.getBoundingClientRect().height), raiz = document.documentElement;
  return {
    reservas: linhas.length,
    rolaNaLista: lista.scrollHeight - lista.clientHeight,
    alturaLista: Math.round(lista.getBoundingClientRect().height),
    menorLinha: Math.round(Math.min(...alturas)), maiorLinha: Math.round(Math.max(...alturas)),
    transborda: linhas.filter(l => l.scrollWidth > l.clientWidth + 1).length,
    rolagemPagina: raiz.scrollWidth - raiz.clientWidth,
  };
})().catch(erro => ({ erros: [erro.stack] }));
