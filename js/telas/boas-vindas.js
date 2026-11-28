// Boas-vindas curta no primeiro acesso. O toque em "Testar a voz" também libera a fala no iOS.

import * as estado from '../estado.js';
import * as voz from '../voz.js';
import { el, icone } from '../interface.js';
import { montarLogo } from '../marca.js';

let caixa;
let ganchos;

/**
 * @param {object} g
 * @param {(texto: string, origem: Element) => void} g.falar
 * @param {() => void} g.aoTerminar
 */
export function iniciarBoasVindas(g) {
  ganchos = g;
  caixa = document.querySelector('#boas-vindas');
}

export function mostrarBoasVindas() {
  const logo = el('span', { class: 'logo' });
  const aviso = el('div', { id: 'bv-aviso-voz' });
  const testar = el('button', { class: 'botao botao--secundario falavel', type: 'button' }, icone('speaker-high'), 'Testar a voz');
  const comecar = el('button', { class: 'botao botao--principal', type: 'button' }, 'Começar');

  testar.addEventListener('click', () => ganchos.falar('Olá! Eu sou o Ecoa. Toque numa frase e eu falo por você.', testar));
  comecar.addEventListener('click', fechar);

  caixa.replaceChildren(
    el(
      'div',
      { class: 'boas-vindas-miolo', tabindex: '-1' },
      logo,
      el('h1', { id: 'bv-titulo' }, el('span', {}, 'Toque.'), el('span', {}, 'O Ecoa'), el('span', {}, 'fala por você.')),
      el(
        'div',
        { class: 'boas-vindas-texto' },
        el('p', {}, 'Frases prontas para a secretaria, a biblioteca, o RU e o dia a dia. Quando precisar, escreva o que quiser.'),
        el('p', {}, 'No Palco, a frase ocupa a tela inteira para você mostrar a quem está atendendo.'),
      ),
      aviso,
      el('div', { class: 'boas-vindas-acoes' }, testar, comecar),
    ),
  );
  montarLogo(logo, 'assets/brand/svg/ecoa-logo-completo.svg');
  caixa.hidden = false;
  caixa.classList.add('boas-vindas');
  document.querySelector('#app').inert = true;
  // Foco no começo da caixa: o leitor de tela lê de cima, sem anel aceso num botão
  caixa.querySelector('.boas-vindas-miolo').focus({ preventScroll: true });

  const mostrarAvisoVoz = () => {
    const s = voz.estadoVoz();
    if (!s.suportada || (s.carregou && !s.temPortugues)) {
      aviso.replaceChildren(
        el(
          'div',
          { class: 'alerta', role: 'note' },
          icone('warning'),
          el('div', {}, el('p', {}, el('strong', {}, 'Sem voz em português aqui.')), el('p', {}, voz.dicaSemVoz())),
        ),
      );
    } else {
      aviso.replaceChildren();
    }
  };
  voz.carregarVozes().then(mostrarAvisoVoz);
}

function fechar() {
  estado.atualizar((d) => (d.boasVindasVistas = true), 'boas-vindas');
  caixa.hidden = true;
  caixa.replaceChildren();
  document.querySelector('#app').inert = false;
  ganchos.aoTerminar();
}

export function boasVindasAbertas() {
  return caixa && !caixa.hidden;
}
