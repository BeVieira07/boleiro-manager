// LARGURA=1366 node scripts/navegador.mjs "http://localhost:3000/?mapa" tests/navegador/olheiros.js (#532)
// abre a janela dos olheiros na Base: ?loja (passo 1), ?mapa (mapa-múndi), ?europa (Europa com a Itália escolhida)
(async () => {
  await import('/ui/main.mjs');
  const est = await import('/core/estado.mjs');
  const { DADOS_PADRAO } = await import('/core/dados-padrao.mjs');
  const { go } = await import('/ui/telas.mjs');
  const o = await import('/ui/clube/olheiros.mjs');
  est.usarEstado(est.criarJogo('c127', DADOS_PADRAO));
  est.userClub().balance = 500;
  go('base');
  o.abrirOlheiros();
  const caso = location.search.slice(1) || 'loja';
  if (caso !== 'loja') { o.olhNivel(4); o.olhPasso('mapa') }
  if (caso === 'europa') { o.olhMapa('europa'); o.olhPais('Itália'); o.olhLiga('IT1') }
  await document.fonts.ready;
  await new Promise(r => setTimeout(r, 600));
  const box = document.getElementById('mbox'), img = box.querySelector('.olh-mapa img'), raiz = document.documentElement;
  const pinos = [...box.querySelectorAll('.olh-pino')].map(p => { const r = p.getBoundingClientRect(); return { t: p.textContent.trim(), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width) } });
  return { caso, botoes: box.querySelectorAll('button').length, mapaCarregou: img ? img.complete && img.naturalWidth > 0 : null,
    pinos, transbordaJanela: box.scrollWidth - box.clientWidth, rolagemPagina: raiz.scrollWidth - raiz.clientWidth,
    confirmar: box.querySelector('[data-acao="olhConfirmar"]')?.disabled ?? null };
})().catch(erro => ({ erros: [erro.stack] }));
