// Animações do Ecoa. Só transform e opacity, pela Web Animations API.
// O eco nasce dos dois arcos de onda do símbolo oficial (lidos por marca.js).
//
// Variações:
//   'arcos'      A. os dois arcos saem da borda do cartão e se afastam
//   'contorno'   B. o contorno do cartão se duplica em anéis que crescem
//   'duradouro'  C. um arco nasce do toque e o símbolo do cabeçalho pulsa durante a fala
//
// Com prefers-reduced-motion nada se move: o cartão só troca de cor e contorno
// (classe .falando, estilizada em css/animacoes.css).
// O app usa a variação 'arcos'; as outras ficam para comparar na página testes/eco.html.
//
// Quem usa: app.js (eco do cartão e entrada das vistas), palco.js e telas/atendente.js (eco do Palco),
// interface.js (folha inferior), organizar.js e telas/onboarding.js.

import { obterOndas } from './marca.js';

const NS = 'http://www.w3.org/2000/svg';
const CURVA = 'cubic-bezier(0.16, 0.84, 0.3, 1)';
const consultaMovimento = matchMedia('(prefers-reduced-motion: reduce)');

let variante = 'arcos';
let ondas = null;
obterOndas().then((o) => (ondas = o)).catch(() => {});

/** Troca a variação do eco (só a página de teste usa). */
export function definirVarianteEco(nome) {
  variante = nome;
}

/** Variação do eco em uso. */
export function varianteEco() {
  return variante;
}

let movimentoForcadoDesligado = false;

/** Usado na página de teste para simular prefers-reduced-motion. */
export function forcarSemMovimento(ligado) {
  movimentoForcadoDesligado = ligado;
  document.documentElement.classList.toggle('sem-movimento', ligado);
}

/** Diz se o movimento deve ser evitado: preferência do sistema ou simulação da página de teste. */
export function semMovimento() {
  return movimentoForcadoDesligado || consultaMovimento.matches;
}

/** Camada fixa por cima de tudo onde vivem os ecos soltos (fora dos cartões). aria-hidden: é só visual. */
function camada() {
  let el = document.querySelector('.camada-eco');
  if (!el) {
    el = document.createElement('div');
    el.className = 'camada-eco';
    el.setAttribute('aria-hidden', 'true');
    document.body.append(el);
  }
  return el;
}

/** Um SVG com os dois arcos do símbolo oficial, recortados pela caixa dos arcos. */
function criarArcos() {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', ondas.caixa);
  svg.setAttribute('preserveAspectRatio', 'xMinYMid meet');
  const perto = document.createElementNS(NS, 'path');
  perto.setAttribute('d', ondas.perto);
  perto.setAttribute('class', 'eco-arco eco-arco-perto');
  const longe = document.createElementNS(NS, 'path');
  longe.setAttribute('d', ondas.longe);
  longe.setAttribute('class', 'eco-arco eco-arco-longe');
  svg.append(perto, longe);
  return { svg, perto, longe };
}

/** Tira o elemento do DOM quando todas as animações dele acabam (ou são canceladas). */
function removerAoFim(el, animacoes) {
  Promise.all(animacoes.map((a) => a.finished))
    .catch(() => {})
    .finally(() => el.remove());
}

/* A. Arcos que viajam: nascem dentro do cartão, junto à borda direita, e saem por ela.
   Ficam presos ao cartão, então nunca escapam da tela, e usam a cor do texto de fala,
   que tem contraste garantido sobre o lima nos três temas. */
function pulsoArcos(origem) {
  if (!ondas || !origem.isConnected) return;
  let caixa = origem.querySelector(':scope > .cartao-eco');
  if (!caixa) {
    caixa = document.createElement('span');
    caixa.className = 'cartao-eco';
    caixa.setAttribute('aria-hidden', 'true');
    origem.append(caixa);
  }
  const r = origem.getBoundingClientRect();
  const altura = Math.min(Math.max(r.height * 0.7, 40), 96);
  const largura = (altura * 256) / 604;
  const el = document.createElement('span');
  el.className = 'eco eco--arcos';
  Object.assign(el.style, {
    right: `${Math.max(6, r.width * 0.03)}px`,
    top: `calc(50% - ${altura / 2}px)`,
    width: `${largura}px`,
    height: `${altura}px`,
  });
  const { svg, perto, longe } = criarArcos();
  el.append(svg);
  caixa.append(el);
  const animacoes = [perto, longe].map((arco, i) =>
    arco.animate(
      [
        { opacity: 0, transform: 'translateX(-90%) scale(0.85)' },
        { opacity: 0.9, offset: 0.35 },
        { opacity: 0, transform: 'translateX(130%) scale(1.15)' },
      ],
      { duration: 1000, delay: i * 160, easing: CURVA, fill: 'both' },
    ),
  );
  removerAoFim(el, animacoes);
}

/* B. O cartão é o quadrado */
function pulsoContorno(origem) {
  if (!origem.isConnected) return;
  const r = origem.getBoundingClientRect();
  const raio = getComputedStyle(origem).borderRadius;
  const animacoes = [];
  const elementos = [0, 1].map((i) => {
    const anel = document.createElement('div');
    anel.className = 'eco eco--contorno';
    Object.assign(anel.style, {
      left: `${r.left}px`,
      top: `${r.top}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
      borderRadius: raio,
    });
    camada().append(anel);
    const folga = 14 + i * 12;
    animacoes.push(
      anel.animate(
        [
          { opacity: 0.95, transform: 'scale(1, 1)' },
          { opacity: 0, transform: `scale(${(r.width + folga * 2) / r.width}, ${(r.height + folga * 2) / r.height})` },
        ],
        { duration: 900, delay: i * 180, easing: CURVA, fill: 'both' },
      ),
    );
    return anel;
  });
  elementos.forEach((anel, i) => removerAoFim(anel, [animacoes[i]]));
}

/* C. Um arco curto nasce do ponto tocado */
function pulsoToque(origem, ponto) {
  if (!ondas) return;
  const r = origem.getBoundingClientRect();
  const x = ponto?.x ?? r.left + r.width / 2;
  const y = ponto?.y ?? r.top + r.height / 2;
  const altura = 56;
  const largura = (altura * 256) / 604;
  const el = document.createElement('div');
  el.className = 'eco eco--arcos';
  Object.assign(el.style, { left: `${x}px`, top: `${y - altura / 2}px`, width: `${largura}px`, height: `${altura}px` });
  const { svg, perto, longe } = criarArcos();
  el.append(svg);
  camada().append(el);
  const animacoes = [perto, longe].map((arco, i) =>
    arco.animate(
      [
        { opacity: 0, transform: 'translateX(-20%) scale(0.7)' },
        { opacity: 1, offset: 0.3 },
        { opacity: 0, transform: 'translateX(60%) scale(1.1)' },
      ],
      { duration: 760, delay: i * 110, easing: CURVA, fill: 'both' },
    ),
  );
  removerAoFim(el, animacoes);
}

/**
 * Começa o eco a partir de um elemento. Devolve { parar } para chamar quando a fala terminar.
 * Enquanto a fala dura, o elemento fica com a classe .falando.
 */
export function iniciarEco(origem, { ponto, variante: v = variante } = {}) {
  origem.classList.add('falando');
  let intervalo = 0;
  if (!semMovimento()) {
    if (v === 'arcos') {
      pulsoArcos(origem);
      intervalo = setInterval(() => pulsoArcos(origem), 1250);
    } else if (v === 'contorno') {
      pulsoContorno(origem);
      intervalo = setInterval(() => pulsoContorno(origem), 1500);
    } else {
      pulsoToque(origem, ponto);
    }
  }
  // Em todas as variações o símbolo do cabeçalho pulsa enquanto a voz fala
  document.documentElement.classList.add('ecoando');
  return {
    parar() {
      clearInterval(intervalo);
      origem.classList.remove('falando');
      document.documentElement.classList.remove('ecoando');
    },
  };
}

/* Palco: os arcos nascem do centro e vão para os dois lados, atrás da frase */
function arcoSolto(tipo) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', ondas.caixa);
  svg.setAttribute('preserveAspectRatio', 'xMinYMid meet');
  const caminho = document.createElementNS(NS, 'path');
  caminho.setAttribute('d', ondas[tipo]);
  caminho.setAttribute('class', `eco-arco-${tipo}`);
  svg.append(caminho);
  return svg;
}

/** Quatro peças (perto e longe, para cada lado). O lado esquerdo é espelhado com scale negativo em X. */
function pulsoPalco(palco) {
  if (!ondas) return;
  const alvo = palco.querySelector('.palco-eco');
  if (!alvo) return;
  const largura = alvo.clientWidth;
  const altura = Math.min(alvo.clientHeight * 0.8, Math.min(largura, alvo.clientHeight) * 0.75);
  const larguraPeca = (altura * 256) / 604;
  const distancia = largura / 2 - larguraPeca * 0.15;
  const animacoes = [];
  const pecas = [];
  for (const sentido of [-1, 1]) {
    ['perto', 'longe'].forEach((tipo, i) => {
      const peca = document.createElement('div');
      peca.className = 'palco-eco-peca';
      Object.assign(peca.style, {
        width: `${larguraPeca}px`,
        height: `${altura}px`,
        left: `${largura / 2 - larguraPeca / 2}px`,
        top: `${alvo.clientHeight / 2 - altura / 2}px`,
      });
      peca.append(arcoSolto(tipo));
      alvo.append(peca);
      pecas.push(peca);
      animacoes.push(
        peca.animate(
          [
            { opacity: 0, transform: `translateX(${sentido * larguraPeca * 0.6}px) scale(${sentido * 0.8}, 0.8)` },
            { opacity: 0.55, offset: 0.25 },
            { opacity: 0, transform: `translateX(${sentido * distancia}px) scale(${sentido * 1.2}, 1.2)` },
          ],
          { duration: 1500, delay: i * 220, easing: CURVA, fill: 'both' },
        ),
      );
    });
  }
  pecas.forEach((peca, i) => removerAoFim(peca, [animacoes[i]]));
}

/**
 * Eco do Palco e do "mostrar ao atendente": pulsos do centro enquanto a fala dura.
 * Devolve { parar }. Sem movimento, fica só a classe .falando (troca de cor).
 */
export function iniciarEcoPalco(palco) {
  palco.classList.add('falando');
  let intervalo = 0;
  if (!semMovimento()) {
    pulsoPalco(palco);
    intervalo = setInterval(() => pulsoPalco(palco), 1600);
  }
  return {
    parar() {
      clearInterval(intervalo);
      palco.classList.remove('falando');
    },
  };
}

/** Entrada curta de uma vista, em resposta à navegação. */
export function entrarVista(el) {
  if (semMovimento() || !el.animate) return;
  el.animate(
    [
      { opacity: 0, transform: 'translateY(10px)' },
      { opacity: 1, transform: 'none' },
    ],
    { duration: 220, easing: CURVA },
  );
}

/** Folha inferior (diálogos) subindo da base. */
export function abrirFolha(dialogo) {
  if (semMovimento()) return;
  dialogo.animate(
    [
      { opacity: 0, transform: 'translateY(24px)' },
      { opacity: 1, transform: 'none' },
    ],
    { duration: 240, easing: CURVA },
  );
}
