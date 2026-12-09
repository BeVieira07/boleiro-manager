# Front do Boleiro Manager

As telas usam o tema escuro da maquete e geram HTML em `ui/*.mjs`, sem etapa de build. Os tokens e componentes comuns ficam em `css/style.css`, o campo da Escalação em `css/escalacao.css` e o acento do clube em `css/tema.css`. Em `css/clube.css` ficam o cabeçalho do Painel, as fotos e os atributos nas listas do Elenco e do Mercado e os cartões da Escolha de clube. O estádio e o público usam `css/estadio.css` (#550).

## Tokens (`:root` em `css/style.css`)

| Grupo | Tokens | Uso |
|---|---|---|
| Fundos | `--bg`, `--lateral`, `--painel`, `--painel2`, `--painel3` | página, menu lateral, cartões, campos e linhas internas, cabeçalho de tabela |
| Linhas | `--linha`, `--linha2` | bordas de cartão e divisórias de tabela |
| Texto | `--texto`, `--texto2`, `--muted` | principal, secundário, apoio |
| Clube (#541) | `--acento`, `--acento-texto`, `--acento-claro`, `--acento-esc`, `--acento-fundo` (em `css/tema.css`) | ação principal (`.btn`, Jogar rodada), item ativo do menu e das abas, chip marcado, o seu clube e o seu jogo nas listas, faixa e fundo do topo. No jogo, `aplicarTema` (`ui/tema.mjs`) troca pelos tokens da cor do clube do técnico; fora dele, o verde do Boleiro |
| Bom | `--verde` (+ `--verde-esc`, `--verde-claro`, `--tinta-verde`) | vitória, ok, overall alto, valores positivos (não muda com o clube) |
| Destaque | `--ouro` (+ `-esc`, `-borda`, `-claro`) | títulos de seção, seleção, avisos |
| Perigo | `--perigo` (texto) e `--perigo-forte` (fundo de botão), `-esc`, `-borda`, `-claro` | erros, rebaixamento, lesão |
| Informação | `--info` | zona de classificação, notas |
| Neutro | `--neutro` | empate, estados sem cor |
| Posição | `--pos-g/d/m/a` e `--pos-*-t` | sigla da posição por grupo (fundo e texto) |
| Forma | `--r-sm` 8, `--r` 12, `--r-lg` 16, `--r-pill`; `--sombra` | cantos e sombra de modal |
| Espaço | `--e1` 4 … `--e6` 28 px | espaçamentos |
| Fontes | `--f-titulo` Barlow Condensed, `--f-texto` Inter | títulos e números grandes; texto |
| Foco | `--foco` | anel de foco dourado (`:focus-visible`) |

Os nomes antigos (`--panel`, `--accent`, `--danger`…) apontam para os novos e servem só para estilos antigos ainda inline.

**Tema do clube (#541):** `temaDoClube(cor)` calcula os tokens de acento: clube preto, branco ou cinza usa prata; cor escura é clareada (pela luminosidade, mantendo o tom) até aparecer no fundo; o texto do botão é branco ou quase preto, o que passar 4,5:1. `tests/tema.test.mjs` confere todos os clubes do Brasil, das copas e da Europa. A cor vem de `c.color`; nos estrangeiros, do escudo (`node scripts/cores-escudos.mjs` grava `data/cores-escudos.json`, com correções à mão em `data/cores-manual.json`, e `npm run dados:padrao` aplica). Botão de perda (`.btn.perigo`) é de contorno, para não confundir com o botão principal num clube vermelho. Os fundos (`--bg`, `--painel`…) são neutros; se mudarem, atualize `FUNDOS` em `ui/tema.mjs`.

**Contraste:** todo par de texto e fundo usado passa 4,5:1. O teste `tests/contraste.test.mjs` lê os tokens deste arquivo e confere a lista de pares; ao criar um par novo, acrescente-o lá. Cores que precisam ser distinguidas (vitória, empate e derrota; ok e erro) diferem também na luminosidade, não só no tom, e têm texto ou ícone junto.

## Componentes

| Classe | Como usar |
|---|---|
| `.card` | cartão com borda e cantos de 16 px. `.card.destaque` tem fundo em degradê (próximo jogo); `.card.tabela-card` não tem padding, para tabelas encostarem na borda. `.card-topo` alinha título e ações. |
| `.btn` | botão primário (verde). `.sec` secundário, `.perigo` (ou `.red`) para perda, `.fantasma` sem fundo, `.icone-so` só com ícone (precisa de `aria-label`). Tamanhos `.sm` e `.big`. |
| `.chip` | opção ou filtro; `.on` ou `aria-pressed="true"` marca o ativo. Agrupe em `.chips` com `role="group"` e `aria-label`. JS: `chip(rotulo, acao, on)` em `ui/componentes.mjs`. |
| `.pill` | informação curta, sem clique. |
| `.tag` | status: `.ok`, `.aviso`, `.erro`, `.info`. JS: `tag(texto, tipo)`. Aposentadoria (#418): `.tag.aviso` "Aposenta no fim da temporada" no Elenco (`aposentaTag(p)`) e na ficha, quando `seAposenta(p)`; em jogador de clube estrangeiro a ficha acrescenta "se for contratado". |
| `.pos.G/.D/.M/.A` | sigla da posição colorida pelo grupo (`posTag(p)` em `ui/clube/posicoes.mjs`). |
| `.ovr.alto/.medio/.baixo` | overall em chip: alto 76+, médio 68–75, baixo até 67. JS: `ovrChip(v)`. |
| `.tend` | seta de tendência do overall (`tendenciaTag(p)`). |
| `.cartao-banco` em `.grade-banco` | jogador do banco (#519): iniciais, posição, overall grande, camisa e nome, barra de energia e estrelas do potencial; `.sel` escolhido, `.indisp` apagado com o motivo. JS: `cartaoBanco(p, {acao, sel, energia, motivo, nota})` em `ui/clube/escalacao.mjs`, o mesmo na Escalação e na janela do jogo ao vivo. Grade de 4 colunas (3 até 900 px, 2 até 620 px); na janela ao vivo vira lista compacta, uma linha por reserva, para os 10 caberem sem rolar (#524). |
| `.barra` | progresso (8 px; `.fina` 6 px). JS: `barra(pct, cor)`. |
| `.stats` + `.stat` | linha de indicadores com rótulo, valor grande (`.stat-valor`), unidade, barra e subtexto. JS: `stat({rotulo, valor, unid, sub, cor, pct})`. |
| `table` / `.tw` / `.tabela-rolavel` | O contêiner da tabela rola na horizontal quando precisa. Use `tabindex="0"`, `role="region"` e um nome acessível para permitir que as setas desloquem a tabela. `tr.me` destaca o seu clube, `tr.tit` os titulares, `td.n` alinha números à direita e `td.c` centraliza. |
| `.busca` | campo de busca com ícone. |
| `.crest` | escudo redondo (`.m` 40 px, `.g` 68 px). `crest(c)` em `ui/partida/partida.mjs` troca pela sigla colorida se a imagem falhar. |
| `.foto-jog` | foto do jogador (#542): a foto real (`p.photo`, só do servidor de imagens da API-Football) por cima de uma camisa em SVG na cor do clube com o número; sem foto ou se ela falhar, fica a camisa. Decorativa (`aria-hidden`), sempre com o nome ao lado. JS: `fotoJogador(p, clube)` e `camisaSvg(cor, numero)` em `ui/clube/foto.mjs`. |
| `.estadio-card` | cartão do estádio no Painel (#550): foto (do Wikimedia Commons, com o crédito `.estadio-credito` no canto, #563; ou da API-Football) por cima de um desenho do estádio nas cores do clube (`.estadio-svg`; sem foto ou se ela falhar, fica o desenho), nome, cidade, capacidade e público em casa. `.publico-jogo`: "Estádio · público" no ao vivo e nos resultados. JS: `cartaoEstadio`, `fotoEstadioHtml` e `linhaPublico` em `ui/clube/estadio.mjs`. |
| `.ingressos`, `.ingresso`, `.estadio-bloco` | no cartão do estádio (#552): o preço do ingresso em três botões (`aria-pressed`), cada um com o público e a renda que o próximo jogo em casa teria com aquele preço, e a reforma do estádio na mesma tabela Agora × próximo nível da base, com confirmação. JS: `ingressoEstadio` e `reformarNoEstadio` em `ui/clube/estadio.mjs` (na liga vão por `mercadoLiga`). |
| `.vivo-intro`, `.gol-festa`, `.mapa-torcida` | animações do ao vivo (#551): entrada no estádio antes do apito (foto, escudos, público contando; clicar pula; o relógio espera em `tick`), faixa do gol nas cores de quem marcou com confete (decorativa, `pointer-events:none`, some em 2,2 s) e torcida em volta do mini campo, mais cheia com a ocupação e ondulando no gol. JS em `ui/partida/festa.mjs`. Só ligam com `animacoesLigadas()`: opção "Animações" das Configurações (desligada põe `.sem-animacao` no `<html>`) e sem o "reduzir movimento" do sistema; sem `matchMedia` (testes), desligadas. |
| `.setores` | força por setor (ATA, MEI, DEF) e condição em números grandes com barra (#542). JS: `setoresHtml(power(uc), xi)` em `ui/clube/escalacao.mjs`. |

## Ícones

`ui/icones.mjs`: `icone(nome, {tam, rotulo})` devolve um `<svg>` de traço que herda a cor do texto. Sem `rotulo` ele é decorativo (`aria-hidden`); com `rotulo` vira imagem com nome. A lista está em `ICONES`. Use ícones no lugar de emoji.

## Módulos das telas

| Módulo | O que tem |
|---|---|
| `ui/layout.mjs` | navegação: barra lateral com todas as telas a partir de 1280 px (`.nav-lateral`, #360); abaixo disso, seções no alto com abas (barra inferior no celular); e a barra de ações do topo (#58) |
| `ui/clube/clube.mjs` | Painel do clube (#59, #543). O cabeçalho `.clube-heroi` reúne escudo, nome, divisão e país do clube, além de ATA, MEI, DEF e condição em `.setores`. |
| `ui/clube/elenco.mjs`, `ui/clube/jogadores.mjs` | tabela do Elenco; filtros, busca e ordenação reaproveitados pelo Mercado (#60). No celular (#435), cada jogador é uma linha compacta (posição, camisa, nome e situação, força, energia) e o botão Detalhes (`detalharJogador`, `aria-expanded`) abre o resto e as ações; no computador ele não aparece |
| `ui/clube/base.mjs`, `css/temporada-figma.css` | aba Base do grupo Time, com resumo de vagas e chegada de jovens, lista e ações de promoção e venda (#270) |
| `ui/clube/escalacao.mjs`, `css/escalacao.css` | campo com cartas (#61): foto, sigla da vaga na cor do setor (`data-g`), overall grande, número, energia e estrelas (#542); na pausa do jogo ao vivo (`mini`) a carta continua compacta, sem foto nem estrelas |
| `ui/partida/partida.mjs` | linha do tempo, escudo e modal; `ui/partida/aovivo.mjs` é a tela da rodada ao vivo (#62, #135) |
| `ui/partida/mapa.mjs` | mini campo do cabeçalho ao vivo (#362), com lados nas cores dos clubes e a posição da bola calculada a partir da posse e dos lances em `core/mapa.mjs` |
| `ui/temporada/competicoes.mjs` | página Competições (#409): abas Nacional, Internacional e Estadual com o seletor (`seletorCompeticao`); à esquerda a tabela (`tabelaLiga`) ou o conteúdo da copa (`conteudoCopa`, `conteudoTorneio`, `conteudoEstadual`); à direita Artilheiros, Em melhor fase (forma, só clubes brasileiros) e Estatísticas e história (`estatisticasDe`), e na liga o botão Rodadas. As telas antigas (`tabela`, `artilharia`, `copa`, `libertadores`, `sulamericana`, `estadual`) abrem esta página já na competição (`telaDeCompeticao`). `COMPETICOES` dá o próximo jogo do técnico (`proximoCompromisso`) |
| `ui/clube/mercado.mjs` | tela Mercado: indicadores (`stat`), abas com contagem, filtros (país, liga, clube, posição, busca, valor máx.) e tabela com situação e negociação (#186, maquete em `docs/maquetes/mercado.png`); o botão de ver o jogador abre a ficha. A aba Observados (#419) usa os mesmos filtros, ordenação e ações das outras |
| `ui/clube/observados.mjs` | lista de observados (#419): preferência de tela no `localStorage`, por campanha e técnico, fora do estado da liga; excluir o save ou a liga apaga a lista. `botaoObservar` é o botão da linha do Mercado e da ficha |
| `ui/temporada/artilharia.mjs` | ranking de gols de qualquer competição no mesmo modelo de linhas (`linhasDe`, #184), usado pela caixa Artilheiros de Competições |
| `ui/avisos.mjs` | `avisar` (toasts), `confirmar` e `pedirValor` no lugar de `alert`, `confirm` e `prompt` (#64) |

Atributos de evento (ligados em `ui/main.mjs`): `data-acao` (clique), `data-mudar` (change) e `data-digitar` (cada tecla; use quando a tela não pode ser redesenhada inteira, para o campo não perder o foco).

## Acessibilidade (#65)

- Tudo que se clica é `<button>`, `<a>` ou campo. Nunca `data-acao` em `div`, `li` ou `tr`.
- Botão só com ícone (`.icone-so`) tem `aria-label`. Ícone decorativo é `aria-hidden`; ícone que carrega sentido usa `icone(nome, {rotulo})`.
- Todo campo tem `<label>` (ou `aria-label`). Grupos de chips têm `role="group"` e `aria-label`. Tabelas têm `<caption>` (pode ser `.sr`) e `scope` nos cabeçalhos.
- Cor nunca é a única informação: V/E/D têm a letra (e a derrota tem outra forma), zonas da tabela têm texto para leitor de tela, lesão e penalidade aparecem escritas.
- Foco: anel dourado em `:focus-visible`; `render()` devolve o foco ao mesmo botão ou campo depois de redesenhar; trocar de tela leva o foco ao conteúdo; o primeiro Tab mostra "Pular para o conteúdo". Modais prendem o foco e fecham com Esc.
- Alvos de toque de 44 px em tela de toque (`@media(pointer:coarse)`). No computador, botões `.sm` continuam compactos.
- Animações e transições somem com `prefers-reduced-motion`.
- A página faz a rolagem vertical do conteúdo. Menus e modais que excedem a altura disponível rolam no próprio painel. Um modal pausa a rolagem da página enquanto estiver aberto.
- Para auditar largura e painéis roláveis no Chrome, execute `npm start` e `node scripts/navegador.mjs http://localhost:3000/ scripts/medir-rolagem.js` com `LARGURA` em 360, 390, 1366 e 1920. Use `ALTURA` para testar janelas baixas.
- Landing (#316): `ui/inicio/landing.mjs` (`vLanding`, tela `landing`) é a primeira tela ao abrir o site; "Jogar agora" (topo, destaque e chamada final, #334) leva ao menu (`menu`); "Escolher meu clube" e os cartões de clube abrem a escolha de clube. Estilos com o prefixo `lp-`. Nos testes, `carregarJogo({ boot: true })` já clica em "Jogar agora"; use `landing: true` para parar na landing.
- Ao vivo (#310, #314): tática, formação e trocas ficam numa janela só (`ui/partida/expulsao.mjs`, camada `#av-expulsao`), em duas variantes: **pausa** (aberta pelo botão Pausar, cabeçalho dourado) e **expulsão** (abre sozinha no vermelho do seu time, cabeçalho vermelho). As mudanças ficam num rascunho e só valem ao continuar. Abaixo de 800 px a janela vira folha de baixo, com a tática em linhas que rolam para o lado. No replay da liga a janela não abre.
- Mini campo (#362): o SVG é decorativo e as classes `.mapa-*` movem a bola por transição CSS. A posição por posse muda em intervalos de cerca de 600 ms, e os lances ocupam até cerca de 900 ms cada, com prioridade para os gols pendentes. No computador o campo fica na coluna das estatísticas; no celular, logo abaixo dos botões, para não empurrar o Pausar para fora da tela, e some enquanto a janela de pausa ou expulsão cobre a tela. A opção “Mostrar o mini campo com a bola” em Configurações vale para o jogo ao vivo e o replay.
- `tests/acessibilidade.test.mjs` percorre todas as telas e confere essas regras; `tests/telas.test.mjs` garante que nenhuma classe do CSS fica sem uso.
