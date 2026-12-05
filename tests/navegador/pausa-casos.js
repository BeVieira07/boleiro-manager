// LARGURA=1280 ALTURA=720 node scripts/navegador.mjs "http://localhost:3000/?expulsao" tests/navegador/pausa-casos.js (#526)
// casos: ?pausa, ?trocas (3 trocas no rascunho), ?expulsao (dois expulsos); mede se a janela rola
(async () => {
  await import('/ui/main.mjs');
  const est = await import('/core/estado.mjs');
  const { DADOS_PADRAO } = await import('/core/dados-padrao.mjs');
  const { go } = await import('/ui/telas.mjs');
  const { ui } = await import('/ui/estado.mjs');
  const exp = await import('/ui/partida/expulsao.mjs');
  est.usarEstado(est.criarJogo('c127', DADOS_PADRAO));
  go('clube');
  (await import('/ui/temporada/motor.mjs')).playRound();
  await new Promise(r => setTimeout(r, 2500));
  (await import('/ui/partida/aovivo.mjs')).avPausar();
  await new Promise(r => setTimeout(r, 300));
  const caso = location.search.slice(1);
  if (caso === 'trocas') for (let k = 0; k < 3; k++) {
    const sai = document.querySelectorAll('.exp-janela .campo [data-acao^="avExpSair|"]')[3 + k].dataset.acao.split('|')[1];
    exp.avExpSair(sai);
    exp.avExpEntrar(document.querySelector('.exp-reservas [data-acao^="avExpEntrar|"]').dataset.acao.split('|')[1]);
  }
  if (caso === 'expulsao') {
    const v = ui.vivo; v.expulsao = exp.novoAvisoExpulsao(v, [{ name: 'Fulano de Tal', segundo: true }, { name: 'Beltrano Silva' }]);
    exp.mostrarJanelaExpulsao(v, () => {});
  }
  await document.fonts.ready; await new Promise(r => setTimeout(r, 400));
  const c = document.querySelector('.exp-conteudo');
  return { caso, tela: `${innerWidth}x${innerHeight}`, rolaConteudo: c.scrollHeight - c.clientHeight,
    reservas: document.querySelectorAll('.exp-reservas .cartao-banco').length, msg: document.getElementById('exp-mensagem')?.textContent,
    cab: Math.round(document.querySelector('.exp-cab').getBoundingClientRect().height) };
})().catch(erro => ({ erros: [erro.stack] }));
