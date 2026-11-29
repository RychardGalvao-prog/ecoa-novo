// Ecoa: ponto de entrada. Liga estado, voz, telas, camadas e rotas.
//
// Arquitetura (sem framework, módulos ES):
//   estado.js      dados e regras de negócio; toda mudança passa por estado.atualizar(fn, motivo)
//   telas/*.js     cada tela desenha a partir do estado e chama os "ganchos" daqui para agir
//   app.js         (este) junta tudo: aparência, fala, rotas, doca e o redesenho por motivo
//
// Fala: tudo o que o app fala passa por falar() (eco, vibração, som, barra de fala, anúncio para
// leitor de tela). Frases com lacuna ou variável passam antes por resolverFrase(), que pergunta
// o que falta e entrega o texto final dentro do último toque (exigência do iPhone para falar).
//
// Rotas (hash, para o Voltar do celular funcionar):
//   #inicio #escrever #ajustes #perfis          vistas dentro do app
//   #palco #atendente #conversa                 camadas de tela cheia sobre o app
//   #pacote=...                                 link de pacote: mostra a prévia e volta ao início
// A emergência não tem rota: abre por cima de tudo, de qualquer tela.
//
// Redesenho por "motivo" (ver estado.aoMudar mais abaixo): 'uso' não redesenha nada, para o
// cartão que está falando não sumir no meio do eco; 'ordem' também não (o Organizar já moveu).

import * as estado from './estado.js';
import * as voz from './voz.js';
import { gerarPaleta } from './cor.js';
import { montarLogo } from './marca.js';
import { iniciarEco, entrarVista } from './animacoes.js';
import { icone, el, avisar, mostrarFaixa, limparFaixa, faixaOcupadaPor } from './interface.js';
import { vibrar, somDeFala } from './retorno.js';
import { limparOrfas } from './fotos.js';
import { iniciarPalco, abrirPalco, fecharPalco, palcoAberto } from './palco.js';
import { iniciarAtendente, abrirAtendente, fecharAtendente, atendenteAberto } from './telas/atendente.js';
import { iniciarFrases, renderizarFrases, textoInicial, atualizarSaudacao } from './telas/frases.js';
import { iniciarDialogos, abrirAcoes, abrirEditor, pedirVariaveis, escolherLacunas } from './telas/dialogos.js';
import { lacunasDoTexto } from './lacunas.js';
import { iniciarEscrever, renderizarHistorico, renderizarSugestoes, focarCampo } from './telas/escrever.js';
import { iniciarAjustes, renderizarAjustes } from './telas/ajustes.js';
import { iniciarPerfis, renderizarPerfis, abrirSeletorDePerfil } from './telas/perfis.js';
import { iniciarOnboarding, mostrarOnboarding, onboardingAberto } from './telas/onboarding.js';
import { iniciarEmergencia, ligarBotaoEmergencia, editarFicha } from './telas/emergencia.js';
import { iniciarConversa, abrirConversa, fecharConversa, conversaAberta } from './telas/conversa.js';
import { iniciarPacotes, abrirPacoteDoLink, abrirCompartilhar, abrirArquivoDePacote, lerQrComCamera } from './telas/pacotes.js';
import { codigoDoLink } from './pacotes.js';

const raiz = document.documentElement;
const consultaEscuro = matchMedia('(prefers-color-scheme: dark)');
const consultaContraste = matchMedia('(prefers-contrast: more)');

/* Aparência: tema, cor de destaque, escalas e mão dominante */

/** Tema efetivo: "sistema" segue o aparelho, e pedir mais contraste no sistema vence o escuro. */
function temaResolvido() {
  const { tema } = estado.obter().ajustes;
  if (tema !== 'sistema') return tema;
  if (consultaContraste.matches) return 'contraste';
  return consultaEscuro.matches ? 'escuro' : 'claro';
}

let variaveisDestaque = [];

/**
 * Aplica tema, mão dominante, escalas e cor de destaque na raiz.
 * O alto contraste ignora o destaque, para nunca perder o contraste AAA fixo.
 * Também pinta a barra do navegador (theme-color) com o fundo do tema.
 */
function aplicarAparencia() {
  const { ajustes } = estado.obter();
  const tema = temaResolvido();
  raiz.dataset.tema = tema;
  raiz.dataset.mao = ajustes.mao;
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
  renderizarAcoesDaDoca();
}

consultaEscuro.addEventListener('change', aplicarAparencia);
consultaContraste.addEventListener('change', aplicarAparencia);

/** Passa ao voz.js a voz do perfil ativo (ou a geral), com velocidade e tom. */
function aplicarVoz() {
  voz.definirPreferencias(estado.vozEfetiva());
}

/* Fala: um ponto só para tudo que o app fala */

const anuncio = document.querySelector('#anuncio-fala');
let ecoAtual = null;
let textoFalado = '';

/** Faixa sobre a doca: "Falando" com Parar enquanto fala, depois oferece levar a frase ao Palco. */
function barraDeFala(falandoAgora) {
  return el(
    'div',
    { class: 'barra-fala' },
    icone('waveform'),
    el('span', { class: 'barra-fala-texto' }, falandoAgora ? 'Falando' : 'Mostrar no Palco?'),
    el(
      'button',
      { class: 'botao botao--secundario', type: 'button', onclick: () => mostrarNoPalco(textoFalado) },
      icone('arrows-out'),
      'Palco',
    ),
    falandoAgora
      ? el(
          'button',
          {
            class: 'botao',
            type: 'button',
            'aria-label': 'Parar a fala',
            onclick: () => {
              voz.parar();
              limparFaixa('fala');
            },
          },
          icone('x'),
        )
      : null,
  );
}

function mostrarBarra(falandoAgora) {
  mostrarFaixa(barraDeFala(falandoAgora), { tipo: 'fala', duracao: falandoAgora ? 0 : 3500 });
}

/**
 * Fala um texto e faz o eco a partir do elemento de origem.
 * @param {string} texto
 * @param {Element|null} origem
 * @param {{fraseId?: string, ponto?: {x:number,y:number}, mostrarBarra?: boolean}} extra
 */
function falar(texto, origem, { fraseId, ponto, mostrarBarra: comBarra = true } = {}) {
  const { vibracao, som } = estado.obter().ajustes;
  vibrar(vibracao);
  somDeFala(som);
  ecoAtual?.parar();
  textoFalado = texto;
  const eco = origem ? iniciarEco(origem, { ponto }) : null;
  ecoAtual = eco;
  anuncio.textContent = '';
  requestAnimationFrame(() => (anuncio.textContent = `Falando: ${texto}`));
  if (fraseId) estado.registrarUso(fraseId);
  const usarBarra = comBarra && !onboardingAberto();
  if (usarBarra) mostrarBarra(true);
  renderizarAcoesDaDoca();

  const falou = voz.falar(texto, {
    aoTerminar: () => {
      eco?.parar();
      if (ecoAtual === eco) ecoAtual = null;
      if (usarBarra && !palcoAberto() && textoFalado === texto && faixaOcupadaPor() === 'fala') mostrarBarra(false);
    },
  });

  if (!falou) {
    // Sem voz: o eco ainda confirma o toque e o aviso explica o que fazer
    setTimeout(() => eco?.parar(), 900);
    limparFaixa('fala');
    avisarSemVoz(true);
  }
}

/**
 * Resolve uma frase antes de usar: primeiro as lacunas ({?lista}, escolhidas na hora em cartões),
 * depois as variáveis vazias ({nome}, perguntadas uma vez). aoPronto recebe o texto final
 * dentro do último toque da pessoa, então a fala continua liberada no iPhone.
 */
function resolverFrase(textoBruto, aoPronto) {
  const listas = lacunasDoTexto(textoBruto);
  if (listas.length) {
    escolherLacunas(textoBruto, listas, (completo) => resolverVariaveis(completo, aoPronto));
    return;
  }
  resolverVariaveis(textoBruto, aoPronto);
}

/** Variáveis vazias: pergunta o valor uma vez ou fala sem o trecho, conforme a escolha da pessoa. */
function resolverVariaveis(texto, aoPronto) {
  const faltam = estado.variaveisFaltando(texto);
  if (!faltam.length) {
    aoPronto(estado.preencherVariaveis(texto));
    return;
  }
  pedirVariaveis(faltam, {
    aoFalar: ({ omitir }) => aoPronto(estado.preencherVariaveis(texto, { omitirFaltantes: omitir })),
  });
}

/** Salvar uma variável ou escolher numa folha redesenha a tela: acha o cartão novo para o eco. */
function origemAtual(origem, fraseId) {
  if (origem?.isConnected || !fraseId) return origem ?? null;
  return document.querySelector(`[data-falar="${CSS.escape(fraseId)}"]`)?.closest('.falavel') ?? null;
}

/** Fala uma frase com lacunas e variáveis: nunca fala "chave nome" nem "lacuna". */
function falarFrase(textoBruto, origem, extra = {}) {
  resolverFrase(textoBruto, (final) => falar(final, origemAtual(origem, extra.fraseId), extra));
}

/** Mostra uma frase (com lacunas e variáveis resolvidas) no Palco ou para o atendente. */
function mostrarFrase(textoBruto, destino = 'palco') {
  resolverFrase(textoBruto, (final) => (destino === 'atendente' ? mostrarAoAtendente(final) : mostrarNoPalco(final)));
}

let avisouSemVoz = false;

/** Avisa quando não há voz pt-BR, com atalho para a ajuda de voz nos Ajustes. Uma vez só, salvo quando uma fala falha (forcar). */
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

let palcoConteudo = null;
let atendenteTexto = '';
// true quando o Palco/atendente foi aberto por dentro do app (então Fechar = voltar no histórico)
let entrouNoPalcoPeloApp = false;

/*
 * Foco ao fechar Palco, atendente e conversa: essas camadas abrem por rota, e mudar o hash
 * tira o foco do botão antes de a camada guardá-lo. Então o app guarda o gatilho aqui, antes,
 * e devolve o foco a ele ao fechar (ou ao cartão equivalente, se a tela foi redesenhada).
 */
let gatilhoDaCamada = null;

function guardarGatilho() {
  const ativo = document.activeElement;
  if (!ativo || ativo === document.body || ativo.closest('#palco, #atendente, #conversa')) return;
  gatilhoDaCamada = { elemento: ativo, frase: ativo.closest('[data-falar]')?.dataset.falar ?? null };
}

function devolverFocoDaCamada() {
  const g = gatilhoDaCamada;
  gatilhoDaCamada = null;
  const alvo =
    (g?.elemento?.isConnected && g.elemento) ||
    (g?.frase && document.querySelector(`[data-falar="${CSS.escape(g.frase)}"]`)) ||
    document.querySelector('#conteudo');
  alvo.focus({ preventScroll: true });
}

/** @param {string|{texto:string, apresentacao?:object}} conteudo */
function mostrarNoPalco(conteudo) {
  if (!palcoAberto() && !atendenteAberto()) guardarGatilho();
  palcoConteudo = typeof conteudo === 'string' ? { texto: conteudo } : conteudo;
  voz.parar();
  limparFaixa('fala');
  entrouNoPalcoPeloApp = true;
  if (location.hash === '#palco') abrirPalco(palcoConteudo, { falarAoAbrir: true });
  else location.hash = '#palco';
}

/** Mostra a frase virada 180° para o atendente (rota #atendente, para o Voltar funcionar). */
function mostrarAoAtendente(texto) {
  if (!palcoAberto() && !atendenteAberto()) guardarGatilho();
  atendenteTexto = texto;
  voz.parar();
  limparFaixa('fala');
  // Vindo do Palco, troca a rota em vez de empilhar: Voltar leva para onde a pessoa estava antes
  if (location.hash === '#palco') {
    location.replace('#atendente');
    return;
  }
  entrouNoPalcoPeloApp = true;
  if (location.hash === '#atendente') abrirAtendente(texto, { falarAoAbrir: true });
  else location.hash = '#atendente';
}

/** Abre a conversa de duas vias (rota #conversa). frase: começa com ela (vinda do Palco). */
let conversaFrase = '';
function irParaConversa(frase = '') {
  if (!palcoAberto() && !atendenteAberto()) guardarGatilho();
  conversaFrase = frase;
  voz.parar();
  limparFaixa('fala');
  if (location.hash === '#palco' || location.hash === '#atendente') {
    location.replace('#conversa');
    return;
  }
  entrouNoPalcoPeloApp = true;
  location.hash = '#conversa';
}

/** Do atendente para o Palco, com a mesma frase. */
function doAtendenteParaPalco(texto) {
  palcoConteudo = { texto };
  location.replace('#palco');
}

/** Fechar uma camada: volta no histórico se ela foi aberta pelo app; se veio de link direto, vai ao início. */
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
  perfis: { secao: '#vista-perfis', titulo: 'Perfis', doca: false, voltar: '#ajustes' },
};

let vistaAtual = null;

/** Nome da rota pelo hash. Hash desconhecido cai no início. */
function rotaAtual() {
  const nome = location.hash.replace('#', '');
  if (nome === 'palco' || nome === 'atendente' || nome === 'conversa') return nome;
  return VISTAS[nome] ? nome : 'inicio';
}

/**
 * Mostra a vista ou a camada da rota atual e fecha as outras.
 * Nas vistas, troca título, botão Voltar e cabeçalho e move o foco para o título (leitor de tela).
 */
function aplicarRota() {
  const rota = rotaAtual();
  if (rota === 'palco') {
    if (!palcoConteudo) {
      location.replace('#inicio');
      return;
    }
    if (atendenteAberto()) fecharAtendente();
    if (conversaAberta()) fecharConversa();
    abrirPalco(palcoConteudo, { falarAoAbrir: true });
    return;
  }
  if (rota === 'conversa') {
    if (palcoAberto()) fecharPalco();
    if (atendenteAberto()) fecharAtendente();
    abrirConversa(conversaFrase);
    conversaFrase = '';
    return;
  }
  if (rota === 'atendente') {
    if (!atendenteTexto) {
      location.replace('#inicio');
      return;
    }
    if (palcoAberto()) fecharPalco();
    abrirAtendente(atendenteTexto, { falarAoAbrir: true });
    return;
  }
  const haviaCamada = palcoAberto() || atendenteAberto() || conversaAberta();
  if (palcoAberto()) fecharPalco();
  if (atendenteAberto()) fecharAtendente();
  if (conversaAberta()) fecharConversa();
  if (haviaCamada) devolverFocoDaCamada();
  if (rota === vistaAtual) return;

  const anterior = vistaAtual;
  vistaAtual = rota;
  // A barra de fala pertence à tela onde a fala começou
  limparFaixa('fala');
  const config = VISTAS[rota];
  for (const [nome, v] of Object.entries(VISTAS)) document.querySelector(v.secao).hidden = nome !== rota;

  const titulo = document.querySelector('#titulo-vista');
  const subvista = Boolean(config.titulo);
  // No início o título existe só para leitor de tela ("Frases"); nas subvistas ele aparece
  titulo.hidden = false;
  titulo.classList.toggle('visualmente-oculto', !subvista);
  titulo.textContent = config.titulo ?? 'Frases';
  const voltar = document.querySelector('#botao-voltar');
  voltar.hidden = !subvista;
  voltar.setAttribute('href', config.voltar ?? '#inicio');
  voltar.setAttribute('aria-label', config.voltar ? 'Voltar para os Ajustes' : 'Voltar para as frases');
  document.querySelector('#logo-cabecalho').hidden = subvista;
  document.querySelector('#acoes-cabecalho').hidden = subvista;
  atualizarDoca();
  document.title = subvista ? `${config.titulo} · Ecoa` : 'Ecoa';

  const conteudo = document.querySelector('#conteudo');
  conteudo.scrollTop = 0;
  if (rota === 'ajustes') renderizarAjustes();
  if (rota === 'perfis') renderizarPerfis();
  if (rota === 'escrever') renderizarSugestoes();
  entrarVista(document.querySelector(config.secao));

  // Foco: título da subvista, ou o conteúdo ao voltar para o início
  if (anterior !== null) {
    if (rota === 'escrever') focarCampo();
    else if (subvista) {
      titulo.tabIndex = -1;
      titulo.focus({ preventScroll: true });
    } else conteudo.focus({ preventScroll: true });
  }
}

/** Link de pacote (#pacote=...): mostra a prévia e depois volta para a tela de partida. */
function tratarPacoteDoLink(codigo) {
  history.replaceState(null, '', rotaInicial());
  aplicarRota();
  abrirPacoteDoLink({ codigo });
}

window.addEventListener('hashchange', () => {
  const codigo = codigoDoLink(location.hash);
  if (codigo) {
    if (estado.obter().onboardingFeito) tratarPacoteDoLink(codigo);
    return;
  }
  aplicarRota();
});

/* Doca: respostas do perfil, faixa e coluna de ações da mão dominante */

/** Mostra ou esconde a doca conforme a vista e atualiza a altura que o conteúdo reserva para ela. */
function atualizarDoca() {
  const doca = document.querySelector('#doca');
  const config = VISTAS[vistaAtual] ?? VISTAS.inicio;
  const comFaixa = Boolean(faixaOcupadaPor());
  // Fora das telas com respostas, a doca aparece só para mostrar a faixa
  doca.classList.toggle('doca--so-faixa', !config.doca);
  doca.hidden = !config.doca && !comFaixa;
  medirDoca();
}

document.addEventListener('ecoa:faixa', atualizarDoca);

/** Respostas rápidas da doca (grade 2x2 do perfil ativo). Tocar fala na hora, sem confirmação. */
function renderizarRespostas() {
  const caixa = document.querySelector('#respostas');
  caixa.replaceChildren(
    ...estado.respostasDaDoca().map((r) =>
      el(
        'button',
        { class: 'resposta falavel afundavel', type: 'button', dataset: { texto: r.texto } },
        icone(r.icone),
        el('span', { class: 'resposta-rotulo' }, r.rotulo),
      ),
    ),
  );
}

document.querySelector('#respostas').addEventListener('click', (e) => {
  const botao = e.target.closest('.resposta');
  if (botao) falar(botao.dataset.texto, botao, { ponto: { x: e.clientX, y: e.clientY } });
});

/** Destro e canhoto: Escrever e Palco descem para a doca, do lado do polegar. */
function renderizarAcoesDaDoca() {
  const caixa = document.querySelector('#doca-acoes');
  const { mao } = estado.obter().ajustes;
  const ativa = mao !== 'centro';
  caixa.hidden = !ativa;
  document.querySelector('#link-escrever').hidden = ativa;
  if (!ativa) {
    caixa.replaceChildren();
    return;
  }
  const textoPalco = textoFalado || textoInicial().texto;
  caixa.replaceChildren(
    el('a', { class: 'doca-acao', href: '#escrever' }, icone('pencil-simple'), el('span', {}, 'Escrever')),
    el(
      'button',
      {
        class: 'doca-acao',
        type: 'button',
        'aria-label': `Mostrar no Palco: ${textoPalco}`,
        onclick: () => mostrarNoPalco(textoFalado ? textoFalado : textoInicial()),
      },
      icone('arrows-out'),
      el('span', {}, 'Palco'),
    ),
  );
}

/* Layout: altura visível (teclado virtual), doca e cabeçalho */

// Maior altura vista na orientação atual. Com interactive-widget=resizes-content a
// janela inteira encolhe com o teclado, então comparar com innerHeight não serve.
let alturaCheia = 0;
let orientacao = '';

/**
 * Guarda a altura visível em --altura-visivel e marca .teclado-aberto quando um campo
 * focado perde mais de 22% da altura. O CSS usa isso para esconder a doca e não cobrir o campo.
 */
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

/** Altura real da doca em --altura-doca, para o conteúdo rolar até o fim sem ficar escondido. */
function medirDoca() {
  const doca = document.querySelector('#doca');
  const altura = doca.hidden || getComputedStyle(doca).display === 'none' ? 0 : doca.offsetHeight;
  raiz.style.setProperty('--altura-doca', `${altura}px`);
}

window.visualViewport?.addEventListener('resize', medirAltura);
window.addEventListener('resize', medirAltura);
document.addEventListener('focusin', medirAltura);
document.addEventListener('focusout', () => setTimeout(medirAltura, 50));

/* Início */

/** Logo, ícones do cabeçalho, botões de emergência e a sombra que aparece ao rolar. */
function montarCabecalho() {
  // "Pular para o conteúdo" só move o foco: mudar o hash para #conteudo trocaria de tela
  document.querySelector('.pular-para-conteudo').addEventListener('click', (e) => {
    e.preventDefault();
    document.querySelector('#conteudo').focus();
  });
  montarLogo(document.querySelector('#logo-cabecalho'), 'assets/brand/svg/ecoa-logo-horizontal.svg');
  // Em telas estreitas o rótulo some (fica o ícone) para caber a sirene; o aria-label continua
  document.querySelector('#link-escrever').replaceChildren(icone('pencil-simple'), el('span', { class: 'rotulo-escrever' }, 'Escrever'));
  for (const botao of document.querySelectorAll('[data-emergencia]')) {
    botao.replaceChildren(icone('siren'), el('span', { class: 'botao-emergencia-enche', 'aria-hidden': 'true' }));
    ligarBotaoEmergencia(botao);
  }
  document.querySelector('#link-ajustes').replaceChildren(icone('gear-six'));
  document.querySelector('#botao-voltar').replaceChildren(icone('arrow-left'));
  const cabecalho = document.querySelector('#cabecalho');
  document.querySelector('#conteudo').addEventListener(
    'scroll',
    (e) => cabecalho.classList.toggle('rolado', e.target.scrollTop > 4),
    { passive: true },
  );
}

/** Abre os Ajustes já rolado e com foco no campo pedido (ex.: a variável que faltou). */
function irParaAjustes(seletor) {
  location.hash = '#ajustes';
  requestAnimationFrame(() => {
    const alvo = document.querySelector(seletor);
    alvo?.scrollIntoView({ block: 'center' });
    alvo?.focus({ preventScroll: true });
  });
}

// Pacote aberto por link antes do primeiro uso: a prévia aparece quando o onboarding terminar
let pacoteDepoisDoOnboarding = null;

/** Tela de partida conforme o jeito de se comunicar escolhido. */
function rotaInicial() {
  return estado.obter().ajustes.modoComunicacao === 'digitar' ? '#escrever' : '#inicio';
}

/**
 * Liga tudo na ordem certa: aparência, telas (com os ganchos), redesenho por motivo,
 * rota inicial, vozes, onboarding ou pacote do link, limpeza de fotos e service worker.
 */
function iniciar() {
  aplicarAparencia();
  aplicarVoz();
  montarCabecalho();
  renderizarRespostas();

  // Esc com o foco perdido no body (o Tab deu a volta no documento): cada camada ouve o
  // teclado dentro de si, então o Esc é repassado para a camada aberta, a de cima primeiro
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || document.activeElement !== document.body) return;
    const camada = ['#emergencia', '#palco', '#atendente', '#conversa']
      .map((s) => document.querySelector(s))
      .find((c) => c && !c.hidden);
    camada?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  });

  const ganchos = {
    falar,
    falarFrase,
    mostrarNoPalco,
    mostrarAoAtendente,
    mostrarFrase,
    resolverFrase,
    abrirAcoes,
    abrirEditor,
    abrirSeletorDePerfil,
    irParaAjustes,
    editarFicha,
    abrirCompartilhar,
    abrirArquivoDePacote,
    lerQrComCamera,
    abrirConversa: () => irParaConversa(),
    ligarEmergencia: (botao) => {
      if (!botao) return;
      botao.replaceChildren(icone('siren'), el('span', { class: 'botao-emergencia-enche', 'aria-hidden': 'true' }));
      ligarBotaoEmergencia(botao);
    },
    refazerOnboarding: () => mostrarOnboarding({ refazendo: true }),
  };
  iniciarDialogos(ganchos);
  iniciarFrases(ganchos);
  iniciarEscrever(ganchos);
  iniciarAjustes(ganchos);
  iniciarPerfis(ganchos);
  iniciarPalco({ aoFechar: fecharPalcoPedido, aoVirar: mostrarAoAtendente, aoConversar: irParaConversa });
  iniciarEmergencia();
  iniciarPacotes();
  iniciarConversa({ ...ganchos, aoFechar: fecharPalcoPedido });
  iniciarAtendente({ aoFechar: fecharPalcoPedido, irParaPalco: doAtendenteParaPalco });
  iniciarOnboarding({
    falar,
    aoTerminar: () => {
      const destino = rotaInicial();
      if (location.hash !== destino) location.hash = destino;
      else document.querySelector('#conteudo').focus({ preventScroll: true });
      avisarSemVoz();
      if (pacoteDepoisDoOnboarding) {
        abrirPacoteDoLink({ codigo: pacoteDepoisDoOnboarding });
        pacoteDepoisDoOnboarding = null;
      }
    },
  });

  estado.aoMudar(({ motivo, salvou }) => {
    if (!salvou) avisar('Não foi possível salvar. O armazenamento do navegador pode estar cheio ou bloqueado.');
    const tudo = motivo === 'tudo';
    if (motivo === 'ajustes' || motivo === 'perfis' || tudo) {
      aplicarAparencia();
      aplicarVoz();
      renderizarRespostas();
    }
    // 'uso' não redesenha: o cartão que está falando não pode sumir no meio do eco
    if (['frases', 'abertura', 'perfis', 'variaveis', 'estilo', 'ajustes'].includes(motivo) || tudo) renderizarFrases();
    if (motivo === 'historico' || motivo === 'frases' || motivo === 'perfis' || tudo) {
      renderizarHistorico();
      renderizarSugestoes();
    }
    if (tudo) renderizarAjustes();
    if ((motivo === 'perfis' || tudo) && vistaAtual === 'perfis') renderizarPerfis();
    medirDoca();
  });

  // Abriu por um link de pacote: guarda o código e mostra a prévia (depois do onboarding, se for o primeiro uso)
  let pacotePendente = codigoDoLink(location.hash);
  // Se o app abrir direto em #palco, não há frase: volta à tela de partida
  if (pacotePendente || ['palco', 'atendente', 'conversa'].includes(rotaAtual()) || !location.hash) history.replaceState(null, '', rotaInicial());
  aplicarRota();
  medirAltura();
  setInterval(atualizarSaudacao, 60 * 1000);

  voz.carregarVozes().then(() => {
    if (!vistaAtual || onboardingAberto()) return;
    avisarSemVoz();
  });

  if (!estado.obter().onboardingFeito) {
    pacoteDepoisDoOnboarding = pacotePendente;
    mostrarOnboarding();
  } else if (pacotePendente) {
    abrirPacoteDoLink({ codigo: pacotePendente });
  }
  pacotePendente = null;

  // Fotos que nenhuma frase usa mais saem do IndexedDB (depois da janela de desfazer)
  setTimeout(() => {
    limparOrfas(estado.obter().frases.map((f) => f.foto).filter(Boolean)).catch(() => {});
  }, 15000);

  // O service worker baixa o app inteiro para o modo offline. Ele espera a página terminar de
  // carregar, para não disputar a rede com o primeiro acesso (em 3G isso faz diferença).
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const registrar = () => navigator.serviceWorker.register('sw.js').catch((erro) => console.warn('Service worker não registrado.', erro));
    if (document.readyState === 'complete') registrar();
    else window.addEventListener('load', registrar, { once: true });
  }
}

iniciar();
