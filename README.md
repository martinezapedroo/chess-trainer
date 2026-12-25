# Treinador de Xadrez: Aberturas e Planos

Site para estudar xadrez no navegador, sem servidor e sem instalação.

## Funcionalidades

- **Jogar e analisar**: tabuleiro em que você move os dois lados. O site identifica a abertura e a defesa, sugere os lances mais comuns da teoria e mostra planos para o meio-jogo, ameaças e oportunidades táticas.
- **Stockfish no navegador**: avaliação da posição, melhores linhas, classificação de cada lance (melhor, imprecisão, erro, capivarada) e revisão da partida inteira.
- **Jogar contra o bot**: a partir de qualquer posição (atual, inicial, FEN/PGN ou fim de uma linha treinada), com 5 níveis.
- **Treinar aberturas**: Gambito do Rei e Gambito da Dama, linha por linha. Primeiro você aprende seguindo as setas, depois pratica sem ajuda. Inclui linhas principais e erros possíveis do adversário.
- **Aparência**: cores do tabuleiro, estilos de peças, som e animação.

O progresso e as preferências ficam salvos no `localStorage` do navegador.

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

| Arquivo | O que é |
| --- | --- |
| `index.html` | Página principal: tabuleiro, análise, Stockfish, bot (o código principal e o chess.js estão embutidos aqui) |
| `trainer.js` / `trainer.css` | Modo "Treinar aberturas" |
| `courses.js` | Linhas e notas das aberturas (para adicionar uma abertura, acrescente um item em `TR_COURSES`) |
| `theme.js` | Aparência, som e animação |
| `chess.js` | Regras do xadrez ([chess.js](https://github.com/jhlywa/chess.js), BSD-2-Clause) usada pelo treino |
| `openings.json` | Nomes de aberturas ([lichess-org/chess-openings](https://github.com/lichess-org/chess-openings), CC0) |
| `engine/` | [Stockfish.js](https://github.com/nmrugg/stockfish.js) 19 lite (GPL-3.0) |
| `pieces-*.svg` | Desenhos das peças |

## Licenças

- Como o site distribui o Stockfish (GPL-3.0), o projeto como um todo é distribuído sob a **GPL-3.0** (veja `LICENSE`). O código-fonte do motor está em https://github.com/nmrugg/stockfish.js.
- chess.js: BSD-2-Clause.
- Base de nomes de aberturas: CC0 (Lichess).
- Peças "Clássicas" (Cburnett, Wikimedia Commons): CC BY-SA 3.0.
- Peças "Staunty" (Lichess): CC BY-NC-SA 4.0, **uso não comercial**. Se for usar o site comercialmente, remova `pieces-staunty.svg` e a opção correspondente em `theme.js`.
