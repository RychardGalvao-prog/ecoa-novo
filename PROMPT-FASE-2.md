Releia o CLAUDE.md e o README.md antes de começar. A Fase 1 está concluída e esta é a Fase 2: personalização. O objetivo é que cada pessoa sinta que o Ecoa é dela, sem perder a simplicidade de uso no dia a dia.

## Regra desta fase sobre decisões
Na Fase 1 você escolheu a variação do eco sozinho para não travar. Nesta fase, quando uma decisão for minha (visual, texto que o usuário vê, comportamento padrão), pare e me pergunte com as opções e sua recomendação. Siga trabalhando em outra parte enquanto espera, mas não decida por mim.

## Antes das novidades: pendências da Fase 1
1. Barras flutuantes: a barra de fala e o aviso de desfazer não podem cobrir cartões. Reserve o espaço quando estiverem visíveis ou acomode de outro jeito, sem mudar o layout de forma brusca.
2. Agradecimento: "Obrigado" ou "Obrigada" passa a ser escolhido no onboarding (e continua editável nos Ajustes). O botão mostra e fala a forma escolhida.
3. Ambiente de teste: verifique se o Playwright MCP está disponível agora (/mcp). Se estiver, use ele nas verificações desta fase.

## Funcionalidades da Fase 2

### 1. Onboarding que monta o app
Substitui as boas-vindas atuais. Em poucas telas curtas, puláveis e editáveis depois:
- Nome (opcional), curso (opcional) e forma do agradecimento.
- Como a pessoa prefere se comunicar: tocar em frases prontas, digitar, ou os dois. Isso define a aba inicial e o peso de cada área.
- Lugares que mais frequenta na UFMA (secretaria, biblioteca, RU, social, outros). Isso define os contextos em destaque e as frases fixadas iniciais.
- Tema, tamanho do texto e voz, com prévia ao vivo e o eco tocando na prévia.
No fim, uma tela de "seu Ecoa está pronto" mostrando o resultado. Quem já usa o app não perde nada: a migração do esquema preserva os dados e marca o onboarding como feito.

### 2. Frases com variáveis e cartão de apresentação
- Interface para inserir {nome}, {curso} e variáveis criadas pelo usuário (ex.: {matricula}) ao editar uma frase, como chips tocáveis, sem a pessoa digitar chaves.
- Variável vazia nunca é falada como "chave nome": a frase esconde o trecho ou pede para preencher.
- Cartão de apresentação: um cartão especial, fixo no topo quando ativado, com nome, curso e o que a pessoa quiser mostrar (ex.: "Eu me comunico por esta tela, pode falar normalmente que eu entendo"). Tem o próprio modo Palco.

### 3. Cartões personalizáveis
- Cor do cartão (a partir da paleta gerada, sempre passando no contraste), ícone (do conjunto Phosphor do projeto) e foto opcional.
- Fotos: redimensionar e comprimir no aparelho (canvas, WebP ou JPEG, lado máximo em torno de 320px) e guardar no IndexedDB, nunca no localStorage. Exportar/importar backup inclui as fotos.
- Reordenar frases arrastando, com alternativa acessível por botões (mover para cima/baixo) para quem não consegue arrastar.

### 4. Estilos de exibição
- Pelo menos: grade (atual), lista, só ícone/foto com texto curto, e texto grande. Aplicável por contexto ou globalmente.
- Mão dominante: destro, canhoto ou centralizado, trazendo doca e ações principais para o lado do polegar.

### 5. Perfis por contexto
- Interface para os perfis que já existem no modelo de dados: "Dia de prova", "Biblioteca", "RU", criar, renomear, apagar.
- Cada perfil define frases fixadas, respostas rápidas da doca e, opcionalmente, voz.
- Troca de perfil em um toque, visível no topo da tela de frases.

### 6. Voz, háptica e som
- Voz, velocidade e tom por perfil, com padrão global.
- Vibração leve ao tocar (navigator.vibrate quando existir; no iPhone não existe, então a opção some ou avisa).
- Som discreto opcional no início da fala, gerado com Web Audio API (sem arquivo de áudio), coerente com o eco.
- Tudo desligável, respeitando prefers-reduced-motion e o modo silencioso de cada pessoa.

## Regras que continuam valendo
Tudo do CLAUDE.md: sem dependências, só CSS e Web Animations API, offline, 48px de toque, contraste, três temas, português. Cada arquivo novo entra no cache e a versão do sw.js sobe. O esquema de dados sobe de versão com migração testada (dados da Fase 1 abrem sem perda).

## Ordem de trabalho
1. Me apresente o plano da Fase 2: telas novas, mudanças no modelo de dados e na migração, onde cada personalização aparece na interface. Espere meu ok.
2. Resolva as pendências da Fase 1.
3. Implemente na ordem: onboarding, variáveis e cartão de apresentação, perfis, cartões personalizáveis, estilos de exibição, voz/háptica/som.
4. Depois de cada item, verifique em 390x844 e 360x740 nos três temas, com captura, e corrija antes de seguir.
5. Teste a migração: dados criados na Fase 1, incluindo um backup JSON exportado nela, precisam abrir certos na Fase 2.
6. Feche atualizando o README (decisões, limitações) e com as capturas novas em docs/capturas/fase-2/.
