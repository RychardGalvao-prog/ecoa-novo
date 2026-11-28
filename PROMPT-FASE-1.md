Leia o CLAUDE.md inteiro antes de qualquer coisa. Ele tem as regras do projeto e vale para todas as fases.

Vamos construir do zero a Fase 1 do Ecoa. É um projeto 100% novo: não existe código anterior para consultar. A única coisa que vem pronta é a pasta assets/brand, com logos, ícones de PWA e favicons.

## Funcionalidades da Fase 1
- Frases prontas organizadas por contexto: secretaria, biblioteca, RU, social e emergência. Escreva um conjunto inicial de frases curtas, naturais e úteis para a rotina de um estudante na UFMA.
- Respostas rápidas sempre à mão: Sim, Não, Obrigado(a), Não entendi.
- Frase de abertura editável, do tipo "Olá! Eu me comunico por esta tela.", com saudação conforme o horário.
- Tela de digitar uma frase livre e falar, com histórico das últimas frases e opção de salvar como frase fixa.
- Criar, editar, remover (com desfazer) e restaurar frases padrão.
- Modo Palco: a frase em tela cheia, enorme, para mostrar ao atendente, com toque no centro para repetir a fala.
- Ajustes: tema (claro, escuro, alto contraste), cor de destaque, tamanho do texto, tamanho dos botões, voz, velocidade e tom, exportar e importar frases.
- Boas-vindas curta no primeiro acesso.
- PWA instalável e offline.

## Armadilhas que esta fase precisa evitar
1. Pouco espaço útil: barras fixas comendo a tela. A tela de frases deve dar pelo menos 60% da altura às frases, com no máximo duas áreas fixas.
2. Cartões todos iguais e texto pequeno. Crie hierarquia: frases fixadas ou mais usadas em destaque, as demais em grade.
3. Cabeçalho apertado. No cabeçalho, só o logo horizontal e o essencial.
4. Chips de categoria cortados nas bordas sem indicar rolagem, e menu de copiar/traduzir aparecendo ao tocar em controles.
5. Modo Palco instável. O ajuste de fonte precisa ser robusto: nunca quebrar palavra no meio, de 1 a 25 palavras, retrato e paisagem, teclado virtual aberto, girando a tela. Botão de fechar sempre visível.

## O eco
É a prioridade de identidade desta fase. Antes de implementar, me proponha 2 ou 3 variações do efeito de eco (descrição curta + protótipo isolado numa página de teste) para eu escolher. Todas a partir do desenho do símbolo, só com CSS ou Web Animations API, com versão sem movimento para prefers-reduced-motion.

## Preparação para as próximas fases (não implementar agora)
- Frase com id, texto, categoria, ícone, cor opcional e suporte a variáveis tipo {nome}.
- Perfis de contexto como lista de ids de frases fixadas.
- Tema e paleta em tokens CSS, prontos para a cor de destaque personalizada.
- Animações isoladas em js/animacoes.js e css/animacoes.css.

## Ordem de trabalho
1. Leia o CLAUDE.md e o assets/brand/LEIA-ME.txt, e liste o que tem em assets/brand.
2. Abra as duas referências do Awwwards no navegador e anote em poucas linhas o que vai aproveitar de cada uma.
3. Use a skill frontend-design para definir a direção estética (fonte de título, escala tipográfica, ritmo, formas, conjunto de ícones) e me mostre antes de codar.
4. Me apresente o plano da Fase 1 (estrutura de pastas, telas, modelo de dados) e espere meu ok.
5. Implemente tela por tela, verificando cada uma pelo Playwright MCP como descrito no CLAUDE.md.
6. Feche com README curto (como rodar e testar offline), capturas dos três temas e lista de limitações.
