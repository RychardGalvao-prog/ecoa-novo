// Tela de frases: abertura, contextos e a grade com hierarquia (fixadas em destaque).

import * as estado from '../estado.js';
import { el, icone, ligarToqueLongo } from '../interface.js';

const DESTAQUES = 'destaques';
let categoriaAtual = DESTAQUES;
let vista;
let acoes;

export function saudacaoDoHorario(data = new Date()) {
  const hora = data.getHours();
  if (hora >= 5 && hora < 12) return 'Bom dia!';
  if (hora >= 12 && hora < 18) return 'Boa tarde!';
  return 'Boa noite!';
}

/** Texto completo da abertura, como será falado. */
export function textoAbertura() {
  const { abertura } = estado.obter();
  const corpo = estado.preencherVariaveis(abertura.texto);
  return abertura.saudacaoPorHorario ? `${saudacaoDoHorario()} ${corpo}` : corpo;
}

/**
 * @param {object} opcoes
 * @param {(texto: string, origem: Element, extra?: object) => void} opcoes.falar
 * @param {(alvo: {tipo: 'frase'|'abertura', id?: string}) => void} opcoes.abrirAcoes
 * @param {(dados?: object) => void} opcoes.abrirEditor
 */
export function iniciarFrases(opcoes) {
  acoes = opcoes;
  vista = document.querySelector('#vista-frases');

  vista.addEventListener('click', (e) => {
    const falar = e.target.closest('[data-falar]');
    if (falar) {
      const ponto = { x: e.clientX, y: e.clientY };
      const origem = falar.closest('.falavel') ?? falar;
      if (falar.dataset.falar === 'abertura') {
        acoes.falar(textoAbertura(), origem, { ponto });
      } else {
        const frase = estado.frasePorId(falar.dataset.falar);
        if (frase) acoes.falar(estado.preencherVariaveis(frase.texto), origem, { ponto, fraseId: frase.id });
      }
      return;
    }
    const mais = e.target.closest('[data-acoes]');
    if (mais) {
      const id = mais.dataset.acoes;
      acoes.abrirAcoes(id === 'abertura' ? { tipo: 'abertura' } : { tipo: 'frase', id });
      return;
    }
    const aba = e.target.closest('[role="tab"]');
    if (aba) {
      escolherCategoria(aba.dataset.categoria, { focar: false });
      return;
    }
    if (e.target.closest('.cartao-nova')) {
      acoes.abrirEditor({ categoria: categoriaAtual === DESTAQUES ? 'social' : categoriaAtual, fixar: categoriaAtual === DESTAQUES });
    }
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
    const id = alvo.dataset.falar;
    acoes.abrirAcoes(id === 'abertura' ? { tipo: 'abertura' } : { tipo: 'frase', id });
  });

  renderizarFrases();
}

function escolherCategoria(id, { focar }) {
  if (id === categoriaAtual) return;
  categoriaAtual = id;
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

function atualizarAbas() {
  for (const aba of vista.querySelectorAll('[role="tab"]')) {
    const ativa = aba.dataset.categoria === categoriaAtual;
    aba.setAttribute('aria-selected', String(ativa));
    aba.tabIndex = ativa ? 0 : -1;
  }
  const painel = vista.querySelector('#painel-frases');
  painel?.setAttribute('aria-labelledby', `aba-${categoriaAtual}`);
}

/**
 * O ícone do contexto só aparece nos Destaques, onde contextos se misturam.
 * Dentro de um contexto ele seria repetido em todo cartão; lá só aparece o ícone
 * que a pessoa escolheu para a frase.
 */
function cartaoFrase(frase, { destaque = false, larga = false, comIconeDoContexto = false } = {}) {
  const categoria = estado.categoriaPorId(frase.categoria);
  const texto = estado.preencherVariaveis(frase.texto);
  const nomeIcone = frase.icone ?? (comIconeDoContexto ? categoria?.icone : null);
  return el(
    'li',
    { class: `item-frase${larga ? ' item--larga' : ''}` },
    el(
      'div',
      { class: `cartao falavel afundavel${destaque ? ' cartao--destaque' : ''}` },
      el(
        'button',
        { class: `cartao-falar${nomeIcone ? '' : ' cartao-falar--sem-icone'}`, type: 'button', dataset: { falar: frase.id } },
        nomeIcone ? icone(nomeIcone) : null,
        el('span', { class: 'cartao-texto' }, texto),
      ),
      el(
        'button',
        { class: 'botao-icone cartao-mais', type: 'button', 'aria-label': `Opções: ${texto}`, dataset: { acoes: frase.id } },
        icone('dots-three-vertical'),
      ),
    ),
  );
}

function grade(itens, rotulo) {
  return el('ul', { class: 'grade-frases', 'aria-label': rotulo }, itens);
}

function botaoNova() {
  return el(
    'li',
    { class: 'item-frase' },
    el('button', { class: 'cartao-nova afundavel', type: 'button' }, icone('plus'), 'Nova frase'),
  );
}

function renderizarPainel() {
  const painel = vista.querySelector('#painel-frases');
  const dados = estado.obter();
  const fixadas = estado.perfilAtivo().fixadas;
  const conteudo = [];

  if (categoriaAtual === DESTAQUES) {
    const frasesFixadas = fixadas.map((id) => estado.frasePorId(id)).filter(Boolean);
    if (frasesFixadas.length) {
      conteudo.push(
        grade(
          frasesFixadas.map((f) => cartaoFrase(f, { destaque: true, larga: f.texto.length > 30, comIconeDoContexto: true })),
          'Frases fixadas',
        ),
      );
    } else {
      conteudo.push(
        el(
          'div',
          { class: 'vazio' },
          el('strong', {}, 'Nada fixado ainda.'),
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
        grade(maisUsadas.map((f) => cartaoFrase(f, { larga: f.texto.length > 28, comIconeDoContexto: true })), 'Mais usadas'),
      );
    }
    conteudo.push(el('ul', { class: 'grade-frases', style: 'margin-top: var(--e2)' }, botaoNova()));
  } else {
    const daCategoria = dados.frases.filter((f) => f.categoria === categoriaAtual);
    const primeiro = daCategoria.filter((f) => fixadas.includes(f.id));
    const resto = daCategoria.filter((f) => !fixadas.includes(f.id));
    const itens = [
      ...primeiro.map((f) => cartaoFrase(f, { destaque: true, larga: f.texto.length > 30 })),
      ...resto.map((f) => cartaoFrase(f, { larga: f.texto.length > 28 })),
      botaoNova(),
    ];
    const nome = estado.categoriaPorId(categoriaAtual)?.nome ?? '';
    conteudo.push(grade(itens, `Frases de ${nome}`));
  }
  painel.replaceChildren(...conteudo);
}

function atualizarMascaraTrilho(trilho) {
  const fim = trilho.scrollWidth - trilho.clientWidth;
  trilho.classList.toggle('tem-mais-esquerda', trilho.scrollLeft > 4);
  trilho.classList.toggle('tem-mais-direita', trilho.scrollLeft < fim - 4);
}

export function renderizarFrases() {
  const dados = estado.obter();
  const { abertura } = dados;
  const rolagemTrilho = vista.querySelector('.trilho')?.scrollLeft ?? 0;
  if (categoriaAtual !== DESTAQUES && !estado.categoriaPorId(categoriaAtual)) categoriaAtual = DESTAQUES;

  const blocoAbertura = el(
    'div',
    { class: 'abertura-bloco' },
    el(
      'button',
      { class: 'abertura falavel afundavel', type: 'button', dataset: { falar: 'abertura' } },
      abertura.saudacaoPorHorario ? el('span', { class: 'abertura-saudacao' }, saudacaoDoHorario()) : null,
      el('span', { class: 'abertura-texto' }, estado.preencherVariaveis(abertura.texto)),
    ),
    el(
      'button',
      { class: 'botao-icone cartao-mais', type: 'button', 'aria-label': 'Opções da frase de abertura', dataset: { acoes: 'abertura' } },
      icone('dots-three-vertical'),
    ),
  );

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

  vista.replaceChildren(blocoAbertura, el('nav', { class: 'contextos', 'aria-label': 'Contextos' }, trilho), painel);
  renderizarPainel();
  trilho.scrollLeft = rolagemTrilho;
  requestAnimationFrame(() => atualizarMascaraTrilho(trilho));
  new ResizeObserver(() => atualizarMascaraTrilho(trilho)).observe(trilho);
}

/** Atualiza só a saudação quando o horário muda (o app pode ficar aberto o dia todo). */
export function atualizarSaudacao() {
  const alvo = vista?.querySelector('.abertura-saudacao');
  if (alvo && alvo.textContent !== saudacaoDoHorario()) alvo.textContent = saudacaoDoHorario();
}
