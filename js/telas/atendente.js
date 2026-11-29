// Modo "mostrar ao atendente": a frase em texto grande, virada 180° para quem está do outro lado
// do balcão, com a linha de apoio ("Pode falar normalmente, eu entendo...") embaixo.
// A faixa de controles (Fechar, Repetir, Palco) fica na posição normal, do lado do usuário,
// e vem primeiro no DOM: o leitor de tela lê primeiro o que é do usuário.
// O texto usa o mesmo ajuste de fonte do Palco (nunca quebra palavra) e o destaque da palavra falada.
//
// Abre por cima do app pela rota #atendente (o Voltar do celular fecha). Quem usa: app.js,
// a partir das ações da frase e do botão Virar do Palco.

import * as estado from '../estado.js';
import * as voz from '../voz.js';
import { ajustarAoEspaco } from '../ajuste-texto.js';
import { iniciarEcoPalco } from '../animacoes.js';
import { icone } from '../interface.js';
import { prepararPalavras, aoFalarPalavras } from '../destaque.js';

let caixa;
let area;
let texto;
let apoio;
let eco = null;
let fraseAtual = '';
let quadro = 0;
let focoAnterior = null;
let ganchos;

/** Reajusta a fonte no próximo quadro, juntando vários eventos de tamanho num cálculo só. */
function reajustar() {
  cancelAnimationFrame(quadro);
  quadro = requestAnimationFrame(() => {
    if (!caixa.hidden) ajustarAoEspaco(texto, area);
  });
}

/**
 * Liga os botões e os observadores de tamanho. Chamado uma vez pelo app.js.
 *
 * @param {object} g
 * @param {() => void} g.aoFechar     pedido de fechar (o app cuida da rota)
 * @param {(texto: string) => void} g.irParaPalco
 */
export function iniciarAtendente(g) {
  ganchos = g;
  caixa = document.querySelector('#atendente');
  area = caixa.querySelector('.atendente-area');
  texto = caixa.querySelector('.atendente-texto');
  apoio = caixa.querySelector('.atendente-apoio');

  caixa.querySelector('[data-atendente="fechar"]').replaceChildren(icone('x'), 'Fechar');
  caixa.querySelector('[data-atendente="repetir"]').replaceChildren(icone('speaker-high'), 'Repetir');
  caixa.querySelector('[data-atendente="palco"]').replaceChildren(icone('arrows-out'), 'Palco');

  caixa.addEventListener('click', (e) => {
    const acao = e.target.closest('[data-atendente]')?.dataset.atendente;
    if (acao === 'fechar') ganchos.aoFechar();
    if (acao === 'repetir') falar();
    if (acao === 'palco') ganchos.irParaPalco(fraseAtual);
  });
  // Tocar na frase (do lado do atendente) também repete
  area.addEventListener('click', () => falar());
  caixa.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      ganchos.aoFechar();
    }
  });

  new ResizeObserver(reajustar).observe(area);
  window.visualViewport?.addEventListener('resize', reajustar);
  document.fonts?.ready.then(reajustar);
}

/** Fala a frase do atendente com o eco do centro e o destaque da palavra, quando a voz permite. */
function falar() {
  eco?.parar();
  eco = iniciarEcoPalco(caixa);
  const falou = voz.falar(fraseAtual, {
    ...aoFalarPalavras(texto),
    aoTerminar: () => {
      eco?.parar();
      eco = null;
      texto.querySelector('.palavra--atual')?.classList.remove('palavra--atual');
    },
  });
  if (!falou) setTimeout(() => eco?.parar(), 700);
}

/**
 * Mostra a frase virada para o atendente. O app fica inert e o foco vai para Repetir,
 * do lado do usuário. falarAoAbrir: fala assim que abre.
 */
export function abrirAtendente(frase, { falarAoAbrir = false } = {}) {
  fraseAtual = frase;
  focoAnterior = document.activeElement;
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  prepararPalavras(texto, frase);
  apoio.textContent = estado.obter().ajustes.linhaApoio;
  area.setAttribute('aria-label', `Frase para o atendente: ${frase}. Toque para repetir.`);
  caixa.hidden = false;
  document.querySelector('#app').inert = true;
  document.documentElement.classList.add('palco-aberto');
  ajustarAoEspaco(texto, area);
  reajustar();
  caixa.querySelector('[data-atendente="repetir"]').focus({ preventScroll: true });
  if (falarAoAbrir) falar();
}

/** Fecha, para a fala e devolve o foco ao elemento que abriu. */
export function fecharAtendente() {
  if (!caixa || caixa.hidden) return;
  eco?.parar();
  eco = null;
  voz.parar();
  caixa.hidden = true;
  document.querySelector('#app').inert = false;
  document.documentElement.classList.remove('palco-aberto');
  if (focoAnterior?.isConnected) focoAnterior.focus({ preventScroll: true });
}

/** Usado pelo app.js nas rotas, para fechar esta camada quando outra abre. */
export function atendenteAberto() {
  return Boolean(caixa && !caixa.hidden);
}
