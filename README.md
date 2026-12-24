# Chess PiP

Extensão para navegadores Chromium (testada no Opera) que coloca o tabuleiro do **chess.com** e do **lichess** numa janelinha flutuante *Picture-in-Picture*, igual à de vídeo do YouTube. A janela fica sempre por cima das outras e **dá pra jogar nela** (clicar e arrastar as peças).

Ela usa a [Document Picture-in-Picture API](https://developer.mozilla.org/en-US/docs/Web/API/Document_Picture-in-Picture_API), que move o próprio tabuleiro da página pra uma janela flutuante, em vez de só transmitir uma imagem dele.

## Demonstração

O tabuleiro do chess.com na janelinha:

<img src="docs/janelinha.png" width="420" alt="Tabuleiro do chess.com dentro da janelinha flutuante">

O botão **♟ PiP** no canto da página:

![Página de puzzles do chess.com com o botão PiP no canto inferior direito](docs/pagina.png)

## Recursos

- Tabuleiro (com nomes e relógios) numa janelinha sempre visível
- Jogar direto na janelinha, com clique e arrasto
- **Setas do teclado** na janelinha: `←` `→` voltam e avançam lances, `↑` `↓` vão pro início e pro fim
- **Botão direito + arrastar** pra desenhar setas de análise no tabuleiro
- **Fim de partida:** barra com **Nova**, **Revanche** e **Revisão** (aparece sozinha quando a partida acaba)
- **Puzzles:** botão **Próximo ▶**, **↺** (tentar de novo) e opção **Auto** pra avançar sozinho depois de resolver, inclusive fechando a tela de bônus do Solucionador Diário
- Botões **‹ ›** na janelinha pra navegar pelos lances
- Se o site recriar o tabuleiro (nova partida ou revanche), a janelinha acompanha

## Atalhos

| Atalho | O que faz |
| --- | --- |
| `Alt + P` | Abre ou fecha a janelinha |
| `←` `→` | Lance anterior e próximo |
| `↑` `↓` | Início e fim da partida |
| `Espaço` ou `Enter` | Ação principal (Revanche, ou Próximo no puzzle) |
| `N` | Nova partida |
| `R` | Revanche (ou tentar de novo no puzzle) |
| `V` | Revisão da partida |
| `Esc` | Fecha telas do site (repassa a tecla pra página) |

Os atalhos funcionam com a janelinha em foco.

## Instalação (modo desenvolvedor)

1. Baixe ou clone este repositório.
2. Abra `opera://extensions` (no Chrome: `chrome://extensions`).
3. Ligue o **Modo desenvolvedor**.
4. Clique em **Carregar sem pacote** e selecione a pasta do projeto (a que tem o `manifest.json`).
5. Abra uma partida ou puzzle no chess.com ou no lichess e dê F5.

## Como usar

1. Na página do jogo, clique no botão verde **♟ PiP** no canto da tela, ou aperte `Alt + P`.
2. O tabuleiro vai pra janelinha. Feche a janelinha pra ele voltar pra página.

## Limitações

- **Lichess:** em teste no Chrome, na página de problemas, a janelinha abriu mas o tabuleiro e as peças não apareceram. No chess.com o tabuleiro apareceu normalmente.
- Depende do HTML do chess.com e do lichess. Se eles mudarem o layout, os seletores no começo do `content.js` podem precisar de ajuste.
- Os botões de fim de partida e de puzzle são encontrados pelo texto (em português e inglês). Textos diferentes podem exigir ajuste.
- Precisa de um navegador Chromium com suporte à Document Picture-in-Picture API (Chromium 116 ou mais novo).
- A tela de bônus do Solucionador Diário é detectada por texto e pode precisar de ajustes.

## Aviso

Projeto independente, **sem ligação com o chess.com nem com o lichess**.

A extensão não analisa posições, não sugere lances e não joga por você. Ela só mostra o tabuleiro em outra janela e repassa os seus cliques e teclas pro site. Botões como Revanche e Próximo só são acionados quando você clica ou aperta o atalho (ou liga o Auto nos puzzles). Mesmo assim, o uso é por sua conta e risco, e vale conferir a [política de fair play do chess.com](https://www.chess.com/legal/fair-play).

## Estrutura

```
chess-pip/
├── manifest.json   # manifesto da extensão (Manifest V3)
├── content.js      # toda a lógica (janelinha, barra de ações, atalhos)
└── icons/          # ícones 16, 32, 48 e 128 px
```

## Licença

[MIT](LICENSE)
