// Tela de frases (início): o coração do app.
//   - topo: pílula de perfil e botão Conversar
//   - apresentação (nome, curso, texto) ou frase de abertura com saudação pelo horário
//   - campo compacto de escrever (modo "os dois")
//   - contextos em abas (Destaques + contextos) e botão Exibição (estilo e Organizar)
//   - grade de frases com hierarquia: fixadas em destaque, longas na largura toda
//   - modo Organizar: arrastar pela alça ou mover com setas (alternativa acessível)
// Tocar fala (com eco); segurar ou "⋮" abre as ações da frase.
//
// Quem usa: app.js (iniciar, redesenhar, texto inicial para o Palco e a doca, saudação),
// telas/dialogos.js (textoInicial nas ações da abertura) e telas/ajustes.js (lista ESTILOS).

import * as estado from '../estado.js';
import { el, icone, ligarToqueLongo, abrirDialogo, fecharAoTocarFora } from '../interface.js';
import { urlDaFoto } from '../fotos.js';
import { ligarArrastar } from '../organizar.js';

const DESTAQUES = 'destaques';
let categoriaAtual = DESTAQUES;
let organizando = false;
let vista;
let ganchos;
// Um observador só para a máscara dos contextos; cada redesenho troca o alvo
let observadorTrilho = null;

/** Estilos de exibição das frases. O CSS lê data-estilo na grade (ver telas.css). */
export const ESTILOS = [
  { id: 'grade', nome: 'Grade', icone: 'squares-four' },
  { id: 'lista', nome: 'Lista', icone: 'list' },
  { id: 'icones', nome: 'Ícones', icone: 'image' },
  { id: 'grande', nome: 'Texto grande', icone: 'text-aa' },
];

/** Saudação conforme a hora do aparelho. */
export function saudacaoDoHorario(data = new Date()) {
  const hora = data.getHours();
  if (hora >= 5 && hora < 12) return 'Bom dia!';
  if (hora >= 12 && hora < 18) return 'Boa tarde!';
  return 'Boa noite!';
}

/** Texto da abertura como será falado. Variável vazia sai do texto. */
export function textoAbertura() {
  const { abertura } = estado.obter();
  const corpo = estado.preencherVariaveis(abertura.texto, { omitirFaltantes: true });
  return abertura.saudacaoPorHorario ? `${saudacaoDoHorario()} ${corpo}` : corpo;
}

/** Dados do cartão de apresentação: o que aparece e o que é falado. */
export function dadosApresentacao() {
  const { apresentacao, abertura } = estado.obter();
  const nome = apresentacao.mostrarNome ? estado.valorVariavel('nome') : '';
  const curso = apresentacao.mostrarCurso ? estado.valorVariavel('curso') : '';
  const corpo = estado.preencherVariaveis(abertura.texto, { omitirFaltantes: true });
  const falado = [
    abertura.saudacaoPorHorario ? saudacaoDoHorario() : '',
    nome ? `Meu nome é ${nome}.` : '',
    curso ? `Estudo ${curso}.` : '',
    corpo,
  ]
    .filter(Boolean)
    .join(' ');
  return { nome, curso, texto: corpo, falado };
}

/** O que a tela mostra no topo: apresentação (se ativa) ou abertura. Serve também ao Palco. */
export function textoInicial() {
  if (estado.obter().apresentacao.ativa) {
    const a = dadosApresentacao();
    return { texto: a.falado, apresentacao: { nome: a.nome, curso: a.curso, texto: a.texto } };
  }
  return { texto: textoAbertura() };
}

/**
 * Liga os eventos da tela uma vez só, por delegação na vista inteira: a tela é redesenhada
 * muitas vezes e os botões mudam, mas os ouvintes ficam. Chamado pelo app.js com os ganchos.
 */
export function iniciarFrases(g) {
  ganchos = g;
  vista = document.querySelector('#vista-frases');

  vista.addEventListener('click', (e) => {
    if (organizando) {
      tratarCliqueOrganizando(e);
      return;
    }
    const falar = e.target.closest('[data-falar]');
    if (falar) {
      const ponto = { x: e.clientX, y: e.clientY };
      const origem = falar.closest('.falavel') ?? falar;
      if (falar.dataset.falar === 'inicial') {
        ganchos.falar(textoInicial().texto, origem, { ponto });
      } else {
        const frase = estado.frasePorId(falar.dataset.falar);
        if (frase) ganchos.falarFrase(frase.texto, origem, { ponto, fraseId: frase.id });
      }
      return;
    }
    const mais = e.target.closest('[data-acoes]');
    if (mais) {
      const id = mais.dataset.acoes;
      ganchos.abrirAcoes(id === 'inicial' ? { tipo: 'inicial' } : { tipo: 'frase', id });
      return;
    }
    if (e.target.closest('[data-palco-inicial]')) {
      ganchos.mostrarNoPalco(textoInicial());
      return;
    }
    if (e.target.closest('.perfil-pilula')) {
      ganchos.abrirSeletorDePerfil();
      return;
    }
    if (e.target.closest('[data-conversar]')) {
      ganchos.abrirConversa();
      return;
    }
    if (e.target.closest('.botao-exibicao')) {
      abrirExibicao();
      return;
    }
    const aba = e.target.closest('[role="tab"]');
    if (aba) {
      escolherCategoria(aba.dataset.categoria, { focar: false });
      return;
    }
    if (e.target.closest('.cartao-nova')) {
      ganchos.abrirEditor({ categoria: categoriaAtual === DESTAQUES ? 'social' : categoriaAtual, fixar: categoriaAtual === DESTAQUES });
    }
  });

  vista.addEventListener('submit', (e) => {
    const formulario = e.target.closest('.escrever-rapido');
    if (!formulario) return;
    e.preventDefault();
    const campo = formulario.querySelector('input');
    const texto = campo.value.trim();
    if (!texto) {
      campo.focus();
      return;
    }
    ganchos.falar(texto, formulario.querySelector('button'));
    estado.registrarHistorico(texto);
    campo.value = '';
  });

  // Esc sai do modo Organizar, como fecha as outras telas do app
  vista.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !organizando || document.querySelector('dialog[open]')) return;
    e.preventDefault();
    organizando = false;
    renderizarPainel();
    vista.querySelector('.botao-exibicao')?.focus();
  });

  // Teclado nas abas: setas, Home e End
  vista.addEventListener('keydown', (e) => {
    const aba = e.target.closest('[role="tab"]');
    if (!aba) return;
    const abas = [...vista.querySelectorAll('[role="tab"]')];
    const i = abas.indexOf(aba);
    const destino = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: abas.length - 1 }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    const nova = abas[(destino + abas.length) % abas.length];
    escolherCategoria(nova.dataset.categoria, { focar: true });
  });

  ligarToqueLongo(vista, '[data-falar]', (alvo) => {
    if (organizando) return;
    const id = alvo.dataset.falar;
    ganchos.abrirAcoes(id === 'inicial' ? { tipo: 'inicial' } : { tipo: 'frase', id });
  });

  fecharAoTocarFora(document.querySelector('#dialogo-extra'));
  renderizarFrases();
}

/** Troca a aba de contexto. Com teclado, o foco segue a aba (padrão ARIA de abas). */
function escolherCategoria(id, { focar }) {
  if (id === categoriaAtual) return;
  categoriaAtual = id;
  organizando = false;
  renderizarPainel();
  atualizarAbas();
  const aba = vista.querySelector(`[role="tab"][data-categoria="${id}"]`);
  aba?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  if (focar) aba?.focus();
  // Se as abas saíram da tela, traz de volta para o topo do painel
  const trilho = vista.querySelector('.contextos');
  const caixa = trilho.getBoundingClientRect();
  const area = document.querySelector('#conteudo').getBoundingClientRect();
  if (caixa.top < area.top) trilho.scrollIntoView({ block: 'start' });
}

/** Só a aba ativa entra no Tab (tabindex 0); as outras se alcançam pelas setas. */
function atualizarAbas() {
  for (const aba of vista.querySelectorAll('[role="tab"]')) {
    const ativa = aba.dataset.categoria === categoriaAtual;
    aba.setAttribute('aria-selected', String(ativa));
    aba.tabIndex = ativa ? 0 : -1;
  }
  vista.querySelector('#painel-frases')?.setAttribute('aria-labelledby', `aba-${categoriaAtual}`);
}

/*
 * Texto do cartão: variáveis preenchidas sublinhadas, vazias tracejadas com o rótulo,
 * e lacunas como um traço tracejado. O leitor de tela ouve "escolher Lugares" no lugar do traço.
 */
function textoComVariaveis(texto) {
  const partes = estado.partesDoTexto(texto);
  const saida = [];
  partes.forEach((p, i) => {
    if (p.tipo === 'texto') {
      // A pontuação logo depois de uma lacuna já foi junto com ela (ver abaixo)
      saida.push(partes[i - 1]?.tipo === 'lacuna' ? p.valor.replace(/^[?!.,;:]+/, '') : p.valor);
      return;
    }
    if (p.tipo === 'lacuna') {
      const pontuacao = partes[i + 1]?.tipo === 'texto' ? (partes[i + 1].valor.match(/^[?!.,;:]+/)?.[0] ?? '') : '';
      // Traço e pontuação num bloco só: o "?" nunca fica sozinho na linha de baixo
      saida.push(
        el(
          'span',
          { class: 'lacuna-bloco' },
          el(
            'span',
            { class: 'lacuna' },
            el('span', { 'aria-hidden': 'true' }, '\u2003\u2003'),
            el('span', { class: 'visualmente-oculto' }, `(escolher ${p.rotulo})`),
          ),
          pontuacao,
        ),
      );
      return;
    }
    saida.push(el('span', { class: `var${p.vazia ? ' var--vazia' : ''}` }, p.valor));
  });
  return saida;
}

/** Rótulo do estilo Ícones: o texto curto escolhido ou as quatro primeiras palavras. */
function textoCurtoDe(frase) {
  if (frase.textoCurto) return frase.textoCurto;
  const limpo = estado.textoVisivel(frase.texto);
  const palavras = limpo.split(/\s+/);
  return palavras.length <= 4 ? limpo : `${palavras.slice(0, 4).join(' ')}…`;
}

/**
 * O ícone do contexto só aparece nos Destaques, onde contextos se misturam.
 * Dentro de um contexto, só aparece o ícone ou a foto que a pessoa escolheu.
 */
function cartaoFrase(frase, { destaque = false, larga = false, comIconeDoContexto = false, estilo = 'grade' } = {}) {
  const categoria = estado.categoriaPorId(frase.categoria);
  const textoFalado = estado.textoVisivel(frase.texto);
  const nomeIcone = frase.icone ?? (comIconeDoContexto ? categoria?.icone : null);
  const comFoto = Boolean(frase.foto);
  const tom = frase.cor ? ` cartao--tom-${frase.cor}` : destaque ? ' cartao--destaque' : '';
  const soIcone = estilo === 'icones';

  const visual = comFoto
    ? el('img', { class: 'cartao-foto', alt: '', 'data-foto': frase.foto, decoding: 'async' })
    : nomeIcone
      ? icone(nomeIcone)
      : null;

  return el(
    'li',
    { class: `item-frase${larga ? ' item--larga' : ''}`, dataset: { id: frase.id } },
    el(
      'div',
      { class: `cartao falavel afundavel${tom}${comFoto ? ' cartao--com-foto' : ''}` },
      el(
        'button',
        {
          class: `cartao-falar${visual ? '' : ' cartao-falar--sem-icone'}`,
          type: 'button',
          dataset: { falar: frase.id },
          'aria-label': soIcone ? textoFalado : null,
        },
        visual,
        el('span', { class: 'cartao-texto' }, soIcone ? textoCurtoDe(frase) : textoComVariaveis(frase.texto)),
      ),
      el(
        'button',
        { class: 'botao-icone cartao-mais', type: 'button', 'aria-label': `Opções: ${textoFalado}`, dataset: { acoes: frase.id } },
        icone('dots-three-vertical'),
      ),
    ),
  );
}

/** Grade de cartões; data-estilo escolhe o layout no CSS. */
/**
 * Na grade de duas colunas, cada cartão estreito é seguido do próximo estreito (como o CSS
 * "dense" faria). Fazendo isso no DOM, e não no CSS, a ordem do Tab e do leitor de tela
 * é a mesma ordem que a pessoa vê.
 */
function emPares(itens) {
  const fila = [...itens];
  const saida = [];
  // "Nova frase" não entra nos pares: fica sempre no fim da grade
  const estreito = (li) => !li.classList.contains('item--larga') && !li.querySelector('.cartao-nova');
  while (fila.length) {
    const atual = fila.shift();
    saida.push(atual);
    if (!estreito(atual)) continue;
    const par = fila.findIndex(estreito);
    if (par >= 0) saida.push(fila.splice(par, 1)[0]);
  }
  return saida;
}

function grade(itens, rotulo, estilo) {
  return el('ul', { class: 'grade-frases', 'data-estilo': estilo, 'aria-label': rotulo }, estilo === 'grade' ? emPares(itens) : itens);
}

function botaoNova() {
  return el('li', { class: 'item-frase' }, el('button', { class: 'cartao-nova afundavel', type: 'button' }, icone('plus'), 'Nova frase'));
}

/** Coloca as fotos nas <img> depois de desenhar (o IndexedDB é assíncrono). */
function hidratarFotos(raiz) {
  for (const img of raiz.querySelectorAll('img[data-foto]')) {
    urlDaFoto(img.dataset.foto).then((url) => {
      if (url) {
        img.src = url;
        return;
      }
      // Foto sumiu (apagada ou não importada): tira a imagem vazia em vez de mostrar ícone quebrado
      img.closest('.cartao')?.classList.remove('cartao--com-foto');
      img.closest('.cartao-falar')?.classList.add('cartao-falar--sem-icone');
      img.remove();
    });
  }
}

/** Frase longa ocupa a largura toda na grade, para não virar uma coluna estreita de texto. */
function deveSerLarga(frase, estilo, limite) {
  return estilo === 'grade' && frase.texto.length > limite;
}

/* Organizar: lista simples com alça e setas */

/** Nos Destaques organiza as fixadas do perfil; num contexto, as frases dele. */
function frasesParaOrganizar() {
  if (categoriaAtual === DESTAQUES) return estado.perfilAtivo().fixadas.map((id) => estado.frasePorId(id)).filter(Boolean);
  return estado.obter().frases.filter((f) => f.categoria === categoriaAtual);
}

/** Linha do Organizar: alça para arrastar e setas para quem não arrasta (teclado, leitor de tela). */
function itemOrganizar(frase, posicao, total) {
  const texto = estado.textoVisivel(frase.texto);
  return el(
    'li',
    { class: 'item-organizar', dataset: { id: frase.id } },
    el('button', { class: 'botao-icone alca', type: 'button', 'aria-label': `Arrastar: ${texto}`, tabindex: '-1' }, icone('dots-six-vertical')),
    el('span', { class: 'item-organizar-texto' }, texto),
    el(
      'button',
      {
        class: 'botao-icone',
        type: 'button',
        'aria-label': `Mover para cima: ${texto}`,
        disabled: posicao === 0,
        dataset: { mover: '-1', id: frase.id },
      },
      icone('caret-up'),
    ),
    el(
      'button',
      {
        class: 'botao-icone',
        type: 'button',
        'aria-label': `Mover para baixo: ${texto}`,
        disabled: posicao === total - 1,
        dataset: { mover: '1', id: frase.id },
      },
      icone('caret-down'),
    ),
  );
}

function escopoOrdem() {
  return categoriaAtual === DESTAQUES ? DESTAQUES : categoriaAtual;
}

/**
 * Cliques no modo Organizar: Pronto, setas de mover e abas. Tocar num cartão não fala aqui.
 * Depois de mover, o foco segue a frase e a nova posição é anunciada ao leitor de tela.
 */
function tratarCliqueOrganizando(e) {
  if (e.target.closest('[data-pronto]')) {
    organizando = false;
    renderizarPainel();
    vista.querySelector('.botao-exibicao')?.focus();
    return;
  }
  const mover = e.target.closest('[data-mover]');
  if (!mover) {
    // Abas continuam funcionando; o resto fica parado enquanto organiza
    const aba = e.target.closest('[role="tab"]');
    if (aba) escolherCategoria(aba.dataset.categoria, { focar: false });
    return;
  }
  const ids = frasesParaOrganizar().map((f) => f.id);
  const de = ids.indexOf(mover.dataset.id);
  const para = de + Number(mover.dataset.mover);
  if (para < 0 || para >= ids.length) return;
  [ids[de], ids[para]] = [ids[para], ids[de]];
  estado.reordenar(escopoOrdem(), ids);
  renderizarPainel();
  // Foco segue a frase movida; se o botão sumiu (chegou na ponta), vai para o outro
  const direcao = mover.dataset.mover;
  const alvo =
    vista.querySelector(`[data-mover="${direcao}"][data-id="${CSS.escape(mover.dataset.id)}"]:not([disabled])`) ??
    vista.querySelector(`[data-mover][data-id="${CSS.escape(mover.dataset.id)}"]:not([disabled])`);
  alvo?.focus();
  const anuncio = document.querySelector('#anuncio-aviso');
  anuncio.textContent = `Posição ${para + 1} de ${ids.length}.`;
}

/** Painel no modo Organizar: aviso, botão Pronto e a lista com arrastar (organizar.js). */
function renderizarOrganizar(painel) {
  const frases = frasesParaOrganizar();
  const lista = el('ul', { class: 'lista-organizar', 'aria-label': 'Frases para organizar' }, frases.map((f, i) => itemOrganizar(f, i, frases.length)));
  ligarArrastar(lista, {
    rolagem: document.querySelector('#conteudo'),
    aoSoltar: (ids) => {
      estado.reordenar(escopoOrdem(), ids);
      renderizarPainel();
    },
  });
  painel.replaceChildren(
    el(
      'div',
      { class: 'barra-organizar' },
      el(
        'p',
        {},
        categoriaAtual === DESTAQUES ? 'Organizando as fixadas deste perfil.' : 'Organizando as frases deste contexto.',
        ' Arraste pela alça ou use as setas.',
      ),
      el('button', { class: 'botao botao--principal', type: 'button', dataset: { pronto: '1' } }, 'Pronto'),
    ),
    frases.length ? lista : el('p', { class: 'vazio' }, 'Nada para organizar aqui.'),
  );
}

/**
 * Desenha só o painel de frases da aba atual. Nos Destaques: fixadas do perfil, mais usadas
 * e Nova frase. Num contexto: as fixadas dele primeiro, depois as outras.
 */
function renderizarPainel() {
  const painel = vista.querySelector('#painel-frases');
  if (organizando) {
    renderizarOrganizar(painel);
    return;
  }
  const dados = estado.obter();
  const fixadas = estado.perfilAtivo().fixadas;
  const conteudo = [];

  if (categoriaAtual === DESTAQUES) {
    const estilo = dados.ajustes.estiloExibicao;
    const frasesFixadas = fixadas.map((id) => estado.frasePorId(id)).filter(Boolean);
    if (frasesFixadas.length) {
      conteudo.push(
        grade(
          frasesFixadas.map((f) =>
            cartaoFrase(f, { destaque: true, larga: deveSerLarga(f, estilo, 30), comIconeDoContexto: true, estilo }),
          ),
          'Frases fixadas',
          estilo,
        ),
      );
    } else {
      conteudo.push(
        el(
          'div',
          { class: 'vazio' },
          el('strong', {}, 'Nada fixado neste perfil.'),
          'Segure uma frase em qualquer contexto e escolha Fixar. Ela aparece aqui, grande, para achar rápido.',
        ),
      );
    }
    const maisUsadas = dados.frases
      .filter((f) => f.usos > 0 && !fixadas.includes(f.id))
      .sort((a, b) => b.usos - a.usos || (b.ultimoUso ?? '').localeCompare(a.ultimoUso ?? ''))
      .slice(0, 6);
    if (maisUsadas.length) {
      conteudo.push(el('h2', { class: 'titulo-secao', id: 'titulo-mais-usadas' }, 'Mais usadas'));
      conteudo.push(
        grade(
          maisUsadas.map((f) => cartaoFrase(f, { larga: deveSerLarga(f, estilo, 28), comIconeDoContexto: true, estilo })),
          'Mais usadas',
          estilo,
        ),
      );
    }
    conteudo.push(grade([botaoNova()], 'Criar', estilo));
  } else {
    const estilo = estado.estiloDe(categoriaAtual);
    const daCategoria = dados.frases.filter((f) => f.categoria === categoriaAtual);
    const primeiro = daCategoria.filter((f) => fixadas.includes(f.id));
    const resto = daCategoria.filter((f) => !fixadas.includes(f.id));
    const itens = [
      ...primeiro.map((f) => cartaoFrase(f, { destaque: true, larga: deveSerLarga(f, estilo, 30), estilo })),
      ...resto.map((f) => cartaoFrase(f, { larga: deveSerLarga(f, estilo, 28), estilo })),
      botaoNova(),
    ];
    const nome = estado.categoriaPorId(categoriaAtual)?.nome ?? '';
    conteudo.push(grade(itens, `Frases de ${nome}`, estilo));
  }
  painel.replaceChildren(...conteudo);
  hidratarFotos(painel);
}

/** Esmaece as pontas do trilho de contextos quando há abas escondidas para aquele lado. */
function atualizarMascaraTrilho(trilho) {
  const fim = trilho.scrollWidth - trilho.clientWidth;
  trilho.classList.toggle('tem-mais-esquerda', trilho.scrollLeft > 4);
  trilho.classList.toggle('tem-mais-direita', trilho.scrollLeft < fim - 4);
}

/** Topo da tela: pílula do perfil ativo (abre o seletor) e botão Conversar. */
function blocoPerfil() {
  const perfil = estado.perfilAtivo();
  return el(
    'div',
    { class: 'topo-frases' },
    el(
      'button',
      { class: 'perfil-pilula', type: 'button', 'aria-haspopup': 'dialog', 'aria-label': `Perfil: ${perfil.nome}. Trocar de perfil` },
      icone(perfil.icone),
      el('span', { class: 'perfil-pilula-nome' }, perfil.nome),
      icone('caret-down', 'perfil-pilula-seta'),
    ),
    // Conversa de duas vias com o atendente (tela dividida)
    el('button', { class: 'botao botao--secundario botao-conversar', type: 'button', dataset: { conversar: '1' } }, icone('chats-circle'), 'Conversar'),
  );
}

/** Versões compactas (só ícone) da pílula e do Conversar, para a fileira dos contextos em paisagem baixa. */
function blocoPerfilCompacto() {
  const perfil = estado.perfilAtivo();
  return el(
    'span',
    { class: 'compactos-paisagem' },
    el(
      'button',
      { class: 'perfil-pilula perfil-pilula--compacta', type: 'button', 'aria-haspopup': 'dialog', 'aria-label': `Perfil: ${perfil.nome}. Trocar de perfil` },
      icone(perfil.icone),
    ),
    el('button', { class: 'botao-icone botao-icone--contorno botao-conversar--compacto', type: 'button', 'aria-label': 'Conversar', dataset: { conversar: '1' } }, icone('chats-circle')),
  );
}

/** Cartão de apresentação (nome, curso, texto) ou frase de abertura com saudação. Tocar fala. */
function blocoInicial() {
  const dados = estado.obter();
  const botaoMais = el(
    'button',
    { class: 'botao-icone cartao-mais', type: 'button', 'aria-label': 'Opções da apresentação', dataset: { acoes: 'inicial' } },
    icone('dots-three-vertical'),
  );

  if (dados.apresentacao.ativa) {
    const a = dadosApresentacao();
    return el(
      'div',
      { class: 'abertura-bloco' },
      el(
        'button',
        // Sem aria-label: o nome acessível é o texto visível (quem usa controle por voz fala o que vê)
        { class: 'apresentacao falavel afundavel', type: 'button', dataset: { falar: 'inicial' } },
        a.nome ? el('span', { class: 'apresentacao-nome' }, a.nome) : null,
        a.curso ? el('span', { class: 'apresentacao-curso' }, icone('student'), a.curso) : null,
        el('span', { class: 'apresentacao-texto' }, a.texto),
      ),
      botaoMais,
      el(
        'button',
        { class: 'botao-icone apresentacao-palco', type: 'button', 'aria-label': 'Mostrar a apresentação no Palco', dataset: { palcoInicial: '1' } },
        icone('arrows-out'),
      ),
    );
  }

  botaoMais.setAttribute('aria-label', 'Opções da frase de abertura');
  return el(
    'div',
    { class: 'abertura-bloco' },
    el(
      'button',
      { class: 'abertura falavel afundavel', type: 'button', dataset: { falar: 'inicial' } },
      dados.abertura.saudacaoPorHorario ? el('span', { class: 'abertura-saudacao' }, saudacaoDoHorario()) : null,
      el('span', { class: 'abertura-texto' }, estado.preencherVariaveis(dados.abertura.texto, { omitirFaltantes: true })),
    ),
    botaoMais,
  );
}

/** Campo de escrever rápido, só no modo de comunicação "os dois". Enviar fala na hora. */
function blocoEscreverRapido() {
  return el(
    'form',
    { class: 'escrever-rapido', 'aria-label': 'Escrever e falar' },
    el('label', { class: 'visualmente-oculto', for: 'campo-rapido' }, 'Frase para falar'),
    el('input', {
      class: 'campo',
      id: 'campo-rapido',
      type: 'text',
      enterkeyhint: 'send',
      autocomplete: 'off',
      maxlength: '300',
      placeholder: 'Escreva e toque em Falar',
    }),
    el('button', { class: 'botao botao--principal falavel', type: 'submit' }, icone('speaker-high'), 'Falar'),
  );
}

/**
 * Redesenha a tela inteira (topo, abertura, abas e painel). Chamado pelo app.js quando o
 * motivo da mudança afeta as frases. Guarda a rolagem do trilho de abas para não pular.
 */
export function renderizarFrases() {
  const dados = estado.obter();
  const rolagemTrilho = vista.querySelector('.trilho')?.scrollLeft ?? 0;
  if (categoriaAtual !== DESTAQUES && !estado.categoriaPorId(categoriaAtual)) categoriaAtual = DESTAQUES;

  const abas = [{ id: DESTAQUES, nome: 'Destaques', icone: 'star' }, ...dados.categorias].map((c) =>
    el(
      'button',
      {
        class: 'chip',
        type: 'button',
        role: 'tab',
        id: `aba-${c.id}`,
        'aria-controls': 'painel-frases',
        'aria-selected': String(c.id === categoriaAtual),
        tabindex: c.id === categoriaAtual ? '0' : '-1',
        dataset: { categoria: c.id },
      },
      icone(c.icone),
      c.nome,
    ),
  );
  const trilho = el('div', { class: 'trilho', role: 'tablist', 'aria-label': 'Contextos' }, abas);
  trilho.addEventListener('scroll', () => atualizarMascaraTrilho(trilho), { passive: true });

  const painel = el('div', {
    class: 'painel-frases',
    id: 'painel-frases',
    role: 'tabpanel',
    tabindex: '-1',
    'aria-labelledby': `aba-${categoriaAtual}`,
  });

  vista.replaceChildren(
    ...[
    blocoPerfil(),
    blocoInicial(),
    dados.ajustes.modoComunicacao === 'ambos' ? blocoEscreverRapido() : null,
    el(
      'nav',
      { class: 'contextos', 'aria-label': 'Contextos' },
      // Em paisagem baixa a pílula de perfil vem para esta fileira (ver telas.css)
      blocoPerfilCompacto(),
      trilho,
      el(
        'button',
        { class: 'botao-icone botao-icone--contorno botao-exibicao', type: 'button', 'aria-label': 'Exibição e organização das frases' },
        icone('sliders-horizontal'),
      ),
    ),
    painel,
    ].filter(Boolean),
  );
  renderizarPainel();
  trilho.scrollLeft = rolagemTrilho;
  requestAnimationFrame(() => atualizarMascaraTrilho(trilho));
  observadorTrilho?.disconnect();
  observadorTrilho = new ResizeObserver(() => atualizarMascaraTrilho(trilho));
  observadorTrilho.observe(trilho);
}

/* Folha de exibição: estilo, escopo e organizar */

/** Folha Exibição: estilo das frases (num contexto ou em todos), Organizar e Compartilhar contexto. */
function abrirExibicao() {
  const dialogo = document.querySelector('#dialogo-extra');
  const ehDestaques = categoriaAtual === DESTAQUES;
  const categoria = estado.categoriaPorId(categoriaAtual);
  const estiloAtual = ehDestaques ? estado.obter().ajustes.estiloExibicao : estado.estiloDe(categoriaAtual);
  const escopoAtual = !ehDestaques && categoria?.estilo ? 'so' : 'todos';

  const opcoes = el(
    'fieldset',
    { class: 'campo-ajuste' },
    el('legend', { class: 'rotulo' }, 'Como mostrar as frases'),
    el(
      'div',
      { class: 'segmentado segmentado--icones' },
      ESTILOS.map((s) =>
        el('label', {}, el('input', { type: 'radio', name: 'estilo', value: s.id, checked: s.id === estiloAtual }), icone(s.icone), s.nome),
      ),
    ),
  );
  const escopo = ehDestaques
    ? el('p', { class: 'dica' }, 'Nos Destaques vale o estilo de todos os contextos.')
    : el(
        'fieldset',
        { class: 'campo-ajuste' },
        el('legend', { class: 'rotulo' }, 'Onde aplicar'),
        el(
          'div',
          { class: 'segmentado' },
          el('label', {}, el('input', { type: 'radio', name: 'escopo', value: 'so', checked: escopoAtual === 'so' }), `Só em ${categoria?.nome ?? ''}`),
          el('label', {}, el('input', { type: 'radio', name: 'escopo', value: 'todos', checked: escopoAtual === 'todos' }), 'Em todos'),
        ),
      );

  const aplicar = () => {
    const estilo = dialogo.querySelector('input[name="estilo"]:checked')?.value;
    const so = dialogo.querySelector('input[name="escopo"]:checked')?.value === 'so';
    estado.definirEstilo(!ehDestaques && so ? categoriaAtual : null, estilo);
  };

  dialogo.replaceChildren(
    el('h2', { class: 'folha-titulo', id: 'exibicao-titulo' }, 'Exibição'),
    el('div', { class: 'editor' }, opcoes, escopo),
    el(
      'button',
      {
        class: 'botao botao--secundario botao--largo',
        type: 'button',
        style: 'margin-top: var(--e5)',
        onclick: () => {
          dialogo.close();
          organizando = true;
          renderizarPainel();
          vista.querySelector('#painel-frases').scrollIntoView({ block: 'start' });
          vista.querySelector('[data-pronto]')?.focus({ preventScroll: true });
        },
      },
      icone('arrows-down-up'),
      ehDestaques ? 'Organizar as fixadas' : 'Organizar as frases deste contexto',
    ),
    ehDestaques
      ? null
      : el(
          'button',
          {
            class: 'botao botao--secundario botao--largo',
            type: 'button',
            style: 'margin-top: var(--e2)',
            onclick: () => ganchos.abrirCompartilhar({ contexto: categoriaAtual }),
          },
          icone('upload-simple'),
          'Compartilhar este contexto',
        ),
    el('form', { method: 'dialog', class: 'folha-rodape' }, el('button', { class: 'botao botao--principal', value: 'ok' }, 'Pronto')),
  );
  dialogo.addEventListener('change', aplicar);
  dialogo.addEventListener('close', () => dialogo.removeEventListener('change', aplicar), { once: true });
  dialogo.setAttribute('aria-labelledby', 'exibicao-titulo');
  abrirDialogo(dialogo);
}

/** Atualiza só a saudação quando o horário muda (o app pode ficar aberto o dia todo). */
export function atualizarSaudacao() {
  const alvo = vista?.querySelector('.abertura-saudacao');
  if (alvo && alvo.textContent !== saudacaoDoHorario()) alvo.textContent = saudacaoDoHorario();
}
