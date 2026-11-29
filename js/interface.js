// Utilitários de interface usados por todas as telas:
//   el(tag, atributos, ...filhos)   cria elementos com segurança (texto sempre como texto, nunca HTML)
//   icone(nome)                     <svg><use> do sprite de ícones Phosphor
//   mostrarFaixa / limparFaixa      a faixa dentro da doca, para avisos e a barra de fala
//   avisar(texto, {acao})           aviso curto na faixa (ex.: "Frase removida. Desfazer")
//   abrirDialogo / confirmar        folhas inferiores (<dialog> nativo) e confirmação Sim/Cancelar
//   ligarToqueLongo                 segurar um cartão abre as ações (e o clique seguinte é engolido)
//
// Quem usa: app.js e todas as telas em js/telas/; palco.js usa só icone().

import { abrirFolha } from './animacoes.js';

const SPRITE = 'assets/icones/sprite.svg';
const NS = 'http://www.w3.org/2000/svg';

/** Ícone do sprite local (assets/icones/sprite.svg). Decorativo: o rótulo fica no botão. */
export function icone(nome, classe = '') {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', `icone ${classe}`.trim());
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const uso = document.createElementNS(NS, 'use');
  uso.setAttribute('href', `${SPRITE}#i-${nome}`);
  svg.append(uso);
  return svg;
}

/** el('button', { class: 'botao', onclick: fn }, 'Texto', icone('x')) */
export function el(tag, atributos = {}, ...filhos) {
  const elemento = document.createElement(tag);
  for (const [chave, valor] of Object.entries(atributos)) {
    if (valor === null || valor === undefined || valor === false) continue;
    if (chave.startsWith('on') && typeof valor === 'function') {
      elemento.addEventListener(chave.slice(2), valor);
    } else if (chave === 'dataset') {
      Object.assign(elemento.dataset, valor);
    } else if (valor === true) {
      elemento.setAttribute(chave, '');
    } else {
      elemento.setAttribute(chave, valor);
    }
  }
  for (const filho of filhos.flat()) {
    if (filho === null || filho === undefined || filho === false) continue;
    elemento.append(filho instanceof Node ? filho : document.createTextNode(String(filho)));
  }
  return elemento;
}

/*
 * Faixa da doca: um espaço só, dentro da área fixa de baixo, para a barra de fala e os avisos.
 * Como faz parte do layout, nunca cobre cartões. O aviso tem prioridade sobre a barra de fala.
 */
let faixaTipo = null;
let temporizadorFaixa = 0;

/** Quem ocupa a faixa agora: 'aviso', 'fala' ou null. O app.js usa para medir a doca. */
export function faixaOcupadaPor() {
  return faixaTipo;
}

/** Evento "ecoa:faixa": o app.js reage e recalcula a altura da doca. */
function avisarMudancaDaFaixa() {
  document.dispatchEvent(new CustomEvent('ecoa:faixa', { detail: { tipo: faixaTipo } }));
}

/** Mostra conteúdo na faixa. tipo: 'aviso' ou 'fala'. Uma fala não substitui um aviso visível. */
export function mostrarFaixa(conteudo, { tipo = 'aviso', duracao = 0 } = {}) {
  const faixa = document.querySelector('#doca-faixa');
  if (!faixa) return false;
  if (tipo === 'fala' && faixaTipo === 'aviso') return false;
  clearTimeout(temporizadorFaixa);
  const entrando = faixa.hidden;
  faixaTipo = tipo;
  faixa.dataset.tipo = tipo;
  faixa.replaceChildren(conteudo);
  faixa.hidden = false;
  if (entrando && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    faixa.animate(
      [
        { opacity: 0, transform: 'translateY(8px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 200, easing: 'cubic-bezier(0.16, 0.84, 0.3, 1)' },
    );
  }
  if (duracao) {
    // O tempo pausa enquanto o foco ou o dedo/ponteiro estiver na faixa (WCAG 2.2.1):
    // quem chega no Desfazer pelo teclado ou pelo leitor de tela não perde o botão no caminho
    const contar = () => {
      clearTimeout(temporizadorFaixa);
      temporizadorFaixa = setTimeout(() => {
        if (faixa.contains(document.activeElement) || faixa.matches(':hover')) return;
        limparFaixa(tipo);
      }, duracao);
    };
    const pausar = () => clearTimeout(temporizadorFaixa);
    conteudo.addEventListener('focusin', pausar);
    conteudo.addEventListener('pointerenter', pausar);
    conteudo.addEventListener('focusout', (e) => !conteudo.contains(e.relatedTarget) && contar());
    conteudo.addEventListener('pointerleave', contar);
    contar();
  }
  avisarMudancaDaFaixa();
  return true;
}

/** Limpa a faixa se ela estiver com o tipo pedido (ou qualquer um, sem tipo). */
export function limparFaixa(tipo) {
  if (tipo && faixaTipo !== tipo) return;
  const faixa = document.querySelector('#doca-faixa');
  clearTimeout(temporizadorFaixa);
  faixaTipo = null;
  if (faixa) {
    faixa.hidden = true;
    faixa.replaceChildren();
  }
  avisarMudancaDaFaixa();
}

/* Aviso curto com ação opcional (ex.: Desfazer) */
/** focarAcao: leva o foco para o botão da ação (ex.: Desfazer logo depois de remover). */
export function avisar(texto, { acao, aoAcionar, duracao = 6000, focarAcao = false } = {}) {
  const conteudo = el('div', { class: 'aviso' }, el('p', { class: 'aviso-texto' }, texto));
  if (acao) {
    conteudo.append(
      el(
        'button',
        {
          class: 'botao botao--secundario',
          type: 'button',
          onclick: () => {
            limparFaixa('aviso');
            aoAcionar?.();
          },
        },
        acao,
      ),
    );
  }
  mostrarFaixa(conteudo, { tipo: 'aviso', duracao });
  if (acao && focarAcao) conteudo.querySelector('button')?.focus({ preventScroll: true });
  // Leitor de tela: o aviso vai para a região viva, que fica fora da faixa
  const regiao = document.querySelector('#anuncio-aviso');
  if (regiao) {
    regiao.textContent = '';
    requestAnimationFrame(() => (regiao.textContent = acao ? `${texto} Botão ${acao} disponível na parte de baixo da tela.` : texto));
  }
}

/* Diálogos em folha inferior */
export function abrirDialogo(dialogo) {
  if (dialogo.open) return;
  dialogo.showModal();
  abrirFolha(dialogo);
}

/** Fecha o diálogo ao tocar no véu (fora da folha). */
export function fecharAoTocarFora(dialogo) {
  dialogo.addEventListener('click', (e) => {
    if (e.target !== dialogo) return;
    const r = dialogo.getBoundingClientRect();
    const dentro = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!dentro) dialogo.close('cancelar');
  });
}

/**
 * Confirmação Sim/Cancelar no diálogo compartilhado #dialogo-confirmar.
 * Resolve true só se a pessoa confirmou. perigo: botão vermelho para ações destrutivas.
 */
export function confirmar({ titulo, texto, confirmar: rotuloConfirmar = 'Confirmar', perigo = false }) {
  const dialogo = document.querySelector('#dialogo-confirmar');
  // Montado com el(): filhos nulos (texto ausente) são ignorados
  const conteudo = el(
    'div',
    {},
    el('h2', { class: 'folha-titulo', id: 'confirmar-titulo' }, titulo),
    texto ? el('p', { class: 'folha-texto' }, texto) : null,
    el(
      'form',
      { method: 'dialog', class: 'folha-rodape' },
      el('button', { class: 'botao botao--secundario', value: 'cancelar' }, 'Cancelar'),
      el('button', { class: `botao ${perigo ? 'botao--perigo-cheio' : 'botao--principal'}`, value: 'sim' }, rotuloConfirmar),
    ),
  );
  dialogo.replaceChildren(...conteudo.childNodes);
  dialogo.setAttribute('aria-labelledby', 'confirmar-titulo');
  return new Promise((resolver) => {
    dialogo.addEventListener('close', () => resolver(dialogo.returnValue === 'sim'), { once: true });
    abrirDialogo(dialogo);
  });
}

/**
 * Toque longo (e clique direito) num seletor dentro do contêiner.
 * Depois de um toque longo, o clique seguinte é engolido para não falar a frase.
 */
export function ligarToqueLongo(conteiner, seletor, aoSegurar, { tempo = 520 } = {}) {
  let temporizador = 0;
  let inicio = null;
  let engolirClique = false;

  const cancelar = () => {
    clearTimeout(temporizador);
    inicio = null;
  };

  conteiner.addEventListener('pointerdown', (e) => {
    engolirClique = false;
    const alvo = e.target.closest(seletor);
    if (!alvo || e.button > 0) return;
    inicio = { x: e.clientX, y: e.clientY };
    temporizador = setTimeout(() => {
      engolirClique = true;
      navigator.vibrate?.(12);
      aoSegurar(alvo);
    }, tempo);
  });
  conteiner.addEventListener('pointermove', (e) => {
    if (inicio && Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > 10) cancelar();
  });
  conteiner.addEventListener('pointerup', cancelar);
  conteiner.addEventListener('pointercancel', cancelar);
  conteiner.addEventListener('contextmenu', (e) => {
    const alvo = e.target.closest(seletor);
    if (!alvo) return;
    e.preventDefault();
    if (!engolirClique) {
      cancelar();
      engolirClique = true;
      aoSegurar(alvo);
    }
  });
  conteiner.addEventListener(
    'click',
    (e) => {
      if (engolirClique) {
        e.stopPropagation();
        e.preventDefault();
        engolirClique = false;
      }
    },
    true,
  );
}
