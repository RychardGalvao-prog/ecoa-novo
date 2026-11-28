// Conteúdo inicial do Ecoa: contextos, frases padrão e respostas rápidas.
// Frases padrão têm id estável (p-...) para poderem ser restauradas.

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
    cor: null, // reservado para a Fase 2
    padrao: true,
  })),
);

/** Fixadas de saída no perfil geral: as que mais servem em qualquer lugar. */
export const FIXADAS_PADRAO = ['p-social-3', 'p-secretaria-4', 'p-social-2', 'p-emergencia-1'];

export const RESPOSTAS_RAPIDAS = [
  { id: 'sim', rotulo: 'Sim', texto: 'Sim.', icone: 'check' },
  { id: 'nao', rotulo: 'Não', texto: 'Não.', icone: 'x' },
  { id: 'obrigado', rotulo: 'Obrigado(a)', texto: 'Obrigado.', icone: 'hand-heart' },
  { id: 'nao-entendi', rotulo: 'Não entendi', texto: 'Não entendi. Pode repetir, por favor?', icone: 'question' },
];

/** Formas do agradecimento, escolhidas nos Ajustes. */
export const AGRADECIMENTOS = {
  neutro: { rotulo: 'Obrigado(a)', texto: 'Obrigado.' },
  obrigado: { rotulo: 'Obrigado', texto: 'Obrigado.' },
  obrigada: { rotulo: 'Obrigada', texto: 'Obrigada.' },
};

export const ABERTURA_PADRAO = 'Eu me comunico por esta tela. Pode falar comigo normalmente.';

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
  'door-open',
  'warning',
  'smiley',
];
