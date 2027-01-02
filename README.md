# Treinador de Xadrez: Aberturas e Planos

Site para estudar xadrez no navegador, sem servidor e sem instalação.

## Funcionalidades

O site tem três abas: **Jogar**, **Treinar** (aberturas, táticas e meio-jogo) e **Minhas partidas**.

- **Jogar e analisar**: tabuleiro em que você move os dois lados. O site identifica a abertura e a defesa, sugere os lances mais comuns da teoria e mostra planos para o meio-jogo, ameaças e oportunidades táticas. Cada lance jogado ganha um selo na própria casa (teoria, melhor lance, excelente, bom, imprecisão, erro ou capivarada).
- **Stockfish no navegador**: avaliação da posição, melhores linhas, classificação de cada lance (melhor, imprecisão, erro, capivarada) e revisão da partida inteira.
- **Jogar contra o bot**: a partir de qualquer posição (atual, inicial, FEN/PGN ou fim de uma linha treinada), com 5 níveis.
- **Treinar aberturas e defesas**: Gambito do Rei e Gambito da Dama (aberturas, de Brancas); Petroff, Quatro Cavalos e Índia do Rei (defesas, de Pretas), linha por linha. Primeiro você aprende seguindo as setas, depois pratica sem ajuda. Inclui linhas principais e erros possíveis do adversário.
- **Treinar táticas**: exercícios por tema, resolvidos no tabuleiro. O primeiro tema é **tensão de peões**: o adversário oferece uma troca e você decide entre capturar, avançar ou ignorar. Se você erra, o site mostra a resposta do adversário no tabuleiro. Depois de cada exercício, explica o motivo do lance, compara as três opções com as linhas do Stockfish e mostra em qual decisão você mais erra. O filtro "Suas aberturas" traz só posições que saem das linhas dos cursos.
- **Treinar meio-jogo**: 40 exercícios que começam onde as linhas das aberturas terminam. Você escolhe o plano, joga de 4 a 6 lances para executá-lo e pode continuar dali contra o bot. Outros lances bons são aceitos, e em parte dos exercícios o adversário erra sem aviso. Dá para treinar por abertura ou por tema; o que teve erro volta depois.
- **Minhas partidas**: busque suas partidas pelo usuário do Chess.com (API pública, sem senha), cole um ou mais PGNs ou escolha um arquivo, e o Stockfish do navegador analisa cada partida inteira. O relatório mostra até 3 prioridades, da que mais custou para a que menos custou, e separa o que aconteceu uma vez do que se repete. Cada erro vira um exercício na sua própria posição, e qualquer lance bom é aceito. Partidas contra o bot também entram. Erros que pediam cálculo longo, ou que vieram com a partida já decidida, ficam de fora das prioridades.
- **Relatório geral** (em Minhas partidas): junta todas as partidas de um ritmo e mostra aberturas e defesas mais frequentes com o aproveitamento, quais treinar, erros e táticas mais comuns, gestão de tempo, rating, posições ganhas convertidas e como as partidas terminam. No topo, responde por que você não venceu: cada derrota (e cada empate com posição ganha) recebe uma causa só, com as partidas que provam, o momento que decidiu e o que estudar. Os filtros de ritmo, período, cor e abertura valem para o relatório inteiro, e dá para analisar primeiro só as derrotas do filtro. Por padrão olha os últimos 3 meses, separa as aberturas que você não joga mais e compara as partidas recentes com as anteriores. Só os erros e as táticas dependem das partidas analisadas com o motor.
- **Treino dos próprios erros**: cada posição é uma sequência de até 3 lances, com o adversário respondendo o melhor. No fim, o site explica cada lance e compara com o da partida.
- **Conta** (opcional): entra com o Google e mantém cursos, táticas, meio-jogo, partidas e preferências iguais em todos os aparelhos. Ao sair da conta, os dados são tirados do aparelho. Ver [Ativar a conta](#ativar-a-conta).
- **Aparência**: cores do tabuleiro, estilos de peças, som e animação.

O progresso, as preferências, a partida em andamento e as partidas enviadas ficam salvos no `localStorage` do navegador. A busca do Chess.com envia ao Chess.com só o nome de usuário digitado; fora isso, nada sai do navegador.

## Como rodar localmente

O site precisa ser servido por HTTP (não abre direto pelo `file://`, por causa dos módulos JavaScript e do motor):

```bash
python3 -m http.server 8000
# abra http://localhost:8000
```

## Publicar no GitHub Pages

1. Envie estes arquivos para um repositório.
2. Em **Settings → Pages**, escolha a branch `main` e a pasta `/ (root)`.
3. O site fica disponível em `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

O arquivo `.nojekyll` evita que o GitHub Pages processe os arquivos.

## Estrutura

O site não tem etapa de build: o navegador carrega os módulos JavaScript de `src/` direto do servidor. `src/main.js` liga as partes.

| Pasta ou arquivo | O que é |
| --- | --- |
| `index.html` | A página: só a estrutura das abas |
| `styles/` | Estilos: base, treinos e partidas, aparência e conta |
| `src/main.js` | Ponto de entrada: inicia cada área do site |
| `src/shared/` | O que várias áreas usam: peças, posições, avaliação, notação, armazenamento, avisos e o registro de serviços |
| `src/shell/` | Navegação entre as abas e controles comuns (voltar, avançar, girar) |
| `src/board/` | Tabuleiro: desenho, setas e movimento por clique ou arraste |
| `src/appearance/` | Cores, peças, som, animação e selos dos lances |
| `src/play/` | Aba Jogar: partida, motor, sugestões, planos, avaliação dos lances e bot |
| `src/training/` | Aba Treinar: `openings/`, `tactics/` e `middlegame/` |
| `src/games/` | Aba Minhas partidas: importação, análise, estatísticas, relatório geral e treino dos próprios erros |
| `src/account/` | Conta, sincronização e junção do progresso de dois aparelhos |
| `src/data/` | Conteúdo: cursos, planos e nomes das aberturas |
| `src/chess/chess.js` | Regras do xadrez ([chess.js](https://github.com/jhlywa/chess.js), BSD-2-Clause) |
| `tactics-tensao-peoes.json`, `middlegame.json` | Exercícios já analisados (gerados, não edite à mão) |
| `openings.json` | Nomes de aberturas ([lichess-org/chess-openings](https://github.com/lichess-org/chess-openings), CC0) |
| `engine/` | [Stockfish.js](https://github.com/nmrugg/stockfish.js) 19 lite (GPL-3.0) |
| `vendor/firebase/` | Bibliotecas do Firebase 13.5.1 (Apache-2.0), baixadas só por quem entra na conta |
| `firestore.rules` | Regras de acesso aos dados da conta |
| `fonts/`, `pieces-*.svg` | Fontes Newsreader e Figtree (licença SIL OFL 1.1) e desenhos das peças |
| `tests/` | Testes automáticos |
| `tools/` | Scripts que geram os exercícios e as versões dos arquivos; o site não depende deles |

Cada área separa as regras (o que pode acontecer e quando) das telas (como aparece). As áreas não se importam entre si: uma oferece um serviço em `src/shared/services.js` e a outra o pede pelo nome. Um teste confere essa separação.

### Onde acrescentar coisas

| Para acrescentar | Mexa em |
| --- | --- |
| Uma abertura ou uma linha | `OPENING_COURSES`, em `src/data/courses.js` |
| Um tema de tática | `THEMES`, em `src/training/tactics/themes.js` |
| Um assunto do plano de estudo | `TOPICS`, em `src/games/topics.js` |
| Um motivo para o lance ser um erro | `src/games/analysis/explain-mistake.js` |
| Uma cor de tabuleiro ou um conjunto de peças | `src/appearance/options.js` |
| Um nível do bot | `BOT_LEVELS`, em `src/play/state.js` |

### Depois de mudar o código

Os testes precisam só do Node 22 ou mais novo:

```bash
node --test
```

O `index.html` guarda uma versão de cada arquivo, para o navegador nunca misturar código novo com antigo. Depois de mudar algo em `src/` ou `styles/`, atualize as versões:

```bash
node tools/atualizar-versoes.mjs
```

## Gerar mais exercícios

Precisa de Python, `pip install chess` e do `stockfish` instalado no sistema:

```bash
python3 tools/gerar-taticas.py --cursos --minutos 10 --semente 1 --saida cand.jsonl
```

```bash
python3 tools/conferir-taticas.py cand.jsonl conferidos.jsonl
```

```bash
python3 tools/montar-taticas.py tools/taticas-conferidos.jsonl conferidos.jsonl --rascunho
```

O primeiro comando gera candidatos; sem `--cursos`, parte de aberturas variadas. O segundo os analisa a fundo. O terceiro lista os aprovados: escreva a lição de cada um que valer a pena em `tools/taticas-licoes.txt` e rode de novo sem `--rascunho` para escrever o `tactics-tensao-peoes.json`. Só entram exercícios com lição.

Para manter os exercícios novos nas próximas vezes, junte os conferidos deles em `tools/taticas-conferidos.jsonl`. Depois de gerar, aumente o `?v=` do JSON em `src/training/tactics/themes.js`.

## Editar os exercícios de meio-jogo

Os planos, lances e explicações ficam em `tools/meio-jogo.txt`. O script confere cada lance com o Stockfish, avisa se algum lance ou plano não se sustenta e gera `middlegame.json`:

```bash
python3 tools/montar-meio-jogo.py --cache cache.json
```

Depois de gerar, aumente o `?v=` de `middlegame.json` em `src/training/middlegame/exercises.js`.

## Licenças

- Como o site distribui o Stockfish (GPL-3.0), o projeto como um todo é distribuído sob a **GPL-3.0** (veja `LICENSE`). O código-fonte do motor está em https://github.com/nmrugg/stockfish.js.
- chess.js: BSD-2-Clause.
- Base de nomes de aberturas: CC0 (Lichess).
- Peças "Clássicas" (Cburnett, Wikimedia Commons): CC BY-SA 3.0.
- Peças "Staunty" (Lichess): CC BY-NC-SA 4.0, **uso não comercial**. Se for usar o site comercialmente, remova `pieces-staunty.svg` e a opção correspondente em `src/appearance/options.js`.

## Ativar a conta

Sem configuração, o painel Conta só avisa que o progresso fica neste navegador. Para ligar a entrada com Google:

1. Crie um projeto em [console.firebase.google.com](https://console.firebase.google.com) (plano gratuito Spark).
2. Em **Authentication**, ative o provedor **Google** e inclua o domínio do site nos domínios autorizados.
3. Em **Firestore Database**, crie o banco em modo de produção e cole o conteúdo de `firestore.rules` na aba **Regras**.
4. Registre um **app da Web** e cole o `firebaseConfig` em `src/account/firebase-config.js`, no lugar de `null`. Esses dados são públicos; nunca coloque aqui uma chave privada.
