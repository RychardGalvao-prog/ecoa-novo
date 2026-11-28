# Ecoa: plano da Fase 2 (aprovado com todas as recomendações e implementado; ver README)

Objetivo: cada pessoa sente que o Ecoa é dela, sem perder a simplicidade do dia a dia.
As decisões que são suas estão marcadas como **D1, D2...** e reunidas no fim, com opções e recomendação.

## 0. Ambiente
- **Playwright MCP continua indisponível** nesta sessão. Para ativar: `claude mcp add playwright -- npx @playwright/mcp@latest` e reiniciar a sessão. Sem ele, sigo com playwright-core e Edge, como na Fase 1.

## 1. Pendências da Fase 1
- **Barras flutuantes (D1):** a barra de fala e o aviso de desfazer deixam de flutuar sobre os cartões.
- **Agradecimento (D2):** escolhido no onboarding, editável nos Ajustes. O botão mostra e fala a forma escolhida.

## 2. Modelo de dados: versão 2 do esquema
```js
{
  versaoEsquema: 2,
  onboardingFeito: true,              // era boasVindasVistas
  frases: [{ id, texto, categoria, icone, cor, foto, textoCurto, padrao, usos, ultimoUso, criadaEm }],
  //   cor: id de um tom da paleta do cartão (D12) ou null
  //   foto: id da foto no IndexedDB ou null
  //   textoCurto: rótulo para o estilo "ícones" ou null (usa as primeiras palavras)
  categorias: [{ id, nome, icone, estilo: null }],   // estilo próprio do contexto (D9)
  variaveis: [{ chave: 'nome', rotulo: 'Nome', valor: '' }, { chave: 'curso', ... }, ...],
  apresentacao: { ativa: false, mostrarNome: true, mostrarCurso: true, texto: '...' },
  respostas: [{ id, rotulo, texto, icone }],          // banco de respostas rápidas
  perfis: [{ id, nome, icone, fixadas: [], respostas: [4 ids], voz: null | { vozURI, velocidade, tom } }],
  perfilAtivo: 'geral',
  abertura: { texto, saudacaoPorHorario },
  historico: [...],
  ajustes: {
    ...os da Fase 1,
    agradecimento: 'obrigado' | 'obrigada' | ... (D2),
    modoComunicacao: 'tocar' | 'digitar' | 'ambos',
    estiloExibicao: 'grade' | 'lista' | 'icones' | 'grande',
    mao: 'destro' | 'canhoto' | 'centro',
    vibracao: true | false,
    som: true | false,
  },
}
```

### Migração 1 para 2
- `boasVindasVistas` vira `onboardingFeito`. Quem já usa não vê o onboarding.
- `variaveis` de objeto vira lista, preservando valores.
- Cada perfil ganha `respostas` com as quatro atuais e `voz: null`.
- Frases ganham `foto: null` e `textoCurto: null`. Categorias ganham `estilo: null`.
- `respostasRapidas` vira o banco `respostas`, com mais opções prontas.
- `agradecimento: 'neutro'` vira a forma padrão definida em D2.
- Testes: dados reais da Fase 1 no localStorage e o backup JSON exportado na Fase 1 abrem sem perda. Escrevo um teste automático com os dois casos.

### Fotos
- Redimensiono no aparelho com canvas, lado máximo de 320px, WebP com JPEG como reserva.
- Guardo no IndexedDB, banco `ecoa`, depósito `fotos`. Nada de foto no localStorage.
- O backup exportado inclui as fotos em base64. A importação as devolve ao IndexedDB.

## 3. Telas novas e onde cada personalização aparece

### Onboarding (substitui as boas-vindas)
Seis telas curtas com Voltar, Continuar e Pular. A sequência é real, então a numeração dos passos faz sentido.
1. **Começo:** logo completo, "Vamos montar o seu Ecoa", Começar ou Pular tudo.
2. **Sobre você:** nome e curso, os dois opcionais, e a forma do agradecimento.
3. **Como você prefere se comunicar:** tocar em frases, digitar ou os dois (D11).
4. **Lugares que você mais frequenta:** secretaria, biblioteca, RU, social e outros, com escolha múltipla. "Outros" pede um nome e cria o contexto. A escolha ordena os contextos e define as fixadas iniciais.
5. **Aparência e voz:** tema, tamanho do texto e voz. A prévia ao vivo mostra um cartão que fala com o eco ao tocar.
6. **Seu Ecoa está pronto:** uma miniatura da tela inicial montada com as escolhas.

Nos Ajustes entra "Refazer a configuração inicial", que reaproveita as respostas já dadas.

### Variáveis e cartão de apresentação
- **Editor de frase:** abaixo do campo, chips "Nome", "Curso", as variáveis criadas e "+ Nova". Tocar num chip insere a variável no ponto do cursor. Embaixo, uma prévia mostra o que vai ser falado (D5).
- **Variável vazia (D4):** nunca é falada como "chave nome".
- **Seus dados:** nova seção nos Ajustes para nome, curso e variáveis próprias, como matrícula. Dá para criar, renomear e apagar.
- **Cartão de apresentação (D3):** fixo no topo da tela de frases quando ativado. Mostra nome, curso e um texto livre, tem o próprio botão de Palco e fala ao tocar.

### Perfis
- **Seletor (D7):** um toque mostra os perfis e outro troca.
- **Tela Perfis** (`#perfis`): lista com criar, renomear, apagar e escolher ícone.
- **Cada perfil define:** as quatro respostas da doca, escolhidas do banco ou criadas, e a voz, que pode ser a padrão ou uma própria com velocidade e tom.
- **Frases fixadas:** fixar uma frase vale para o perfil ativo, como já acontece.
- **Perfis iniciais (D6).**

### Cartões personalizáveis
- **Editor de frase:** ganha Cor (D12), Ícone com o conjunto atual e Foto (escolher, tirar ou remover).
- **Organizar:** um modo por contexto, aberto pela folha de exibição (D9). Os cartões ganham alça de arrastar e botões "Mover para cima" e "Mover para baixo". A animação de troca usa só transform.

### Estilos de exibição
- **Grade:** o atual.
- **Lista:** uma coluna, texto à esquerda, mais frases por tela.
- **Ícones:** foto ou ícone grande com texto curto, em 3 colunas.
- **Texto grande:** uma coluna com a fonte do destaque.
- **Escopo:** o estilo vale para todos os contextos ou só para um (D9).
- **Mão dominante (D8):** destro, canhoto ou centralizado.

### Voz, háptica e som
- **Voz por perfil:** com o padrão global como reserva.
- **Vibração leve ao tocar:** a opção some quando o navegador não tem `navigator.vibrate`, como no iPhone. Nesse caso aparece uma linha explicando por quê.
- **Som de início da fala:** gerado com Web Audio, dois toques curtos e suaves que descem de tom, como um eco, em volume baixo. Uso `navigator.audioSession.type = 'ambient'` quando existir, para respeitar o modo silencioso do iPhone.
- **Seção "Toque e som" nos Ajustes:** liga e desliga cada um e tem "Ouvir o som". Os padrões estão em D10.

## 4. Arquivos novos
- `js/telas/onboarding.js` (substitui boas-vindas.js), `js/telas/perfis.js`.
- `js/fotos.js` (IndexedDB e redimensionamento), `js/variaveis.js`, `js/retorno.js` (vibração e som).
- `js/organizar.js` (arrastar e mover por botões).
- Todos entram no cache, e `VERSAO` sobe para `ecoa-v2`.

## 5. Ordem de execução depois do ok
1. Pendências da Fase 1.
2. Esquema 2, migração e teste de migração.
3. Onboarding.
4. Variáveis e cartão de apresentação.
5. Perfis.
6. Cartões personalizáveis.
7. Estilos de exibição e mão dominante.
8. Voz, háptica e som.

Cada item é verificado em 390x844 e 360x740 nos três temas, com capturas em docs/capturas/fase-2/. No fim atualizo o README.

## 6. Decisões suas
| | Decisão | Opções | Recomendo |
|---|---|---|---|
| D1 | Barras flutuantes | A: a barra entra na doca, que cresce uma linha enquanto ela existe. B: espaço reservado no fim da lista. C: a doca vira a barra por alguns segundos. | A |
| D2 | Formas do agradecimento | Obrigado e Obrigada. Ou essas duas e uma neutra, "Agradeço". | Com a neutra |
| D3 | Apresentação e abertura | Fundir: o cartão de apresentação ocupa o lugar da abertura quando ativo. Ou manter os dois blocos. | Fundir |
| D4 | Variável vazia | Pedir para preencher na hora, com "Falar sem essa parte". Ou esconder o trecho sempre. | Pedir na hora |
| D5 | Editar variáveis | Campo de texto com chips que inserem e uma prévia do que será falado. Ou editor de blocos. | Campo com chips |
| D6 | Perfis iniciais | Só "Geral", com Dia de prova, Biblioteca e RU como sugestões ao criar. Ou os quatro já criados. | Sugestões |
| D7 | Seletor de perfil | Pílula no topo da tela de frases. Ou no cabeçalho, ao lado do logo. | Pílula |
| D8 | Mão dominante | Destro e canhoto ganham uma coluna de ações na doca, do lado do polegar. Ou só espelhar a doca e os botões. | Coluna de ações |
| D9 | Onde escolher o estilo | Botão "Exibição" no fim dos contextos, com escopo e Organizar. Ou só nos Ajustes. | Botão Exibição |
| D10 | Padrões de vibração e som | Vibração ligada e som desligado. Ou os dois desligados. | Vibração ligada e som desligado. Com prefers-reduced-motion, a vibração também começa desligada |
| D11 | Modo de comunicação | Tocar abre nas frases. Digitar abre no Escrever com frases como sugestões abaixo. Os dois abre nas frases com um campo compacto no topo. | Como descrito |
| D12 | Cores do cartão | Cinco tons da paleta: padrão, escuro, médio, claro e só contorno. Ou mais tons, também derivados da paleta. | Cinco tons |
