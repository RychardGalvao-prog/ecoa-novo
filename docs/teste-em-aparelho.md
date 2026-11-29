# Teste do Ecoa em aparelho real

Leva uns 20 minutos por aparelho. Faça no iPhone (Safari) e no Android (Chrome).
Use o endereço publicado (HTTPS). Voz, câmera, instalação e service worker não funcionam por IP local sem HTTPS.

Anote o modelo e a versão do sistema:

- iPhone: __________ iOS ____
- Android: __________ Android ____ Chrome ____

Marque `[x]` no que funcionou e escreva ao lado o que não funcionou.

## 1. Primeiro acesso e voz
- [ ] O onboarding aparece. "Testar a voz" fala em português do Brasil.
- [ ] Tocar numa frase fala na hora, e o cartão acende com os arcos do eco.
- [ ] Com Ajustes, Voz, a troca de voz e de velocidade muda a fala.
- [ ] Sem voz em português, aparece o aviso com o passo a passo do sistema. Teste desativando ou removendo a voz pt-BR.
- [ ] Uma frase longa, de umas 30 palavras, fala até o fim. No Chrome do Android, falas longas costumam cortar.
- [ ] O som curto no início da fala toca quando está ligado em Ajustes, Toque e som.
- [ ] iPhone: com a chave de silencioso ligada, o som curto não toca e a voz continua.

## 2. Instalação (PWA)
- [ ] Android: aparece "Instalar app" ou "Adicionar à tela inicial", e o ícone fica com o símbolo do Ecoa.
- [ ] iPhone: Compartilhar, Adicionar à Tela de Início. O ícone aparece certo.
- [ ] Aberto pelo ícone, o app abre sem a barra do navegador. A barra de status combina com o tema.

## 3. Offline
- [ ] Abra o app uma vez com internet e feche.
- [ ] Ligue o modo avião e abra pelo ícone. Tudo aparece: frases, fontes, ícones, Palco e Ajustes.
- [ ] No modo avião, a fala funciona. No iPhone, a voz é do sistema e deve funcionar. No Android, depende da voz baixada.
- [ ] Na Conversa, o microfone mostra "Microfone sem internet" e o resto funciona.

## 4. Toque, vibração e mão
- [ ] Android: com "Vibrar de leve ao tocar" ligado, cada toque vibra de leve. Desligado, não vibra.
- [ ] iPhone: a opção de vibrar não aparece e há o aviso de que o iPhone não permite.
- [ ] Segurar uma frase abre as ações, sem aparecer o menu de copiar ou traduzir.
- [ ] Em Organizar, dá para arrastar uma frase pela alça com o dedo, inclusive numa lista que precisa rolar.
- [ ] Com mão direita e esquerda, Escrever e Palco ficam do lado do polegar.

## 5. Palco, atendente e destaque
- [ ] O Palco com uma palavra e com uma frase longa nunca quebra palavra no meio.
- [ ] Girar o celular no Palco ajusta o tamanho da frase.
- [ ] "Virar" mostra a frase de cabeça para baixo para o atendente, com a linha de apoio.
- [ ] A palavra falada acende. Se não acender no iPhone, é o esperado: o destaque se desliga sozinho, sem errar.

## 6. Emergência
- [ ] O toque na sirene pede confirmação. Segurar por 1 segundo abre direto.
- [ ] As frases de emergência falam mais devagar e no volume máximo.
- [ ] "Repetir a cada 6 segundos" repete até tocar em Parar. iPhone: confira se a repetição continua sem novo toque.
- [ ] "Minha ficha" aparece virada para quem está ajudando.
- [ ] Os botões de ligar pedem confirmação. Só depois de confirmar o discador abre com o número. Não complete a ligação para 192, 193 ou 190: cancele no discador.

## 7. Câmera, QR e pacotes
- [ ] Ajustes, Compartilhar frases, um contexto: aparece o QR.
- [ ] Com outro celular, a câmera do sistema lê o QR e abre o Ecoa com a prévia do pacote.
- [ ] Adicionar inclui as frases. Abrir o mesmo link de novo mostra "Você já tinha todas estas frases".
- [ ] Substituir mostra quantas frases saem e troca só aquele contexto.
- [ ] "Copiar link" e "Compartilhar link" mandam um link que, aberto no outro celular, mostra a prévia. Teste pelo WhatsApp.
- [ ] Android, Chrome: "Ler QR de um pacote" abre a câmera e lê o QR. No iPhone esse botão não aparece.
- [ ] Um pacote grande, como "Escolher" com 40 frases, oferece arquivo em vez de QR. "Compartilhar arquivo" funciona.

## 8. Teclado virtual e acessibilidade
- [ ] Em Escrever, com o teclado aberto, a doca some e o campo e os botões continuam visíveis.
- [ ] iPhone com VoiceOver e Android com TalkBack: os cartões leem a frase, e as lacunas leem "escolher Lugares".
- [ ] Com o tamanho de texto do sistema no máximo, nada sai da tela.
- [ ] Com "Reduzir movimento" ligado no sistema, o cartão fica lima ao falar, sem arcos se mexendo.

## Problemas encontrados

| Aparelho | Item | O que aconteceu |
|---|---|---|
| | | |
