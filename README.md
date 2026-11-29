# Ecoa

Prancha digital de comunicação com voz para estudantes da UFMA com barreiras na comunicação oral. A pessoa toca numa frase e o celular fala por ela. Projeto de CTS, Tecnologia Assistiva de Baixo Custo.

HTML, CSS e JavaScript puros, sem build e sem dependências. Funciona offline depois do primeiro acesso.

**No ar:** https://ecoa-mvpufma.vercel.app

O que o app faz:

- **Frases prontas por contexto:** secretaria, biblioteca, RU, social e emergência. Há também respostas rápidas na doca, frase de abertura e cartão de apresentação.
- **Frases com lacuna**, como "Onde fica ___?": dois toques e a frase completa é falada.
- **Escrever qualquer frase**, com histórico.
- **Palco** com a frase em tela cheia e **Mostrar ao atendente**, com a frase virada 180°. Nos dois, a palavra falada acende.
- **Conversa de duas vias** no balcão: o atendente responde tocando ou digitando.
- **Atalho de emergência** em todas as telas, com ficha que fica só no aparelho e ligações sempre confirmadas.
- **Perfis, variáveis**, como {nome} e {matrícula}, **cartões com cor, ícone e foto**, quatro estilos de exibição e mão dominante.
- **Pacotes de frases** por QR, link ou arquivo, sem passar por servidor.
- **Três temas e cor de destaque**, com contraste AAA no texto das frases. Há também ajuste de texto e de botões, voz por perfil, vibração e som.

## Como rodar

```
node servidor.mjs 8000
```

Abra http://localhost:8000 no navegador. O servidor aplica os mesmos cabeçalhos de produção do [vercel.json](vercel.json), inclusive o CSP, e comprime com gzip. Para testar no celular, use o IP do computador na mesma rede. A voz, a câmera e a instalação como app exigem HTTPS fora do localhost.

## Como publicar (Vercel)

O projeto é um site estático, sem build. O [vercel.json](vercel.json) já define:

- **CSP sem script inline**, Permissions-Policy (só câmera e microfone, e só no próprio site) e nosniff.
- **Service worker:** `sw.js` sem cache HTTP e com `Service-Worker-Allowed: /`.
- **Manifest** com `Content-Type: application/manifest+json`.

O [.vercelignore](.vercelignore) deixa fora ferramentas, testes e documentação.

O projeto `ecoa-mvpufma` na Vercel está ligado a este repositório: cada push no `main` publica em produção, e os outros ramos geram prévias. Sem Git, pela linha de comando:

```
npx vercel --prod
```

Depois de publicar, siga a lista [docs/teste-em-aparelho.md](docs/teste-em-aparelho.md) no iPhone e no Android.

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
node ferramentas/testar-migracao.mjs      # dados e backups reais das Fases 1 e 2 abrem sem perda no esquema atual
node ferramentas/testar-variaveis.mjs     # variáveis e "Falar sem essa parte"
node ferramentas/testar-lacunas.mjs       # frases com lacuna e convivência com variáveis
node ferramentas/testar-pacotes.mjs       # pacotes: ida e volta pelo link, privacidade, links hostis
node ferramentas/testar-qr.mjs            # QR: decodificador próprio confere Reed-Solomon e texto, versões 1 a 40
node ferramentas/medir-peso.mjs           # peso do primeiro acesso, bruto e com gzip
```

A página [testes/eco.html](testes/eco.html) mostra as três variações do eco lado a lado. Ela também simula o modo sem movimento.

## Estrutura

```
index.html  manifest.webmanifest  sw.js  vercel.json  .vercelignore  servidor.mjs
assets/brand/    marca oficial (não editar)
assets/fontes/   Atkinson Hyperlegible Next e Bricolage Grotesque, woff2, licença OFL
assets/icones/   Phosphor Regular (MIT), só os usados, e o sprite gerado
css/             tokens, base, componentes, telas, animacoes
js/              app (rotas e ligações), estado (regras de negócio), armazenamento, migracoes,
                 voz, palco, ajuste-texto, destaque (palavra falada), cor, marca, animacoes,
                 interface, frases-padrao, variaveis, lacunas, fotos, retorno, organizar,
                 pacotes, qr (codificador próprio), emergencia-dados, tema-inicial
js/telas/        frases, dialogos, escrever, ajustes, onboarding, perfis,
                 atendente, emergencia, conversa, pacotes
ferramentas/     testes e checagens (não vão para o app)
testes/          página do eco e dados reais das Fases 1 e 2 para o teste de migração
docs/            capturas de cada fase, planos e a lista de teste em aparelho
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

## Decisões da Fase 3

As onze decisões do plano foram aprovadas com as recomendações, e o plano está em [docs/planos/fase-3.md](docs/planos/fase-3.md).

- **Lacunas:** a lacuna entra no texto como `{?lugares}`, e o "?" a separa das variáveis. No cartão, ela aparece como um traço tracejado. Ao tocar, as opções vêm em cartões grandes, mais "Digitar outra". A opção digitada pode ser guardada na lista. As listas Lugares, Pessoas e No RU são editáveis nos Ajustes.
- **Mostrar ao atendente:** a área grande fica virada 180°, com a frase e a linha de apoio "Pode falar normalmente, eu entendo...", que é editável. A faixa do usuário fica embaixo, na posição normal, e vem primeiro na ordem de leitura. O modo abre pelo Palco ("Virar") e pela folha de ações de qualquer frase.
- **Emergência:** sirene no cabeçalho, no Palco, no atendente e na conversa.
  - Toque pede confirmação. Segurar 1 segundo abre direto, com um círculo que enche.
  - A tela fica sempre em alto contraste. A fala sai em velocidade 0,9 e volume máximo, e repete a cada 6 segundos quando a opção está ligada.
  - As ligações para 192, 193, 190 e o contato de confiança sempre passam por uma confirmação.
  - A ficha fica em `ecoa:emergencia`, fora dos dados. Nunca vai em pacotes e só entra no backup se a pessoa marcar.
- **Conversa:** a metade de cima é do atendente, virada, e a de baixo é do usuário, com o histórico para reler.
  - O que o usuário toca é falado. O que o atendente toca aparece escrito.
  - O "Digitar" do atendente abre um painel na posição normal, porque o teclado do celular não vira.
  - O microfone vem desligado e só aparece onde há reconhecimento de voz. Ele avisa que precisa de internet. Ao encerrar, o app oferece guardar as frases da pessoa no histórico.
- **Pacotes:**
  - Levam só frases, contextos e listas de lacuna. Nunca levam fotos, valores de variáveis, ficha ou histórico.
  - O JSON é compactado com `deflate-raw` e vai em base64url no fragmento `#pacote=`, que não chega ao servidor.
  - O QR é gerado por [js/qr.js](js/qr.js), escrito do zero. Ele foi validado com um decodificador próprio e, fora do projeto, com o leitor jsQR.
  - Links acima de 1.200 caracteres viram arquivo. Na importação, Adicionar não repete frases, e Substituir troca só os contextos do pacote e diz quantas frases saem.
- **Destaque da palavra:** usa o evento `boundary`. Se a primeira fala de uma voz termina sozinha sem nenhum evento de palavra, o destaque desliga para aquela voz e isso fica lembrado. O tempo nunca é estimado. Interromper a fala não conta como falha.
- **Pendências da Fase 2 resolvidas:**
  - "Falar sem essa parte" agora tira a oração inteira.
  - Em paisagem, a pílula de perfil e o Conversar vão para a fileira dos contextos.
  - O arrastar ganhou teste com toque emulado.

### Dados: esquema versão 3

- Entram `listas` (lacunas), `respostasAtendente`, `frasesEmergencia` e, nos ajustes, `linhaApoio`, `emergenciaRepetir` e `reconhecimentoVoz`. As três frases com lacuna entram para quem já usava o app.
- Toda leitura valida cada campo: ícones, cores, escalas e listas vindas de backups ou pacotes de terceiros são conferidos.
- O teste de migração cobre o localStorage e o backup reais das Fases 1 e 2.

### Peso e desempenho

Medido com [ferramentas/medir-peso.mjs](ferramentas/medir-peso.mjs) e no Edge com CPU 4x mais lenta:

| | |
|---|---|
| Primeiro acesso (52 arquivos) | 597 KB brutos, 276 KB com gzip |
| Primeira pintura, 3G lento | 5,3 a 6,7 s |
| Primeira pintura, 3G rápido | 2,5 s |
| Visitas seguintes, do cache | 0,5 a 1,3 s, sem baixar nada |

Os módulos vêm todos em paralelo, por `modulepreload`. O service worker só começa a baixar o app depois do `load`.

## Limitações conhecidas

- **Testado só em Chromium.** As verificações rodaram no Edge com emulação de celular, via playwright-core e Playwright MCP. Safari no iPhone, Chrome no Android e Firefox ainda precisam de teste em aparelho real: siga [docs/teste-em-aparelho.md](docs/teste-em-aparelho.md).
- **A voz não foi ouvida nos testes automáticos.** O fluxo de fala foi verificado pelos eventos e pelo estado da interface. O som real depende das vozes instaladas no sistema.
- **Instalação como app não foi testada em aparelho.** O manifest e os ícones estão completos.
- **Fontes no subconjunto latino padrão.** Sem Python na máquina não houve fonttools. Usei o recorte latino já pronto, que cobre todos os acentos do português.
- **Vibração e som não foram sentidos nem ouvidos.** O teste confirmou que a vibração é chamada e que o som não gera erro. O modo silencioso do iPhone só é respeitado no Safari 17 ou mais novo, que tem `navigator.audioSession`.
- **"Falar sem essa parte" numa frase de uma oração só.** "Minha matrícula é {matricula}." vira "Minha matrícula é." Com mais de uma oração, a oração da variável sai inteira.
- **Arrastar foi testado com mouse e toque emulados.** O dedo de verdade, sobretudo em listas longas que rolam, precisa de teste em aparelho.
- **Fotos não têm recorte.** A foto entra inteira, reduzida, e o cartão mostra o centro dela.
- **Conversa em telas baixas.** O campo de escrever fica sempre visível, preso ao pé da tela. Em 360x740 retrato, o "Digitar" do atendente fica parcialmente escondido e as frases fixadas ficam abaixo da dobra: as duas coisas se alcançam rolando a própria metade. Em paisagem, as metades ficam lado a lado.
- **Repetição da emergência no iPhone.** Ela fala de novo sem um toque novo. O Safari costuma permitir depois da primeira fala, mas isso precisa de teste em aparelho.
- **Reconhecimento de voz** depende do navegador e de internet. No Chrome ele usa um servidor do Google. Por isso vem desligado e avisa.
- **Pacotes por QR** só abrem com leitura de câmera dentro do app onde há `BarcodeDetector`, como no Chrome do Android. No iPhone, a câmera do sistema lê o QR e abre o link.
- **QR só no modo byte.** Links de pacote funcionam bem assim, porque o base64url tem minúsculas. Textos só com números ficariam num QR maior que o mínimo possível.
