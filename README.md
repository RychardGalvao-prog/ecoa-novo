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
node ferramentas/testar-migracao.mjs      # dados e backup reais da Fase 1 abrem sem perda no esquema atual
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
                 cor, marca, animacoes, interface, frases-padrao,
                 variaveis, fotos, retorno, organizar
js/telas/        frases, dialogos, escrever, ajustes, onboarding, perfis
ferramentas/     scripts de checagem (não vão para o app)
testes/          página do eco e dados reais da Fase 1 para o teste de migração
docs/capturas/   capturas da Fase 1; fase-2/ com as da Fase 2
```

## Decisões da Fase 1

- **Eco padrão: variação A ajustada.** O cartão tocado vira o balão do símbolo. Os dois arcos de onda do logo nascem dentro dele e saem pela borda enquanto a voz fala. O símbolo do cabeçalho pulsa durante a fala, ideia que veio da variação C. Para trocar, mude `variante` em [js/animacoes.js](js/animacoes.js) para `'contorno'` ou `'duradouro'`.
- **Sem movimento:** o cartão fica lima com contorno escuro enquanto fala, e nada se mexe.
- **Duas áreas fixas:** o cabeçalho e a doca de respostas rápidas. A doca repete a grade 2x2 do símbolo, com os três tons da marca. A área de frases ocupa de 74% a 77% da altura em retrato.
- **Hierarquia:** frases fixadas aparecem como cartões escuros com canto de balão. Frases longas ocupam a largura toda, e as curtas dividem a linha. O ícone do contexto só aparece nos Destaques, onde os contextos se misturam.
- **Cor de destaque:** gera a paleta inteira e ajusta cada par de texto até passar no contraste exigido. O logo nunca muda de cor. No alto contraste a cor de destaque não se aplica.
- **Logo nos temas:** os SVGs oficiais são injetados na página, e as três cores viram variáveis. O tema escuro usa o mapeamento do próprio `ecoa-simbolo-escuro.svg`, e o alto contraste usa branco.
- **Palco:** busca binária do maior tamanho de fonte em que a frase cabe sem quebrar palavra. Palavras com hífen viram um bloco só. O cálculo refaz ao girar a tela, abrir o teclado ou redimensionar.

## Decisões da Fase 2

As doze decisões do plano foram aprovadas com as recomendações. Resumo do que ficou:

- **Barra de fala e avisos dentro da doca.** Eles ocupam uma faixa no topo da doca só enquanto existem. A área de frases encolhe por baixo, então nada cobre cartões. O aviso tem prioridade sobre a barra de fala.
- **Agradecimento:** Obrigado, Obrigada ou Agradeço, escolhido no onboarding e nos Ajustes. Quem pula o onboarding começa com Agradeço. Quem vem da Fase 1 continua com a forma que o app já falava.
- **Onboarding** de seis passos, todos puláveis. O passo de aparência muda o app inteiro ao vivo e tem um cartão que fala com eco. O último passo mostra uma miniatura da tela montada. Dá para refazer nos Ajustes, sem perder fixadas.
- **Cartão de apresentação** ocupa o lugar da abertura quando ativo. Mostra nome, curso e as duas primeiras linhas do texto de abertura. Tem botão próprio de Palco, com nome grande, curso menor e o texto embaixo.
- **Variáveis** entram por chips no editor, que inserem a variável no ponto do cursor. Uma prévia mostra o que vai ser falado. Variável vazia nunca é falada: o Ecoa pede o valor na hora ou fala sem aquela parte.
- **Perfis:** só "Geral" vem criado. Dia de prova, Biblioteca e RU aparecem como sugestões ao criar. Cada perfil tem fixadas, as quatro respostas da doca e voz própria opcional. A troca é pela pílula no topo das frases.
- **Cartões:** cinco tons tirados da paleta (padrão, escuro, médio, claro e contorno), todos com texto AAA nos três temas e com qualquer cor de destaque. Foto opcional, redimensionada no aparelho para no máximo 320px e guardada no IndexedDB.
- **Estilos:** grade, lista, ícones e texto grande. O botão Exibição, ao lado dos contextos, aplica a um contexto ou a todos e abre o modo Organizar.
- **Organizar:** arrastar pela alça, com animação só de transform, ou usar as setas de mover, que mantêm o foco na frase movida e anunciam a posição.
- **Mão dominante:** com direita ou esquerda, Escrever e Palco descem para uma coluna na doca, do lado do polegar. O botão de opções dos cartões e o Fechar do Palco também mudam de lado.
- **Modo de comunicação:** "tocar" abre nas frases. "Digitar" abre no Escrever, com as fixadas como atalho. "Os dois" abre nas frases, com um campo compacto no topo.
- **Vibração e som:** vibração ligada por padrão, e desligada para quem pede menos movimento. O som de início da fala vem desligado e é gerado com Web Audio, com dois toques curtos que descem de tom, como um eco.

### Dados: esquema versão 2

- `onboardingFeito` substitui `boasVindasVistas`. As variáveis viram uma lista de rótulo e valor. Entra o banco `respostas`, e cada perfil ganha `respostas` e `voz`. As frases ganham `foto` e `textoCurto`, e os contextos ganham `estilo`.
- Ao abrir dados antigos, o app grava a versão migrada e guarda a anterior intacta em `ecoa:dados:v1`.
- O backup exportado inclui as fotos em base64. Importar um backup da Fase 1 funciona.
- O teste de migração usa um localStorage e um backup gerados pela própria Fase 1, em [testes/dados](testes/dados).

## Preparado para a Fase 3

- O banco de respostas e as variáveis já aceitam itens criados pela pessoa, o que serve para frases com lacuna.
- O Palco aceita conteúdo estruturado (nome, curso, texto), pronto para o modo "mostrar ao atendente".
- Perfis guardam voz própria, o que serve para atalhos de emergência com voz mais lenta.

## Limitações conhecidas

- **Testado só em Chromium.** As verificações rodaram no Edge com emulação de celular, via playwright-core. O Playwright MCP foi registrado em `.mcp.json`, mas só fica disponível depois de reiniciar a sessão do Claude Code. Safari no iPhone, Chrome no Android e Firefox ainda precisam de teste em aparelho real.
- **A voz não foi ouvida nos testes automáticos.** O fluxo de fala foi verificado pelos eventos e pelo estado da interface. O som real depende das vozes instaladas no sistema.
- **Instalação como app não foi testada em aparelho.** O manifest e os ícones estão completos.
- **Fontes no subconjunto latino padrão.** Sem Python na máquina não houve fonttools. Usei o recorte latino já pronto, que cobre todos os acentos do português.
- **Vibração e som não foram sentidos nem ouvidos.** O teste confirmou que a vibração é chamada e que o som não gera erro. O modo silencioso do iPhone só é respeitado no Safari 17 ou mais novo, que tem `navigator.audioSession`.
- **"Falar sem essa parte" pode deixar a frase truncada.** "Meu nome é {nome}, estudo Letras." vira "Meu nome é, estudo Letras." O app arruma espaços e pontuação, mas não reescreve a frase.
- **Arrastar foi testado com mouse emulado.** O toque real com o dedo, sobretudo em listas longas que rolam, precisa de teste em aparelho.
- **Fotos não têm recorte.** A foto entra inteira, reduzida, e o cartão mostra o centro dela.
- **Paisagem:** a pílula de perfil ocupa uma linha própria, o que tira um pouco de altura das frases em telas baixas.
