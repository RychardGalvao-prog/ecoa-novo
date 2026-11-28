// Ecoa: ponto de entrada. Liga estado, voz, telas, Palco e rotas.

import * as estado from './estado.js';
import * as voz from './voz.js';
import { gerarPaleta } from './cor.js';
import { montarLogo } from './marca.js';
import { iniciarEco, entrarVista } from './animacoes.js';
import { icone, el, avisar } from './interface.js';
import { iniciarPalco, abrirPalco, fecharPalco, palcoAberto } from './palco.js';
import { iniciarFrases, renderizarFrases, textoAbertura, atualizarSaudacao } from './telas/frases.js';
import { iniciarDialogos, abrirAcoes, abrirEditor } from './telas/dialogos.js';
import { iniciarEscrever, renderizarHistorico, focarCampo } from './telas/escrever.js';
import { iniciarAjustes, renderizarAjustes } from './telas/ajustes.js';
import { iniciarBoasVindas, mostrarBoasVindas, boasVindasAbertas } from './telas/boas-vindas.js';

const raiz = document.documentElement;
const consultaEscuro = matchMedia('(prefers-color-scheme: dark)');
const consultaContraste = matchMedia('(prefers-contrast: more)');

/* Aparência: tema, cor de destaque e escalas */

function temaResolvido() {
  const { tema } = estado.obter().ajustes;
  if (tema !== 'sistema') return tema;
  if (consultaContraste.matches) return 'contraste';
  return consultaEscuro.matches ? 'escuro' : 'claro';
}

let variaveisDestaque = [];

function aplicarAparencia() {
  const { ajustes } = estado.obter();
  const tema = temaResolvido();
  raiz.dataset.tema = tema;
  raiz.style.setProperty('--escala-texto', ajustes.tamanhoTexto);
  raiz.style.setProperty('--escala-toque', ajustes.tamanhoBotoes);

  variaveisDestaque.forEach((nome) => raiz.style.removeProperty(nome));
  variaveisDestaque = [];
  if (ajustes.corDestaque && tema !== 'contraste') {
    const paleta = gerarPaleta(ajustes.corDestaque, tema);
    for (const [nome, valor] of Object.entries(paleta)) {
      raiz.style.setProperty(nome, valor);
      variaveisDestaque.push(nome);
    }
  }
  const fundo = getComputedStyle(raiz).getPropertyValue('--cor-fundo').trim();
  document.querySelector('meta[name="theme-color"]').setAttribute('content', fundo);
}

consultaEscuro.addEventListener('change', aplicarAparencia);
consultaContraste.addEventListener('change', aplicarAparencia);

function aplicarVoz() {
  const { vozURI, velocidade, tom } = estado.obter().ajustes;
  voz.definirPreferencias({ vozURI, velocidade, tom });
}

/* Fala: um ponto só para tudo que o app fala */

const anuncio = document.querySelector('#anuncio-fala');
let ecoAtual = null;
let barraFala = null;
let esconderBarra = 0;
let textoFalado = '';

function criarBarraFala() {
  barraFala = el(
    'div',
    { class: 'barra-fala', hidden: true },
    icone('waveform'),
    el('span', { class: 'barra-fala-texto' }),
    el('button', { class: 'botao botao--secundario', type: 'button', 'data-barra': 'palco' }, icone('arrows-out'), 'Palco'),
    el('button', { class: 'botao', type: 'button', 'data-barra': 'parar', 'aria-label': 'Parar a fala' }, icone('x')),
  );
  barraFala.addEventListener('click', (e) => {
    const acao = e.target.closest('[data-barra]')?.dataset.barra;
    if (acao === 'palco') mostrarNoPalco(textoFalado);
    if (acao === 'parar') {
      voz.parar();
      barraFala.hidden = true;
    }
  });
  document.querySelector('#app').append(barraFala);
}

function mostrarBarra(texto, falandoAgora) {
  clearTimeout(esconderBarra);
  barraFala.querySelector('.barra-fala-texto').textContent = falandoAgora ? 'Falando' : 'Mostrar no Palco?';
  barraFala.querySelector('[data-barra="parar"]').hidden = !falandoAgora;
  barraFala.hidden = false;
  if (!falandoAgora) esconderBarra = setTimeout(() => (barraFala.hidden = true), 3500);
}

/**
 * Fala um texto e faz o eco a partir do elemento de origem.
 * @param {string} texto
 * @param {Element|null} origem
 * @param {{fraseId?: string, ponto?: {x:number,y:number}}} extra
 */
function falar(texto, origem, { fraseId, ponto } = {}) {
  ecoAtual?.parar();
  ecoAtual = null;
  textoFalado = texto;
  const eco = origem ? iniciarEco(origem, { ponto }) : null;
  ecoAtual = eco;
  anuncio.textContent = '';
  requestAnimationFrame(() => (anuncio.textContent = `Falando: ${texto}`));
  if (fraseId) estado.registrarUso(fraseId);
  if (!boasVindasAbertas()) mostrarBarra(texto, true);

  const falou = voz.falar(texto, {
    aoTerminar: () => {
      eco?.parar();
      if (ecoAtual === eco) ecoAtual = null;
      if (!palcoAberto() && !boasVindasAbertas() && textoFalado === texto) mostrarBarra(texto, false);
    },
  });

  if (!falou) {
    // Sem voz: o eco ainda confirma o toque e o aviso explica o que fazer
    setTimeout(() => eco?.parar(), 900);
    avisarSemVoz(true);
  }
}

let avisouSemVoz = false;

function avisarSemVoz(forcar = false) {
  const s = voz.estadoVoz();
  const semVoz = !s.suportada || (s.carregou && !s.temPortugues);
  if (!semVoz || (avisouSemVoz && !forcar)) return;
  avisouSemVoz = true;
  avisar('Sem voz em português neste navegador. Use o Palco para mostrar a frase.', {
    acao: 'Como resolver',
    aoAcionar: () => {
      location.hash = '#ajustes';
      requestAnimationFrame(() => document.querySelector('#grupo-voz')?.scrollIntoView({ block: 'start' }));
    },
    duracao: 8000,
  });
}

/* Palco e rotas */

let palcoTexto = '';
let entrouNoPalcoPeloApp = false;

function mostrarNoPalco(texto) {
  palcoTexto = texto;
  voz.parar();
  barraFala.hidden = true;
  entrouNoPalcoPeloApp = true;
  if (location.hash === '#palco') abrirPalco(texto, { falarAoAbrir: true });
  else location.hash = '#palco';
}

function fecharPalcoPedido() {
  if (entrouNoPalcoPeloApp) {
    entrouNoPalcoPeloApp = false;
    history.back();
  } else {
    location.replace('#inicio');
  }
}

const VISTAS = {
  inicio: { secao: '#vista-frases', titulo: null, doca: true },
  escrever: { secao: '#vista-escrever', titulo: 'Escrever', doca: true },
  ajustes: { secao: '#vista-ajustes', titulo: 'Ajustes', doca: false },
};

let vistaAtual = null;

function rotaAtual() {
  const nome = location.hash.replace('#', '');
  if (nome === 'palco') return 'palco';
  return VISTAS[nome] ? nome : 'inicio';
}

function aplicarRota() {
  const rota = rotaAtual();
  if (rota === 'palco') {
    if (!palcoTexto) {
      location.replace('#inicio');
      return;
    }
    abrirPalco(palcoTexto, { falarAoAbrir: true });
    return;
  }
  if (palcoAberto()) fecharPalco();
  if (rota === vistaAtual) return;

  const anterior = vistaAtual;
  vistaAtual = rota;
  // A barra de fala pertence à tela onde a fala começou
  if (barraFala) barraFala.hidden = true;
  const config = VISTAS[rota];
  for (const [nome, v] of Object.entries(VISTAS)) document.querySelector(v.secao).hidden = nome !== rota;

  const titulo = document.querySelector('#titulo-vista');
  const subvista = Boolean(config.titulo);
  titulo.hidden = !subvista;
  titulo.textContent = config.titulo ?? '';
  document.querySelector('#botao-voltar').hidden = !subvista;
  document.querySelector('#logo-cabecalho').hidden = subvista;
  document.querySelector('#acoes-cabecalho').hidden = subvista;
  document.querySelector('#doca').hidden = !config.doca;
  document.title = subvista ? `${config.titulo} · Ecoa` : 'Ecoa';

  const conteudo = document.querySelector('#conteudo');
  conteudo.scrollTop = 0;
  if (rota === 'ajustes') renderizarAjustes();
  entrarVista(document.querySelector(config.secao));
  medirDoca();

  // Foco: título da subvista, ou o conteúdo ao voltar para o início
  if (anterior !== null) {
    if (rota === 'escrever') focarCampo();
    else if (subvista) {
      titulo.tabIndex = -1;
      titulo.focus({ preventScroll: true });
    } else conteudo.focus({ preventScroll: true });
  }
}

window.addEventListener('hashchange', aplicarRota);

/* Layout: altura visível (teclado virtual), doca e cabeçalho */

// Maior altura vista na orientação atual. Com interactive-widget=resizes-content a
// janela inteira encolhe com o teclado, então comparar com innerHeight não serve.
let alturaCheia = 0;
let orientacao = '';

function medirAltura() {
  const vv = window.visualViewport;
  const altura = vv ? vv.height : window.innerHeight;
  const agora = window.innerWidth > window.innerHeight ? 'paisagem' : 'retrato';
  if (agora !== orientacao) {
    orientacao = agora;
    alturaCheia = 0;
  }
  alturaCheia = Math.max(alturaCheia, altura, window.innerHeight);
  raiz.style.setProperty('--altura-visivel', `${altura}px`);
  const campoFocado = document.activeElement?.matches?.('textarea, input[type="text"], input:not([type])');
  raiz.classList.toggle('teclado-aberto', Boolean(campoFocado && altura < alturaCheia * 0.78));
  medirDoca();
}

function medirDoca() {
  const doca = document.querySelector('#doca');
  const altura = doca.hidden || getComputedStyle(doca).display === 'none' ? 0 : doca.offsetHeight;
  raiz.style.setProperty('--altura-doca', `${altura}px`);
}

window.visualViewport?.addEventListener('resize', medirAltura);
window.addEventListener('resize', medirAltura);
document.addEventListener('focusin', medirAltura);
document.addEventListener('focusout', () => setTimeout(medirAltura, 50));

/* Respostas rápidas */

function renderizarRespostas() {
  const caixa = document.querySelector('#respostas');
  caixa.replaceChildren(
    ...estado.respostasRapidas().map((r) =>
      el(
        'button',
        { class: 'resposta falavel afundavel', type: 'button', dataset: { texto: r.texto } },
        icone(r.icone),
        r.rotulo,
      ),
    ),
  );
}

document.querySelector('#respostas').addEventListener('click', (e) => {
  const botao = e.target.closest('.resposta');
  if (botao) falar(botao.dataset.texto, botao, { ponto: { x: e.clientX, y: e.clientY } });
});

/* Início */

function montarCabecalho() {
  montarLogo(document.querySelector('#logo-cabecalho'), 'assets/brand/svg/ecoa-logo-horizontal.svg');
  document.querySelector('#link-escrever').replaceChildren(icone('pencil-simple'), 'Escrever');
  document.querySelector('#link-ajustes').replaceChildren(icone('gear-six'));
  document.querySelector('#botao-voltar').replaceChildren(icone('arrow-left'));
  const cabecalho = document.querySelector('#cabecalho');
  document.querySelector('#conteudo').addEventListener(
    'scroll',
    (e) => cabecalho.classList.toggle('rolado', e.target.scrollTop > 4),
    { passive: true },
  );
}

function editarAbertura() {
  location.hash = '#ajustes';
  requestAnimationFrame(() => {
    const campo = document.querySelector('#abertura-texto');
    campo?.scrollIntoView({ block: 'center' });
    campo?.focus({ preventScroll: true });
  });
}

function iniciar() {
  aplicarAparencia();
  aplicarVoz();
  montarCabecalho();
  criarBarraFala();
  renderizarRespostas();

  iniciarDialogos({ falar, mostrarNoPalco, textoAbertura, editarAbertura });
  iniciarFrases({ falar, abrirAcoes, abrirEditor });
  iniciarEscrever({ falar, mostrarNoPalco, abrirEditor });
  iniciarAjustes({ falar, reverBoasVindas: mostrarBoasVindas });
  iniciarPalco({ aoFechar: fecharPalcoPedido });
  iniciarBoasVindas({
    falar,
    aoTerminar: () => {
      document.querySelector('#conteudo').focus({ preventScroll: true });
      avisarSemVoz();
    },
  });

  estado.aoMudar(({ motivo, salvou }) => {
    if (!salvou) avisar('Não foi possível salvar. O armazenamento do navegador pode estar cheio ou bloqueado.');
    if (motivo === 'ajustes' || motivo === 'tudo') {
      aplicarAparencia();
      aplicarVoz();
      renderizarRespostas();
    }
    // 'uso' não redesenha: o cartão que está falando não pode sumir no meio do eco
    if (motivo === 'frases' || motivo === 'abertura' || motivo === 'tudo') renderizarFrases();
    if (motivo === 'historico' || motivo === 'tudo') renderizarHistorico();
    if (motivo === 'tudo') renderizarAjustes();
    if (motivo === 'ajustes') medirDoca();
  });

  // Se o app abrir direto em #palco, não há frase: volta ao início
  if (rotaAtual() === 'palco') history.replaceState(null, '', '#inicio');
  aplicarRota();
  medirAltura();
  setInterval(atualizarSaudacao, 60 * 1000);

  voz.carregarVozes().then(() => {
    if (!vistaAtual || boasVindasAbertas()) return;
    avisarSemVoz();
  });

  if (!estado.obter().boasVindasVistas) mostrarBoasVindas();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch((erro) => console.warn('Service worker não registrado.', erro));
  }
}

iniciar();
