# Ecoa: prancha digital de comunicação com voz

## O que é
PWA de comunicação alternativa (CAA) para estudantes da UFMA com barreiras na comunicação oral. A pessoa toca numa frase e o celular fala por ela. Uso real: celular, de pé, em filas, balcões e corredores, muitas vezes com uma mão só. É um projeto acadêmico de CTS (Tecnologia Assistiva de Baixo Custo), mas precisa ter qualidade de produto.

## Princípio central: o Ecoa ecoa
O nome é o conceito. Toda vez que o app fala, a interface mostra isso: ondas concêntricas nascem do desenho do símbolo (balão de fala com ondas) e se dissipam a partir do cartão tocado, e do centro no Modo Palco. O eco é a assinatura visual do app e aparece com coerência nas boas-vindas, no estado de fala, no Palco e nos microdetalhes de toque. Sutil e elegante, nunca espalhafatoso. Com prefers-reduced-motion, o eco vira uma mudança de cor e contorno, sem movimento.

## Regras inegociáveis de stack
- HTML, CSS e JavaScript puros com módulos ES. Sem framework, sem build, sem dependência npm no app.
- Animações só com CSS (transitions, @keyframes) e Web Animations API, animando apenas transform e opacity. Nenhuma biblioteca de animação sem minha aprovação explícita.
- PWA instalável e 100% offline após o primeiro acesso: manifest e service worker com cache versionado. Todo arquivo novo entra na lista de cache, e qualquer mudança sobe a versão do cache.
- Zero recurso externo em runtime: nada de CDN, Google Fonts ou imagem remota. Fontes subconjuntadas em woff2, ícones em SVG local.
- Voz pela Web Speech API, tratando vozes assíncronas (voiceschanged), iOS/Safari/Brave sem vozes e fala só após gesto do usuário. Mostrar aviso útil quando não houver voz pt-BR.
- Dados no localStorage, com exportar/importar JSON e migração de versão do esquema.
- Nomes de variáveis, funções, arquivos e comentários em português.
- Rodar com `node servidor.mjs 8000` (servidor estático sem dependências).

## Acessibilidade (não é opcional)
- Três temas: claro, escuro e alto contraste. Contraste WCAG AA no mínimo, AAA no texto das frases.
- Área de toque mínima de 48x48px em tudo, inclusive botões secundários.
- Texto das frases com no mínimo 20px no tamanho normal.
- Navegação completa por teclado, foco sempre visível (lima #D4F25A), rótulos ARIA corretos e aria-live no estado de fala.
- user-select: none e touch-action adequado nos controles. Nada de menu de copiar/traduzir ao tocar em botões.
- Layout com dvh e env(safe-area-inset-*). Funcionar com teclado virtual aberto e em paisagem.

## Projeto 100% novo
Nada da versão anterior é reaproveitado: código, CSS, estrutura, textos de interface e frases padrão são escritos do zero. A única exceção são os recursos de marca em assets/brand.

## Identidade visual
- Recursos de marca prontos em assets/brand (ler LEIA-ME.txt). Não redesenhar nem revetorizar logos.
  - ecoa-simbolo.svg (fundo claro), ecoa-simbolo-escuro.svg (tema escuro), ecoa-simbolo-mono.svg (alto contraste, currentColor)
  - ecoa-logo-horizontal.svg (cabeçalho), ecoa-logo-vertical.svg, ecoa-logo-completo.svg (boas-vindas, com slogan)
  - Ícones de PWA, maskable, apple-touch-icon e favicons já prontos.
- Cores oficiais: verde escuro #15402A, verde médio #40684C, verde claro #86A28A, bege #EAE4D7. Lima #D4F25A só para fala e foco.
- O usuário pode escolher uma cor de destaque que gera a interface. O logo continua sempre nas cores oficiais.
- Leitura: Atkinson Hyperlegible. Títulos: uma fonte com personalidade. Ambas de licença aberta, baixadas, subconjuntadas e servidas localmente.
- Ícones: escolher um conjunto de licença aberta, copiar só os SVGs usados para o projeto e manter espessura e tamanho consistentes.
- Referências do Awwwards (copiar linguagem, nunca a stack):
  - Maxima Therapy (maximatherapy.com): tom acolhedor e humano para público neurodivergente, sem visual clínico nem infantil.
  - Planetoño (planetono.space): tipografia ousada, ritmo entre blocos e humor visual.
- Proibido: degradês chamativos, azul "tech", sombras genéricas, glassmorphism, cartões idênticos empilhados, emojis como decoração de interface, cara de template gerado por IA.

## Roadmap
- Fase 1: base, layout novo, identidade, eco, Palco estável, três temas, cor de destaque.
- Fase 2: onboarding que monta o app, frases com variáveis ({nome}, {curso}), cartão de apresentação, cartões personalizáveis (cor, ícone, foto), estilos de exibição, mão dominante, perfis por contexto, voz por contexto, háptica e som.
- Fase 3: frases com lacuna ("Onde fica ___?"), conversa de duas vias, pacotes de frases por QR, atalho de emergência, modo "mostrar ao atendente", destaque da palavra falada (se o navegador suportar).
Implementar só a fase pedida, mas modelar dados e tokens CSS pensando nas próximas.

## Fluxo de trabalho
1. Antes de codar uma fase: plano curto (arquivos, telas, dados, decisões) e esperar meu ok.
2. Usar a skill frontend-design em todo trabalho de interface.
3. Depois de cada tela: abrir pelo Playwright MCP em 390x844 e 360x740, nos três temas, tirar captura, olhar com olho crítico de designer e corrigir antes de seguir. Checar overflow horizontal, toque menor que 48px e contraste.
4. Testar o Palco com frase de 1 palavra e de 25 palavras, em retrato, paisagem e girando a tela.
5. Testar offline: carregar, cortar a rede no navegador e recarregar.
6. Commits pequenos e descritivos em português.
7. Ao fechar uma fase: resumo do que mudou, capturas e lista de limitações conhecidas.
