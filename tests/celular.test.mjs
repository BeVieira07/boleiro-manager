import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarJogo, clubeDaSerie } from './jogo.mjs';

test('celular usa dados do clube e preserva leitura e resposta no save', () => {
  const j = carregarJogo({ boot:true });
  j.run(`newGame('${clubeDaSerie(j)}')`);
  assert.match(j.html(), /data-acao="abrirCelular"/);
  const id = j.run(`(() => {
    S.round = 5;
    const jogadores = userClub().players;
    for (const p of jogadores) p.jt = 5;
    jogadores[0].jt = 0;
    return jogadores[0].id;
  })()`);
  j.acao('abrirCelular|reserva-'+id);
  j.acao('responderCelular|reserva-'+id+'|1');
  const saveId = j.run('S.saveId');
  j.acao('voltarMenu');
  j.acao('abrirSave|'+saveId);
  const dados = j.run('tec().celular');
  assert.equal(dados.lidas['reserva-'+id], true);
  assert.match(dados.conversas['reserva-'+id].resposta, /banco/);
  j.acao('responderCelular|reserva-'+id+'|0');
  assert.deepEqual(j.run('tec().celular'), dados);
});
