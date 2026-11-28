# Ecoa

Prancha digital de comunicação com voz para estudantes da UFMA com barreiras na comunicação oral. A pessoa toca numa frase e o celular fala por ela. Projeto de CTS, Tecnologia Assistiva de Baixo Custo.

HTML, CSS e JavaScript puros, sem build e sem dependências. Funciona offline depois do primeiro acesso.

## Como rodar

```
node servidor.mjs 8000
```

Abra http://localhost:8000 no navegador. Para testar no celular, use o IP do computador na mesma rede. A voz e a instalação como app exigem HTTPS fora do localhost.

## Como testar offline

1. Abra o app uma vez com a rede ligada e espere carregar.
2. Recarregue a página, para o service worker assumir o controle.
3. No DevTools, aba Network, marque Offline.
4. Recarregue de novo. O app abre completo, com fontes, logo e ícones.

O service worker usa cache primeiro. Durante o desenvolvimento, toda mudança precisa subir `VERSAO` em [sw.js](sw.js). A outra opção é marcar "Update on reload" na aba Application do DevTools.

## Ferramentas de checagem

```
node ferramentas/verificar-cache.mjs      # todo arquivo do app está no cache do service worker
node ferramentas/verificar-contraste.mjs  # pares de cor dos três temas contra o WCAG
node ferramentas/gerar-sprite.mjs         # refaz assets/icones/sprite.svg depois de adicionar um ícone
```

A página [testes/eco.html](testes/eco.html) mostra as três variações do eco lado a lado. Ela também simula o modo sem movimento.

## Estrutura

```
index.html  manifest.webmanifest  sw.js  servidor.mjs
assets/brand/    marca oficial (não editar)
assets/fontes/   Atkinson Hyperlegible Next e Bricolage Grotesque, woff2, licença OFL
assets/icones/   Phosphor Regular (MIT), só os usados, e o sprite gerado
css/             tokens, base, componentes, telas, animacoes
js/              app, estado, armazenamento, migracoes, voz, palco, ajuste-texto,
                 cor, marca, animacoes, interface, frases-padrao
js/telas/        frases, dialogos, escrever, ajustes, boas-vindas
ferramentas/     scripts de checagem (não vão para o app)
docs/capturas/   capturas da Fase 1
```

## Decisões da Fase 1

- **Eco padrão: variação A ajustada.** O cartão tocado vira o balão do símbolo. Os dois arcos de onda do logo nascem dentro dele e saem pela borda enquanto a voz fala. O símbolo do cabeçalho pulsa durante a fala, ideia que veio da variação C. Para trocar, mude `variante` em [js/animacoes.js](js/animacoes.js) para `'contorno'` ou `'duradouro'`.
- **Sem movimento:** o cartão fica lima com contorno escuro enquanto fala, e nada se mexe.
- **Duas áreas fixas:** o cabeçalho e a doca de respostas rápidas. A doca repete a grade 2x2 do símbolo, com os três tons da marca. A área de frases ocupa de 74% a 77% da altura em retrato.
- **Hierarquia:** frases fixadas aparecem como cartões escuros com canto de balão. Frases longas ocupam a largura toda, e as curtas dividem a linha. O ícone do contexto só aparece nos Destaques, onde os contextos se misturam.
- **Cor de destaque:** gera a paleta inteira e ajusta cada par de texto até passar no contraste exigido. O logo nunca muda de cor. No alto contraste a cor de destaque não se aplica.
- **Logo nos temas:** os SVGs oficiais são injetados na página, e as três cores viram variáveis. O tema escuro usa o mapeamento do próprio `ecoa-simbolo-escuro.svg`, e o alto contraste usa branco.
- **Palco:** busca binária do maior tamanho de fonte em que a frase cabe sem quebrar palavra. Palavras com hífen viram um bloco só. O cálculo refaz ao girar a tela, abrir o teclado ou redimensionar.

## Preparado para as próximas fases

- Frase com `id`, `texto`, `categoria`, `icone`, `cor` e variáveis como `{nome}` e `{curso}`, já substituídas por `preencherVariaveis`.
- Perfis de contexto como listas de ids fixados, com `perfilAtivo`.
- Esquema versionado com migrações em [js/migracoes.js](js/migracoes.js). A importação de backup passa pela mesma migração.
- Tokens `--cor-*` e `--escala-*` prontos para personalização por cartão.

## Limitações conhecidas

- **Testado só em Chromium.** As verificações rodaram no Edge com emulação de celular, via playwright-core, porque o Playwright MCP não estava disponível. Safari no iPhone, Chrome no Android e Firefox ainda precisam de teste em aparelho real.
- **A voz não foi ouvida nos testes automáticos.** O fluxo de fala foi verificado pelos eventos e pelo estado da interface. O som real depende das vozes instaladas no sistema.
- **Instalação como app não foi testada em aparelho.** O manifest e os ícones estão completos.
- **Fontes no subconjunto latino padrão.** Sem Python na máquina não houve fonttools. Usei o recorte latino já pronto, que cobre todos os acentos do português.
- **Agradecimento padrão:** o botão mostra "Obrigado(a)" e fala "Obrigado". A forma certa se escolhe nos Ajustes.
- **Perfis e variáveis ainda sem interface.** O modelo de dados suporta os dois, e as telas chegam na Fase 2.
- **Barras flutuantes:** o aviso de desfazer e a barra de fala cobrem a última linha de cartões por alguns segundos.
