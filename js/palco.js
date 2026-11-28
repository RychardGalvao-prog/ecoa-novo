// Modo Palco: a frase em tela cheia, enorme, para mostrar ao atendente.
// Tocar na frase repete a fala. O botão Fechar fica fora da área medida e nunca é coberto.

import { ajustarAoEspaco } from './ajuste-texto.js';
import { iniciarEcoPalco } from './animacoes.js';
import * as voz from './voz.js';

let palco;
let area;
let texto;
let anuncio;
let eco = null;
let quadroPendente = 0;
let focoAnterior = null;
let aoFecharPedido = () => {};

function reajustar() {
  cancelAnimationFrame(quadroPendente);
  quadroPendente = requestAnimationFrame(() => {
    if (!palco.hidden) ajustarAoEspaco(texto, area);
  });
}

export function iniciarPalco({ aoFechar }) {
  palco = document.querySelector('#palco');
  area = palco.querySelector('.palco-area');
  texto = palco.querySelector('.palco-texto');
  anuncio = document.querySelector('#anuncio-fala');
  aoFecharPedido = aoFechar;

  palco.querySelector('.palco-fechar').addEventListener('click', () => aoFecharPedido());
  area.addEventListener('click', () => falarNoPalco());
  palco.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      aoFecharPedido();
    }
  });

  // Recalcula em qualquer mudança de tamanho: giro da tela, teclado virtual, janela
  new ResizeObserver(reajustar).observe(area);
  window.visualViewport?.addEventListener('resize', reajustar);
  window.addEventListener('orientationchange', reajustar);
  document.fonts?.ready.then(reajustar);
}

function falarNoPalco() {
  eco?.parar();
  const frase = texto.textContent;
  eco = iniciarEcoPalco(palco);
  anuncio.textContent = '';
  const falou = voz.falar(frase, {
    aoTerminar: () => {
      eco?.parar();
      eco = null;
    },
  });
  if (!falou) {
    // Sem voz o Palco ainda serve: o eco mostra o toque por um instante
    setTimeout(() => eco?.parar(), 700);
  }
}

/** Palavras com hífen (sexta-feira) viram um bloco só, para não quebrarem no hífen. */
function preencherTexto(frase) {
  const partes = frase.split(/(\S+-\S+)/).filter(Boolean);
  texto.replaceChildren(
    ...partes.map((parte) => {
      if (!/\S+-\S+/.test(parte)) return document.createTextNode(parte);
      const bloco = document.createElement('span');
      bloco.className = 'palco-inteira';
      bloco.textContent = parte;
      return bloco;
    }),
  );
}

export function abrirPalco(frase, { falarAoAbrir = false } = {}) {
  focoAnterior = document.activeElement;
  // Fecha o teclado virtual antes de medir
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  preencherTexto(frase);
  area.setAttribute('aria-label', `Repetir: ${frase}`);
  palco.hidden = false;
  document.querySelector('#app').inert = true;
  document.documentElement.classList.add('palco-aberto');
  ajustarAoEspaco(texto, area);
  reajustar();
  area.focus({ preventScroll: true });
  if (falarAoAbrir) falarNoPalco();
}

export function fecharPalco() {
  if (!palco || palco.hidden) return;
  eco?.parar();
  eco = null;
  voz.parar();
  palco.hidden = true;
  document.querySelector('#app').inert = false;
  document.documentElement.classList.remove('palco-aberto');
  if (focoAnterior?.isConnected) focoAnterior.focus({ preventScroll: true });
}

export function palcoAberto() {
  return palco && !palco.hidden;
}
