# Ecoa: plano da Fase 1 (aprovado e implementado; ver README)

## 0. Situação do ambiente
- **Marca extraída** de ecoa-logo-pack.zip para assets/brand: 6 SVGs, 8 ícones de PWA e favicons, LEIA-ME.txt. O zip original continua na raiz.
- **O símbolo**: balão de fala com contorno verde escuro, uma grade 2x2 de quadrados arredondados dentro (a própria prancha) e dois arcos de onda à direita, o mais próximo em verde médio e o mais distante em verde claro.
- **Playwright MCP não está conectado** nesta sessão. Sem ele não consigo tirar as capturas em 390x844 e 360x740. Preciso que ele seja habilitado antes da etapa de telas.
- **Sem Python na máquina**, então não há fonttools para subconjuntar. Plano: baixar uma única vez os woff2 já recortados no subconjunto latin, que cobre todos os acentos do português, e servir localmente. Em runtime nada é externo.
- A pasta **ainda não é um repositório git**. Proponho `git init` e um primeiro commit com CLAUDE.md, prompt, plano e a marca. Node 26 e git 2.56 estão disponíveis.

## 1. Referências (só linguagem)
- **Maxima Therapy**: frases curtas e afirmativas, sem vocabulário clínico; enquadra diferença, não déficit ("We support differences"). Aproveito o tom dos textos de interface: direto, caloroso, adulto. Nada de mascote nem cor de brinquedo.
- **Planetoño**: títulos empilhados em linhas curtas, humor de uma linha só, blocos com ritmo de pausa entre eles. Aproveito o título grande e quebrado em linhas nas boas-vindas e no Palco, e um respiro de humor em estados vazios ("Nada no histórico ainda. A primeira frase é sua.").
- Limite: as páginas vieram só como texto. Cores e fontes delas não foram lidas.

## 2. Direção estética
**Ideia: "papel de recado".** O app parece um bloco de anotações bem cuidado que alguém carrega no bolso, não um painel de app. Bege é o papel, verde escuro é a tinta, lima é a voz. Lima aparece só quando o app fala ou quando há foco, então ver lima significa "está falando".

### Cor (tokens base, tema claro)
| Token | Hex | Papel |
|---|---|---|
| --tinta | #15402A | texto das frases, títulos (AAA sobre bege) |
| --folha | #EAE4D7 | fundo |
| --folha-viva | #F6F2E9 | cartões em destaque |
| --musgo | #40684C | texto secundário, ícones |
| --salvia | #86A28A | contornos, divisórias |
| --voz | #D4F25A | fala e foco, nunca decoração |

- **Escuro**: fundo #0F2A1C (verde da marca, não preto), texto #EAE4D7, cartões #1B4A31.
- **Alto contraste**: preto puro e branco puro, contorno de 3px, lima só no foco, símbolo mono.
- **Cor de destaque**: o usuário escolhe um matiz. Gero com `color-mix()` três tons (fundo de cartão, contorno, texto) e valido contraste em JS antes de aplicar. Se não passar AA, escureço até passar. Logo nunca muda.

### Tipografia
- **Leitura e frases**: Atkinson Hyperlegible Next (OFL), pesos 400 e 700.
- **Títulos**: **Bricolage Grotesque** (OFL, variável em largura e peso). Tem traço de desenho à mão e personalidade sem perder leitura. Alternativa: Unbounded, mais larga e brincalhona.
- **Escala** (base 20px, razão 1,25): 16 rótulo · 20 frase · 25 frase destaque · 31 título · 39 abertura · Palco fluido.
- Rótulos em caixa normal, sem caixa-alta espaçada.

### Formas e ritmo
- Cantos assimétricos tipo balão de fala: um canto mais fechado na frase de abertura e no destaque. A grade comum usa raio menor. Hierarquia também vem da forma.
- Sem sombra. Profundidade por contraste de tom e contorno de 2px.
- Ritmo: bloco grande, pausa, grade densa. Nunca uma pilha de cartões iguais.

### Ícones
- **Phosphor Icons, peso Regular** (MIT). Traço arredondado combina com Atkinson. Copio só os SVGs usados para assets/icones, 24px de grade, cor por currentColor.

## 3. Telas
```
┌──────────────────────────┐  fixo 1: cabeçalho ~56px
│ [logo horizontal]    (⚙) │
├──────────────────────────┤
│ Boa tarde! Eu me comuni- │  abertura: maior, canto de balão
│ co por esta tela.        │
│ secretaria biblioteca RU›│  chips rolam, borda com esmaecimento
│ ┌──────────┐ ┌────┐┌───┐ │  fixadas/mais usadas: largas
│ │Pode repe-│ │    ││   │ │  demais: grade de 2 colunas
│ │tir devagar│└────┘└───┘ │
│ └──────────┘             │  área de frases ≥ 60% da altura
├──────────────────────────┤
│ Sim  Não  Obrigado  ?    │  fixo 2: respostas rápidas + Escrever
│ [   Escrever uma frase  ]│
└──────────────────────────┘
```
1. **Boas-vindas** (primeiro acesso): logo completo, 2 passos curtos, testar a voz com um toque (o toque libera a fala no iOS).
2. **Frases**: abertura com saudação por horário, chips de contexto, destaque e grade. Toque fala e mostra o eco. Toque longo ou botão abre ações: Palco, editar, fixar, remover.
3. **Escrever**: campo grande, Falar, Palco, Salvar como frase. Histórico das últimas 20 abaixo.
4. **Editar frase**: texto, contexto, ícone. Remover mostra "Frase removida. Desfazer" por 6s.
5. **Palco**: frase enorme, toque no centro repete, fechar sempre no canto seguro.
6. **Ajustes**: tema, cor de destaque, tamanho do texto, tamanho dos botões, voz, velocidade, tom, exportar, importar, restaurar frases padrão.

Navegação por hash (#frases, #escrever, #ajustes, #palco) para o botão Voltar do celular funcionar.

## 4. Palco robusto
- Palavras nunca quebram: `overflow-wrap: normal`, `word-break: keep-all`, `hyphens: none`.
- Busca binária do tamanho da fonte com duas condições: a palavra mais longa cabe na largura e o bloco cabe na altura.
- Recalcula com ResizeObserver, `visualViewport` (teclado virtual) e `orientationchange`.
- Área em `100dvh` menos safe-area. Botão fechar fora da área medida, nunca coberto.
- Teste: 1 palavra, 25 palavras, retrato, paisagem e girando.

## 5. O eco: três variações para escolher
Todas usam as duas peças do símbolo: os arcos de onda e a grade de quadrados. Cada uma vira um protótipo isolado em `testes/eco.html`.
- **A. Arcos que viajam**: dois arcos com o mesmo traço do símbolo nascem na borda direita do cartão tocado e se afastam, um após o outro, do verde médio ao claro, sumindo em cerca de 900ms. É a leitura mais literal do logo.
- **B. O cartão é o quadrado**: o cartão tocado faz o papel de um dos quadrados da grade do símbolo. Seu contorno se duplica em dois anéis arredondados que crescem e se dissolvem, como ondas saindo de uma tecla da prancha.
- **C. Eco que dura a fala**: um arco curto nasce no ponto tocado, e o símbolo do cabeçalho mantém seus dois arcos pulsando devagar enquanto a voz fala. Para quando a fala termina, o que também sinaliza o estado de fala.
- **No Palco**, a variação escolhida nasce do centro da tela, atrás da frase, em opacidade baixa.
- **Sem movimento** (todas): o cartão ganha fundo lima e contorno de 3px enquanto fala, e volta ao fim.
- Tudo em `css/animacoes.css` e `js/animacoes.js`, só transform e opacity.

## 6. Estrutura de pastas
```
index.html  manifest.webmanifest  sw.js  servidor.mjs  README.md
assets/brand/        (vem pronta)
assets/fontes/       woff2 subconjuntados (latin + acentos pt-BR)
assets/icones/       SVGs do Phosphor usados
css/ tokens.css  base.css  componentes.css  telas.css  animacoes.css
js/  app.js  rotas.js  estado.js  armazenamento.js  migracoes.js
     frases-padrao.js  voz.js  palco.js  ajuste-texto.js  cor.js
     animacoes.js  telas/{boas-vindas,frases,escrever,ajustes}.js
testes/eco.html
```

## 7. Modelo de dados (localStorage, chave `ecoa:dados`)
```js
{
  versaoEsquema: 1,
  frases: [{ id, texto, categoria, icone, cor: null, padrao: true,
             usos: 0, ultimoUso: null, criadaEm }],   // texto aceita {nome}
  categorias: [{ id, nome, icone }],   // secretaria, biblioteca, ru, social, emergencia
  perfis: [{ id: 'geral', nome: 'Geral', fixadas: [idFrase] }],
  perfilAtivo: 'geral',
  abertura: { texto, saudacaoPorHorario: true },
  historico: [{ texto, em }],          // últimas 20
  variaveis: { nome: '', curso: '' },  // Fase 2
  ajustes: { tema: 'sistema', corDestaque: null, tamanhoTexto: 1,
             tamanhoBotoes: 1, vozURI: null, velocidade: 1, tom: 1 },
  boasVindasVistas: false
}
```
- `migracoes.js` tem uma função por versão. Importar JSON passa pela mesma migração.
- Restaurar padrão repõe frases `padrao: true` sem apagar as criadas.

## 8. Ordem de execução depois do ok
1. git init, servidor, tokens, fontes, ícones, PWA mínimo.
2. Protótipos do eco e sua escolha.
3. Frases, Palco, Escrever, Ajustes, Boas-vindas, uma tela por vez com capturas.
4. Teste offline, README, capturas dos três temas, limitações.
