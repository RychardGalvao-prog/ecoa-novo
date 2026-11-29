// Modo Palco: a frase em tela cheia, enorme, para mostrar a quem está atendendo.
// - Tocar na frase repete a fala (com o eco saindo do centro).
// - O botão Fechar fica fora da área medida e nunca é coberto.
// - "Virar" leva a mesma frase para o modo "mostrar ao atendente" (virada 180°).
// - A palavra falada acende (js/destaque.js), quando a voz manda o evento boundary.
// - Com a apresentação, mostra nome grande, curso e texto (proporções em em).
//
// O resto do app fica inert enquanto o Palco está aberto, e o foco volta ao ponto de origem ao fechar.
// Quem usa: app.js, pela rota #palco (a partir do cartão, da barra de fala, da doca, do Escrever e da apresentação).

import { ajustarAoEspaco } from './ajuste-texto.js';
import { iniciarEcoPalco } from './animacoes.js';
import * as voz from './voz.js';
import { prepararPalavras, aoFalarPalavras } from './destaque.js';
import { icone } from './interface.js';

let palco;
let area;
let texto;
let anuncio;
let eco = null;
let quadroPendente = 0;
let focoAnterior = null;
let aoFecharPedido = () => {};
let aoVirarPedido = () => {};
let comApresentacao = false;

/** Reajusta a fonte no próximo quadro, juntando vários eventos de tamanho num cálculo só. */
function reajustar() {
  cancelAnimationFrame(quadroPendente);
  quadroPendente = requestAnimationFrame(() => {
    if (!palco.hidden) ajustarAoEspaco(texto, area);
  });
}

/** Liga os botões e os observadores de tamanho. Chamado uma vez pelo app.js ao iniciar. */
export function iniciarPalco({ aoFechar, aoVirar, aoConversar }) {
  aoVirarPedido = aoVirar ?? (() => {});
  palco = document.querySelector('#palco');
  const botaoConversar = palco.querySelector('.palco-conversar');
  if (botaoConversar && aoConversar) {
    botaoConversar.replaceChildren(icone('chats-circle'));
    botaoConversar.addEventListener('click', () => aoConversar(fraseFalada));
  }
  palco = document.querySelector('#palco');
  area = palco.querySelector('.palco-area');
  texto = palco.querySelector('.palco-texto');
  anuncio = document.querySelector('#anuncio-fala');
  aoFecharPedido = aoFechar;

  palco.querySelector('.palco-fechar').addEventListener('click', () => aoFecharPedido());
  palco.querySelector('.palco-virar')?.addEventListener('click', () => aoVirarPedido(fraseFalada));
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

let fraseFalada = '';

/** Fala a frase do Palco, com o eco saindo do centro. Chamado ao tocar na área ou ao abrir com falarAoAbrir. */
function falarNoPalco() {
  eco?.parar();
  const frase = fraseFalada;
  eco = iniciarEcoPalco(palco);
  anuncio.textContent = '';
  const falou = voz.falar(frase, {
    // O destaque só vale quando o texto na tela é o mesmo que é falado (não na apresentação)
    ...(comApresentacao ? {} : aoFalarPalavras(texto)),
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
function nosDoTexto(frase) {
  return frase
    .split(/(\S+-\S+)/)
    .filter(Boolean)
    .map((parte) => {
      if (!/\S+-\S+/.test(parte)) return document.createTextNode(parte);
      const bloco = document.createElement('span');
      bloco.className = 'palco-inteira';
      bloco.textContent = parte;
      return bloco;
    });
}

/** Uma linha da apresentação (nome, curso ou texto), com a classe que define a proporção. */
function linha(classe, conteudo) {
  const span = document.createElement('span');
  span.className = classe;
  span.append(...nosDoTexto(conteudo));
  return span;
}

/**
 * Abre o Palco. conteudo pode ser só { texto } ou trazer { apresentacao: { nome, curso, texto } }:
 * aí o nome vem grande, o curso menor e o texto embaixo. As proporções ficam em em,
 * então a mesma busca de tamanho serve para os dois casos.
 */
export function abrirPalco(conteudo, { falarAoAbrir = false } = {}) {
  const { texto: frase, apresentacao } = typeof conteudo === 'string' ? { texto: conteudo } : conteudo;
  fraseFalada = frase;
  focoAnterior = document.activeElement;
  // Fecha o teclado virtual antes de medir
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  comApresentacao = Boolean(apresentacao);
  if (apresentacao) {
    texto.classList.add('palco-texto--apresentacao');
    texto.replaceChildren(
      ...[
        apresentacao.nome && linha('palco-nome', apresentacao.nome),
        apresentacao.curso && linha('palco-curso', apresentacao.curso),
        apresentacao.texto && linha('palco-linha', apresentacao.texto),
      ].filter(Boolean),
    );
  } else {
    texto.classList.remove('palco-texto--apresentacao');
    prepararPalavras(texto, frase);
  }
  area.setAttribute('aria-label', `Repetir: ${frase}`);
  palco.hidden = false;
  document.querySelector('#app').inert = true;
  document.documentElement.classList.add('palco-aberto');
  ajustarAoEspaco(texto, area);
  reajustar();
  area.focus({ preventScroll: true });
  if (falarAoAbrir) falarNoPalco();
}

/** Fecha o Palco, para a fala e devolve o foco ao elemento que o abriu. */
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

/** Usado pelo app.js nas rotas e para não mostrar a barra de fala por cima do Palco. */
export function palcoAberto() {
  return palco && !palco.hidden;
}
