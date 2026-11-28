# Ecoa: plano da Fase 3 (aprovado com todas as recomendações)

Última fase: os diferenciais e o acabamento para ir ao mundo.
Decisões suas aparecem como **D1, D2...** e estão reunidas no fim, com opções e recomendação.

## 0. Ambiente
- **Playwright MCP agora está ativo.** Uso o MCP nas conferências visuais de cada tela. Para as 6 combinações de tema e tamanho continuo com scripts, que são mais rápidos e repetíveis.

## 1. Pendências da Fase 2
| Limitação | O que faço |
|---|---|
| "Falar sem essa parte" deixa a frase truncada | **Resolvo (D11).** Sai a oração inteira que contém a variável vazia. "Meu nome é {nome}, estudo Letras." vira "Estudo Letras." |
| Pílula de perfil ocupa uma linha em paisagem | **Resolvo (D10).** Em paisagem a pílula vai para a fileira dos contextos. |
| Arrastar testado só com mouse | **Resolvo em parte.** Teste com toque emulado (touchscreen do Playwright). O toque real fica na lista de aparelho. |
| Fotos sem recorte | **Fica de fora.** Um recorte acessível (arrastar e zoom com alternativa por botões) é uma tela nova inteira, maior que uma pendência. |
| Só Chromium, voz não ouvida, vibração e som não sentidos, instalação | **Fica de fora** porque depende de aparelho. Vira itens da lista em docs/teste-em-aparelho.md. |
| Fontes no recorte latino padrão | **Fica de fora.** Sem Python não há fonttools. O recorte atual cobre o português e pesa 76 KB nas duas fontes. |

## 2. Dados: esquema versão 3
```js
{
  versaoEsquema: 3,
  listas: [{ id, nome, icone, opcoes: [{ id, texto }] }],   // lacunas
  respostasAtendente: [{ id, texto }],                       // conversa de duas vias
  ajustes: {
    ...,
    linhaApoio: 'Pode falar normalmente, eu entendo. Eu respondo por esta tela.',
    emergencia: { repetir: false, intervalo: 6 },
    reconhecimentoVoz: false,
  },
}
```
- **Lacuna no texto da frase:** `{?lugares}` aponta para uma lista. Variável continua `{nome}`. O ponto de interrogação separa as duas sem ambiguidade.
- **Ficha de emergência fora do esquema principal:** fica em `ecoa:emergencia`, no localStorage. Assim ela nunca sai em backup nem em pacote por acidente. O Exportar backup ganha a caixa "Incluir minha ficha de emergência", desmarcada.
- **Migração 2 para 3:** acrescenta listas, respostas do atendente e ajustes, e não mexe no resto.
- **Teste da migração:** antes de mudar o esquema, gero dados de referência da Fase 2 (localStorage e backup com foto) com o código atual. O teste automático passa a cobrir Fase 1 e Fase 2.

## 3. Funcionalidades

### 3.1 Frases com lacuna
- **No cartão:** a lacuna aparece como um traço longo tracejado, por exemplo "Onde fica ____?".
- **Ao tocar:** abre uma folha com as opções da lista em cartões grandes, duas colunas, e "Digitar outra" no fim. Tocar numa opção fecha a folha e fala a frase completa. São dois toques, sem digitar.
- **No editor:** um chip "Lacuna" ao lado dos chips de variável abre a escolha da lista e insere a lacuna no cursor. A prévia mostra "Onde fica [lugar]?".
- **Listas editáveis:** nos Ajustes, em "Listas de opções", dá para criar, renomear e apagar listas e opções. A opção digitada em "Digitar outra" pode ser guardada na lista com um toque.
- **Listas e frases iniciais (D3).**

### 3.2 Mostrar ao atendente
- **Tela cheia em duas partes:** a área grande, virada 180°, é para quem está do outro lado. Nela vão a frase em texto grande e a linha de apoio menor embaixo. A faixa estreita de baixo fica na posição normal para o usuário, com Fechar, Repetir e Palco.
- **O texto grande** usa o mesmo ajuste de fonte do Palco, então nunca quebra palavra.
- **Acesso:** botão "Virar para o atendente" no Palco e "Mostrar ao atendente" na folha de ações de qualquer frase.
- **Linha de apoio:** editável nos Ajustes. O texto padrão está em D6.

### 3.3 Atalho de emergência
- **Onde fica e como ativa:** ver D1.
- **Tela de emergência:** sempre em alto contraste, preto com contornos brancos e lima, qualquer que seja o tema.
  - Frases grandes em lista (D2).
  - Interruptor "Repetir até eu parar".
  - Botão "Minha ficha", que mostra a ficha virada para quem está ajudando.
  - Atalhos de ligação: SAMU 192, Bombeiros 193, Polícia 190 e o contato de confiança.
- **Fala de urgência:** volume máximo, velocidade 0,9 para ser entendida no barulho, e a voz do perfil.
- **Ligação:** sempre passa por uma confirmação grande, "Ligar para 192, SAMU?". Só a confirmação abre o link `tel:`. O app nunca liga sozinho.
- **Ficha:** nome, contato de confiança (nome e telefone) e um campo livre, como condições, alergias ou "sou autista". Tudo opcional. Ela é editada nos Ajustes e também pela própria tela de emergência.

### 3.4 Conversa de duas vias
- **Tela dividida:** a metade de cima, virada 180°, é do atendente. A de baixo é do usuário. Funciona com o celular deitado no balcão.
- **Parte do atendente:** mostra em destaque a última frase do usuário. Tem respostas prontas grandes (D5), "Digitar" e, quando ativado, o microfone.
- **Parte do usuário:** mostra a última resposta do atendente em texto grande e o histórico da conversa, que dá para rolar. Embaixo ficam as fixadas do perfil, as quatro respostas da doca, "Escrever" e "Encerrar".
- **Fala:** o que o usuário toca é falado e aparece para o atendente. O que o atendente toca não é falado, só aparece para o usuário.
- **Microfone (reconhecimento de voz):** desligado por padrão nos Ajustes. Só aparece se o navegador tiver `SpeechRecognition`. O rótulo diz "Precisa de internet". Sem conexão, o botão fica desativado e explica o porquê. O resto do modo é 100% offline.
- **Acesso:** ver D4.
- **Histórico:** fica só na sessão da conversa. Ao encerrar, o app pergunta se a pessoa quer guardar as frases dela no histórico do Escrever.

### 3.5 Pacotes de frases
- **Exportar** (Ajustes, em "Compartilhar frases"): a pessoa escolhe um contexto, as fixadas de um perfil ou uma seleção marcada à mão. O app gera o pacote.
- **Conteúdo do pacote:** só texto, contexto, ícone, cor, texto curto e as listas de lacuna usadas. Nunca entram fotos, valores de variáveis, ficha nem histórico. As variáveis seguem como `{nome}`, sem valor.
- **Formato:** JSON compactado com `CompressionStream('deflate-raw')`, em base64url, no fragmento: `https://…/#pacote=…`. O fragmento nunca vai ao servidor.
- **QR:** gerado por `js/qr.js`, um codificador escrito do zero (modo byte, correção nível M, máscara escolhida pela penalidade). Acima de cerca de 1.200 caracteres de link, o QR fica denso demais para ler da tela. Aí o app oferece arquivo `.json` e o compartilhamento do sistema (`navigator.share`), quando existir.
- **Teste do QR:** `ferramentas/testar-qr.mjs` decodifica os QR gerados com o leitor jsQR, instalado só na pasta temporária de teste, nunca no app. Cobre tamanhos pequenos, médios e no limite, com acentos.
- **Importar:** ao abrir um link de pacote, aparece uma prévia com nome, quantidade e lista das frases. As opções são Adicionar, Substituir (D7) e Cancelar. Arquivo também se importa pelos Ajustes.
- **Ler QR pela câmera:** o botão "Ler QR" só aparece onde existir `BarcodeDetector`, como no Chrome do Android. No iPhone, a câmera do sistema lê o QR e abre o link.

### 3.6 Destaque da palavra falada
- **Onde:** no Palco e no Mostrar ao atendente, cada palavra vira um elemento próprio. O evento `boundary` com `charIndex` acende a palavra.
- **Detecção:** se a primeira fala terminar sem nenhum `boundary` de palavra, o destaque se desliga para aquela voz e fica lembrado. Nada de estimar tempo.
- **Visual:** ver D8.
- **Sem movimento:** é só troca de cor, sem animação.

## 4. Acabamento final
- **Acessibilidade:**
  - Revisão por leitor de tela: rótulos, ordem de foco e aria-live em todas as telas novas.
  - Navegação só por teclado em todos os fluxos.
  - Telas viradas 180° têm a ordem de leitura do usuário primeiro.
- **Zoom de 200%:** testo de dois jeitos. No computador, uma janela de 1280px com zoom de 200%. No celular, texto Enorme somado ao aumento de texto do navegador. Nos dois, procuro overflow e controle cortado.
- **prefers-reduced-motion:** conferido em todas as telas novas.
- **Desempenho:**
  - Meço o peso total da primeira carga, bruto e com gzip.
  - Meço o tempo até a primeira pintura em CPU 4x mais lenta e rede 3G emulada.
  - O inline script do `index.html` vira arquivo, por causa do cabeçalho de segurança da Vercel.
- **Aparelho real:** a lista fica em docs/teste-em-aparelho.md, curta e em checkboxes. Cobre voz, instalação, offline, vibração, câmera, QR, links de pacote e emergência, no iPhone e no Android.
- **Vercel:** `vercel.json` sem build.
  - `sw.js` com `Cache-Control: no-cache` e `Service-Worker-Allowed: /`.
  - Manifest com `application/manifest+json`.
  - Assets com cache longo.
  - CSP `default-src 'self'`.
  - `Permissions-Policy` liberando câmera e microfone só para o próprio site.
  - Nada é publicado sem seu ok.

## 5. Arquivos novos
- **Módulos do app:** `js/lacunas.js`, `js/qr.js`, `js/pacotes.js`, `js/destaque.js`, `js/emergencia-dados.js`.
- **Telas:** `js/telas/atendente.js`, `js/telas/emergencia.js`, `js/telas/conversa.js`, `js/telas/pacotes.js`.
- **Ferramentas:** `ferramentas/testar-qr.mjs` e `ferramentas/medir-peso.mjs`.
- **Publicação e documentação:** `vercel.json` e `docs/teste-em-aparelho.md`.
- **Cache:** todos os arquivos do app entram no cache, e `VERSAO` sobe para `ecoa-v3`.

## 6. Ordem depois do ok
1. Pendências.
2. Esquema 3 e migração.
3. Lacunas.
4. Mostrar ao atendente.
5. Emergência.
6. Conversa.
7. Pacotes e QR.
8. Destaque.
9. Acabamento.
10. README, capturas em docs/capturas/fase-3/ e a lista de aparelho.

Cada item é verificado em 390x844 e 360x740 nos três temas.

## 7. Decisões suas

**D1. Acesso à emergência**
- A: um botão com ícone de sirene no cabeçalho, em todas as telas. Toque simples abre uma confirmação grande, e toque longo de 1 segundo abre direto, com um anel enchendo. Em telas abaixo de 380px, "Escrever" fica só com o ícone para caber.
- B: toque longo no logo. Não aparece na tela, então é pouco descobrível.
- C: item fixo na doca. Ocupa espaço fixo novo, o que o prompt proíbe.
- **Recomendo A.**

**D2. Frases da tela de emergência**
- Preciso de ajuda.
- Chame alguém, por favor.
- Estou passando mal.
- Não consigo falar, mas entendo tudo.
- Preciso de um lugar calmo.
- Ligue para o meu contato de confiança.
- **Recomendo estas, editáveis depois.**

**D3. Lacunas iniciais**
- Lista "Lugares": a biblioteca, o RU, o banheiro, a secretaria do curso, a coordenação, a sala de aula, a saída, o ponto de ônibus.
- Lista "Pessoas": a coordenação, o professor, a professora, a secretaria, alguém da acessibilidade, o atendente.
- Lista "No RU": uma refeição, o almoço, o jantar, água, a sobremesa, um talher.
- Frases novas: "Onde fica {?lugares}?" no Social, "Preciso falar com {?pessoas}." na Secretaria e "Quero {?ru}, por favor." no RU.
- **Recomendo assim.**

**D4. Acesso à conversa**
- A: botão "Conversar" ao lado da pílula de perfil, no topo das frases, e também no Palco.
- B: só nos Ajustes.
- **Recomendo A.**

**D5. Respostas prontas do atendente**
- Sim, Não, Aguarde um momento, Volte amanhã, Procure outro setor, Pode repetir?, Está tudo certo, Vou verificar.
- **Recomendo estas, editáveis.**

**D6. Mostrar ao atendente: texto e layout**
- Linha de apoio padrão: "Pode falar normalmente, eu entendo. Eu respondo por esta tela."
- Layout: área grande virada para o atendente e faixa de controles do usuário embaixo, na posição normal.
- **Recomendo este texto e este layout.**

**D7. "Substituir" ao importar um pacote**
- A: troca as frases dos contextos que vêm no pacote. As frases dos outros contextos ficam.
- B: troca todas as frases do app.
- **Recomendo A, menos destrutivo.** Antes de trocar, o app mostra quantas frases saem.

**D8. Destaque da palavra falada**
- A: fundo lima atrás da palavra, coerente com "lima é a voz".
- B: só sublinhado grosso.
- **Recomendo A.** No alto contraste fica lima com texto preto.

**D9. Repetição automática na emergência**
- Fala a cada 6 segundos até tocar em Parar.
- Começa desligada e a pessoa liga na própria tela.
- **Recomendo assim.**

**D10. Pílula de perfil em paisagem**
- Vai para a fileira dos contextos, antes do botão Exibição.
- **Recomendo.**

**D11. "Falar sem essa parte"**
- Remove a oração inteira que contém a variável vazia, em vez de só a variável.
- **Recomendo.**
