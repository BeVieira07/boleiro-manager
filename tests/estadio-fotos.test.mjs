import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo } from './jogo.mjs';

test('#563: foto do Commons só com caminho no formato do Commons; miniatura de 960 px nas grandes; crédito e página do arquivo', () => {
  const j = carregarJogo();
  assert.deepEqual(j.run("fotoCommons(['7/7b/Est%C3%A1dio.jpg', 'Fulano · CC BY-SA 4.0', 1])"), {
    foto: 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7b/Est%C3%A1dio.jpg/960px-Est%C3%A1dio.jpg',
    credito: 'Fulano · CC BY-SA 4.0', pagina: 'https://commons.wikimedia.org/wiki/File:Est%C3%A1dio.jpg' });
  assert.equal(j.run("fotoCommons(['7/7b/Pequena.jpg', 'CC0', 0]).foto"), 'https://upload.wikimedia.org/wikipedia/commons/7/7b/Pequena.jpg');
  for (const ruim of ["['../x.jpg', 'a', 0]", "['7/7b/a\"b.jpg', 'a', 0]", "['https://outro.site/x.jpg', 'a', 0]", 'undefined'])
    assert.equal(j.run(`fotoCommons(${ruim})`), null, ruim);
});

test('#563: a maioria dos clubes tem foto do Commons, todas válidas e com crédito', () => {
  const j = carregarJogo();
  const comFoto = j.run('Object.entries(ESTADIOS).filter(([, e]) => e[4]).map(([id]) => id)');
  assert.ok(comFoto.length >= 250, `${comFoto.length} clubes com foto do Commons`);
  assert.deepEqual(j.run('Object.entries(ESTADIOS).filter(([, e]) => e[4] && (!fotoCommons(e[4]) || !e[4][1])).map(([id]) => id)'), [], 'caminho válido e crédito');
  const brasil = j.run('DADOS_PADRAO.clubs.filter(c => ESTADIOS[c.id][4]).length');
  assert.ok(brasil >= 60, `${brasil} dos 80 clubes do Brasil`);
  const id = comFoto[0], e = j.run(`estadioDe({ id: '${id}' })`);
  assert.match(e.foto, /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//);
  assert.match(e.pagina, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
});

test('#563: o cartão do estádio mostra o crédito com link para o arquivo; foto da API, sem crédito', () => {
  const j = carregarJogo();
  const id = j.run('Object.keys(ESTADIOS).find(id => ESTADIOS[id][4])'), e = j.run(`estadioDe({ id: '${id}' })`);
  const html = j.run(`fotoEstadioHtml({ id: '${id}', name: 'Teste', color: '#123456' })`);
  assert.ok(html.includes(`<img src="${e.foto}"`));
  assert.match(html, /loading="lazy"/);
  assert.ok(html.includes(`<p class="estadio-credito">Foto: ${j.run(`esc(estadioDe({ id: '${id}' }).credito)`)} · <a href="${e.pagina}" target="_blank" rel="noopener">Commons</a></p>`), html);
  const entrada = j.run(`fotoEstadioHtml({ id: '${id}', name: 'Teste' }, undefined, { entrada: true })`);
  assert.ok(entrada.includes(`<img src="${e.foto}"`));
  assert.match(entrada, /fetchpriority="high" onload="[^"]*foto-carregada/);
  assert.doesNotMatch(entrada, /loading="lazy"|estadio-credito/);
  const api = j.run('Object.keys(ESTADIOS).find(id => !ESTADIOS[id][4] && ESTADIOS[id][3])');
  if (api) assert.doesNotMatch(j.run(`fotoEstadioHtml({ id: '${api}', name: 'Teste' })`), /estadio-credito/);
});

test('#568: toda foto do Commons tem largura e altura, e foto larga vem pela miniatura de 960 px (o original chega a 16 MB)', async () => {
  const { readFileSync } = await import('node:fs');
  const fotos = JSON.parse(readFileSync(new URL('../data/estadios-fotos.json', import.meta.url), 'utf8'));
  const semTamanho = Object.entries(fotos).filter(([, x]) => x.foto && !(x.foto.w > 0 && x.foto.h > 0)).map(([id]) => id);
  assert.deepEqual(semTamanho, [], 'foto sem largura ou altura em data/estadios-fotos.json');
  const j = carregarJogo();
  const originais = j.run('Object.entries(ESTADIOS).filter(([, e]) => e[4] && !e[4][2]).map(([id]) => id)');
  for (const id of originais) assert.ok(fotos[id]?.foto?.w <= 960, `${id}: original de ${fotos[id]?.foto?.w ?? '?'} px em vez da miniatura`);
});
