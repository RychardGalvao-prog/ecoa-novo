// Conteúdo inicial do Ecoa: contextos, frases padrão, respostas rápidas, listas de lacuna,
// respostas do atendente, frases de emergência e textos padrão.
// Frases padrão têm id estável (p-<contexto>-<posição>) para poderem ser restauradas;
// por isso frases novas sempre entram no FIM da lista de cada contexto.
// Só dados, sem lógica. Os textos com {?lista} são frases com lacuna (ver lacunas.js).
// Quem usa: migracoes.js (dados iniciais e migrações), estado.js (restaurar padrões, agradecimento)
// e as telas de onboarding, perfis, diálogos, ajustes e emergência.

export const CATEGORIAS = [
  { id: 'secretaria', nome: 'Secretaria', icone: 'identification-card' },
  { id: 'biblioteca', nome: 'Biblioteca', icone: 'books' },
  { id: 'ru', nome: 'RU', icone: 'fork-knife' },
  { id: 'social', nome: 'Social', icone: 'chats-circle' },
  { id: 'emergencia', nome: 'Emergência', icone: 'first-aid' },
];

const porCategoria = {
  secretaria: [
    'Vim resolver uma questão da minha matrícula.',
    'Preciso de uma declaração de vínculo.',
    'Quero pedir meu histórico escolar.',
    'Pode me explicar isso por escrito?',
    'Qual é o prazo para entregar esse documento?',
    'Isso pode ser pedido pelo SIGAA?',
    'Preciso falar com a coordenação do meu curso.',
    'Onde eu faço o trancamento de disciplina?',
    'Preciso falar com {?pessoas}.',
  ],
  biblioteca: [
    'Quero pegar este livro emprestado.',
    'Vim devolver este livro.',
    'Pode renovar meu empréstimo?',
    'Onde fica este livro?',
    'Tem alguma sala de estudo livre?',
    'Como entro no wi-fi daqui?',
  ],
  ru: [
    'Uma refeição, por favor.',
    'Sem carne, por favor.',
    'Qual é o cardápio de hoje?',
    'Isso tem glúten ou lactose?',
    'Pode colocar um pouco mais?',
    'É só isso, por favor.',
    'Onde fica a fila?',
    'Quero {?ru}, por favor.',
  ],
  social: [
    'Oi! Tudo bem?',
    'Eu falo por esta tela. Pode esperar eu digitar?',
    'Pode repetir mais devagar?',
    'Prazer em te conhecer.',
    'Posso sentar aqui?',
    'Vamos fazer o trabalho juntos?',
    'Me manda uma mensagem no celular?',
    'Até mais!',
    'Onde fica {?lugares}?',
  ],
  emergencia: [
    'Preciso de ajuda, por favor.',
    'Não estou me sentindo bem.',
    'Chame alguém para me ajudar.',
    'Preciso de um lugar calmo agora.',
    'Não sei onde estou. Pode me ajudar?',
    'Ligue para o meu contato de emergência.',
    'Por favor, ligue para o SAMU, número 192.',
  ],
};

export const FRASES_PADRAO = Object.entries(porCategoria).flatMap(([categoria, textos]) =>
  textos.map((texto, i) => ({
    id: `p-${categoria}-${i + 1}`,
    texto,
    categoria,
    icone: null, // null usa o ícone do contexto
    cor: null, // tom do cartão (TONS_CARTAO); null usa o tom padrão
    padrao: true,
  })),
);

/** Fixadas de saída no perfil geral: as que mais servem em qualquer lugar. */
export const FIXADAS_PADRAO = ['p-social-3', 'p-secretaria-4', 'p-social-2', 'p-emergencia-1'];

/** Banco de respostas rápidas. Cada perfil escolhe quatro para a doca. */
export const RESPOSTAS = [
  { id: 'sim', rotulo: 'Sim', texto: 'Sim.', icone: 'check' },
  { id: 'nao', rotulo: 'Não', texto: 'Não.', icone: 'x' },
  { id: 'obrigado', rotulo: 'Obrigado', texto: 'Obrigado.', icone: 'hand-heart' },
  { id: 'nao-entendi', rotulo: 'Não entendi', texto: 'Não entendi. Pode repetir, por favor?', icone: 'question' },
  { id: 'espera', rotulo: 'Espera', texto: 'Só um momento, por favor.', icone: 'hourglass' },
  { id: 'repetir', rotulo: 'Repete?', texto: 'Pode repetir, por favor?', icone: 'arrow-clockwise' },
  { id: 'tudo-bem', rotulo: 'Tudo bem', texto: 'Tudo bem.', icone: 'thumbs-up' },
  { id: 'vou-escrever', rotulo: 'Vou escrever', texto: 'Espera, vou escrever.', icone: 'keyboard' },
  { id: 'ajuda', rotulo: 'Ajuda', texto: 'Preciso de ajuda, por favor.', icone: 'warning' },
];

/** As quatro respostas da doca num perfil novo (grade 2x2). */
export const RESPOSTAS_DOCA_PADRAO = ['sim', 'nao', 'obrigado', 'nao-entendi'];

/** Formas do agradecimento. A resposta 'obrigado' do banco usa a forma escolhida. */
export const AGRADECIMENTOS = {
  obrigado: { rotulo: 'Obrigado', texto: 'Obrigado.' },
  obrigada: { rotulo: 'Obrigada', texto: 'Obrigada.' },
  agradeco: { rotulo: 'Agradeço', texto: 'Agradeço.' },
};

/** Sugestões oferecidas ao criar um perfil (não são criadas sozinhas). */
export const SUGESTOES_PERFIL = [
  {
    nome: 'Dia de prova',
    icone: 'exam',
    fixadas: ['p-social-3', 'p-secretaria-4', 'p-emergencia-4', 'p-social-2'],
    respostas: ['sim', 'nao', 'espera', 'repetir'],
  },
  {
    nome: 'Biblioteca',
    icone: 'books',
    fixadas: ['p-biblioteca-1', 'p-biblioteca-2', 'p-biblioteca-3', 'p-biblioteca-4'],
    respostas: ['sim', 'nao', 'obrigado', 'espera'],
  },
  {
    nome: 'RU',
    icone: 'fork-knife',
    fixadas: ['p-ru-1', 'p-ru-2', 'p-ru-3', 'p-ru-4'],
    respostas: ['sim', 'nao', 'obrigado', 'tudo-bem'],
  },
];

/** Ícones que a pessoa pode escolher para um perfil. */
export const ICONES_PERFIL = ['user-circle', 'exam', 'books', 'fork-knife', 'student', 'chats-circle', 'star', 'heart', 'first-aid', 'map-pin'];

/** Tons do cartão: todos saem da paleta do tema, então o contraste já está garantido. */
export const TONS_CARTAO = [
  { id: null, nome: 'Padrão' },
  { id: 'escuro', nome: 'Escuro' },
  { id: 'medio', nome: 'Médio' },
  { id: 'claro', nome: 'Claro' },
  { id: 'contorno', nome: 'Contorno' },
];

/** Frase de abertura: o cartão do topo da tela de frases, para se apresentar a quem não conhece o app. */
export const ABERTURA_PADRAO = 'Eu me comunico por esta tela. Pode falar comigo normalmente.';

/** Variáveis que sempre existem. Os valores vêm do onboarding; {nome} e {curso} não podem ser apagadas. */
export const VARIAVEIS_PADRAO = [
  { chave: 'nome', rotulo: 'Nome', valor: '' },
  { chave: 'curso', rotulo: 'Curso', valor: '' },
];

/** Ícones que a pessoa pode escolher para uma frase. */
export const ICONES_FRASE = [
  'chat-text',
  'star',
  'heart',
  'question',
  'map-pin',
  'clock',
  'calendar-blank',
  'books',
  'fork-knife',
  'coffee',
  'bus',
  'money',
  'printer',
  'wifi-high',
  'phone',
  'warning',
];

/* Fase 3 */

/** Listas de opções para as lacunas: {?lugares} numa frase abre a lista "lugares". */
export const LISTAS_PADRAO = [
  {
    id: 'lugares',
    nome: 'Lugares',
    icone: 'map-pin',
    opcoes: ['a biblioteca', 'o RU', 'o banheiro', 'a secretaria do curso', 'a coordenação', 'a sala de aula', 'a saída', 'o ponto de ônibus'],
  },
  {
    id: 'pessoas',
    nome: 'Pessoas',
    icone: 'user-circle',
    opcoes: ['a coordenação', 'o professor', 'a professora', 'a secretaria', 'alguém da acessibilidade', 'o atendente'],
  },
  {
    id: 'ru',
    nome: 'No RU',
    icone: 'fork-knife',
    opcoes: ['uma refeição', 'o almoço', 'o jantar', 'água', 'a sobremesa', 'um talher'],
  },
];

/** Respostas prontas do atendente no modo conversa (não são faladas, só mostradas). */
export const RESPOSTAS_ATENDENTE = [
  'Sim',
  'Não',
  'Aguarde um momento',
  'Volte amanhã',
  'Procure outro setor',
  'Pode repetir?',
  'Está tudo certo',
  'Vou verificar',
];

/** Frases da tela de emergência (editáveis nos Ajustes). */
export const FRASES_EMERGENCIA = [
  'Preciso de ajuda.',
  'Chame alguém, por favor.',
  'Estou passando mal.',
  'Não consigo falar, mas entendo tudo.',
  'Preciso de um lugar calmo.',
  'Ligue para o meu contato de confiança.',
];

/** Linha de apoio do modo "mostrar ao atendente" (editável nos Ajustes). */
export const LINHA_APOIO_PADRAO = 'Pode falar normalmente, eu entendo. Eu respondo por esta tela.';

/** Números de emergência do Brasil, para os atalhos de ligação. */
export const NUMEROS_EMERGENCIA = [
  { numero: '192', nome: 'SAMU' },
  { numero: '193', nome: 'Bombeiros' },
  { numero: '190', nome: 'Polícia' },
];
