// Utilitários de interface: criação de elementos, ícones, avisos, confirmação e toque longo.

import { abrirFolha } from './animacoes.js';

const SPRITE = 'assets/icones/sprite.svg';
const NS = 'http://www.w3.org/2000/svg';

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

/* Aviso curto com ação opcional (ex.: Desfazer) */
let temporizadorAviso = 0;

export function avisar(texto, { acao, aoAcionar, duracao = 6000 } = {}) {
  const aviso = document.querySelector('#aviso');
  clearTimeout(temporizadorAviso);
  const fechar = () => {
    aviso.hidden = true;
    aviso.replaceChildren();
  };
  aviso.replaceChildren(el('p', { class: 'aviso-texto' }, texto));
  if (acao) {
    aviso.append(
      el(
        'button',
        {
          class: 'botao botao--secundario',
          type: 'button',
          onclick: () => {
            fechar();
            aoAcionar?.();
          },
        },
        acao,
      ),
    );
  }
  aviso.hidden = false;
  temporizadorAviso = setTimeout(fechar, duracao);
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

export function confirmar({ titulo, texto, confirmar: rotuloConfirmar = 'Confirmar', perigo = false }) {
  const dialogo = document.querySelector('#dialogo-confirmar');
  dialogo.replaceChildren(
    el('h2', { class: 'folha-titulo', id: 'confirmar-titulo' }, titulo),
    texto ? el('p', { class: 'folha-texto' }, texto) : null,
    el(
      'form',
      { method: 'dialog', class: 'folha-rodape' },
      el('button', { class: 'botao botao--secundario', value: 'cancelar' }, 'Cancelar'),
      el('button', { class: `botao ${perigo ? 'botao--perigo-cheio' : 'botao--principal'}`, value: 'sim' }, rotuloConfirmar),
    ),
  );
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
