// Voz pela Web Speech API.
// Cuida de: vozes que chegam depois (voiceschanged), navegadores sem nenhuma voz
// (alguns iOS, Brave com proteção contra rastreamento), fala só depois de um toque,
// o corte de falas longas no Chrome e onend que nunca dispara.
// Escolha da voz: a do perfil (ou a geral dos Ajustes); sem escolha, a melhor pt-BR do aparelho.
// Quem usa: app.js (fala geral), palco.js, telas/atendente.js, telas/emergencia.js,
// telas/onboarding.js, telas/perfis.js e telas/ajustes.js (lista de vozes e dicas).
// destaque.js só consulta vozEmUso() para lembrar se aquela voz manda o evento boundary.

const sintese = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window ? window.speechSynthesis : null;
const eventos = new EventTarget();

let vozes = [];
let carregou = false;
let preferencias = { vozURI: null, velocidade: 1, tom: 1 };
let falaAtual = null;

/** Aceita "pt", "pt-BR", "pt_PT" e variações de caixa. */
function ehPortugues(voz) {
  return voz.lang?.toLowerCase().replace('_', '-').startsWith('pt');
}

function ehPortuguesBrasil(voz) {
  return voz.lang?.toLowerCase().replace('_', '-') === 'pt-br';
}

/** Lê a lista atual de vozes. Lista vazia é ignorada: no Chrome ela chega vazia no início. */
function lerVozes() {
  if (!sintese) return;
  const lista = sintese.getVoices();
  if (lista.length) {
    vozes = lista;
    carregou = true;
    eventos.dispatchEvent(new Event('vozes'));
  }
}

/** Carrega as vozes. Resolve mesmo se o navegador nunca entregar nenhuma. */
export function carregarVozes() {
  if (!sintese) {
    carregou = true;
    return Promise.resolve([]);
  }
  lerVozes();
  if (vozes.length) return Promise.resolve(vozes);
  return new Promise((resolver) => {
    let tentativas = 0;
    const terminar = () => {
      clearInterval(sondagem);
      sintese.removeEventListener?.('voiceschanged', aoMudar);
      carregou = true;
      eventos.dispatchEvent(new Event('vozes'));
      resolver(vozes);
    };
    const aoMudar = () => {
      lerVozes();
      if (vozes.length) terminar();
    };
    sintese.addEventListener?.('voiceschanged', aoMudar);
    // Safari às vezes não dispara voiceschanged: sonda por até 3 segundos
    const sondagem = setInterval(() => {
      lerVozes();
      if (vozes.length || ++tentativas > 12) terminar();
    }, 250);
  });
}

if (sintese) {
  // Vozes podem mudar depois (instalação de voz no Android, por exemplo)
  sintese.addEventListener?.('voiceschanged', lerVozes);
}

/** Avisa quando a lista de vozes muda (os Ajustes redesenham o seletor de voz). */
export function aoMudarVozes(funcao) {
  eventos.addEventListener('vozes', funcao);
}

/** Resumo para os avisos: tem síntese, já carregou, tem voz em português, tem pt-BR. */
export function estadoVoz() {
  return {
    suportada: Boolean(sintese),
    carregou,
    total: vozes.length,
    temPortugues: vozes.some(ehPortugues),
    temPortuguesBrasil: vozes.some(ehPortuguesBrasil),
  };
}

/** Vozes em português primeiro (pt-BR antes de pt-PT), depois as demais. */
export function listarVozes() {
  const pontuar = (v) => (ehPortuguesBrasil(v) ? 0 : ehPortugues(v) ? 1 : 2);
  return [...vozes].sort((a, b) => pontuar(a) - pontuar(b) || a.name.localeCompare(b.name));
}

/** Voz, velocidade e tom em uso. Chamado pelo app.js sempre que o perfil ou os Ajustes mudam. */
export function definirPreferencias({ vozURI, velocidade, tom }) {
  preferencias = { vozURI, velocidade: Number(velocidade) || 1, tom: Number(tom) || 1 };
}

/** A voz escolhida pela pessoa, se ainda existir; senão a pt-BR padrão, a local, ou qualquer português. */
function escolherVoz() {
  if (preferencias.vozURI) {
    const escolhida = vozes.find((v) => v.voiceURI === preferencias.vozURI);
    if (escolhida) return escolhida;
  }
  const brasil = vozes.filter(ehPortuguesBrasil);
  return (
    brasil.find((v) => v.default) ||
    brasil.find((v) => v.localService) ||
    brasil[0] ||
    vozes.find(ehPortugues) ||
    null
  );
}

/** Diz se há uma fala em andamento. */
export function falando() {
  return Boolean(falaAtual);
}

/** Interrompe a fala atual e avisa quem esperava por ela (aoTerminar). */
export function parar() {
  if (!sintese) return;
  const atual = falaAtual;
  falaAtual = null;
  sintese.cancel();
  atual?.terminar();
}

/** voiceURI da voz que será usada agora (ou null para a voz padrão do sistema). */
export function vozEmUso() {
  return escolherVoz()?.voiceURI ?? null;
}

/**
 * Fala o texto. Deve ser chamada direto do evento de toque (exigência do iOS).
 * aoTerminar é chamada uma única vez: no fim, no erro, ao ser interrompida ou pelo tempo limite.
 * Sem voz disponível, chama aoTerminar logo e devolve false.
 *
 * Opções além de aoIniciar e aoTerminar:
 *   velocidade, volume  sobrepõem a preferência (a emergência fala mais devagar e no volume máximo)
 *   aoPalavra(i)        evento boundary de palavra, com a posição no texto (destaque da palavra)
 *   aoFim(info)         { comecou, recebeuPalavra, natural }: para o destaque aprender se a voz manda boundary
 */
export function falar(texto, { aoIniciar, aoTerminar, velocidade, volume, aoPalavra, aoFim } = {}) {
  const limpo = texto.trim();
  if (!sintese || !limpo) {
    aoTerminar?.();
    return false;
  }

  // Interrompe a fala anterior e avisa quem estava esperando por ela
  if (falaAtual) {
    const anterior = falaAtual;
    falaAtual = null;
    anterior.terminar();
  }

  const fala = new SpeechSynthesisUtterance(limpo);
  const voz = escolherVoz();
  if (voz) fala.voice = voz;
  fala.lang = voz?.lang || 'pt-BR';
  const ritmo = velocidade ?? preferencias.velocidade;
  fala.rate = ritmo;
  fala.pitch = preferencias.tom;
  fala.volume = volume ?? 1;

  let acabou = false;
  let manterViva = 0;
  let limite = 0;
  let comecou = false;
  let recebeuPalavra = false;
  const controle = {
    /** natural: a fala chegou ao fim sozinha (onend), sem ser interrompida nem dar erro */
    terminar(natural = false) {
      if (acabou) return;
      acabou = true;
      clearInterval(manterViva);
      clearTimeout(limite);
      if (falaAtual === controle) falaAtual = null;
      aoFim?.({ comecou, recebeuPalavra, natural });
      aoTerminar?.();
    },
  };
  falaAtual = controle;

  fala.onstart = () => {
    comecou = true;
    aoIniciar?.();
  };
  fala.onend = () => controle.terminar(true);
  fala.onerror = () => controle.terminar();
  fala.onboundary = (e) => {
    // Alguns navegadores mandam também "sentence"; só palavra interessa
    if (e.name && e.name !== 'word') return;
    recebeuPalavra = true;
    aoPalavra?.(e.charIndex);
  };

  // Tempo limite: estimativa generosa da duração, para o estado nunca ficar preso
  const estimativa = (limpo.length * 95) / ritmo + 4000;
  limite = setTimeout(() => controle.terminar(), estimativa);

  // Chrome corta falas com vozes remotas depois de uns 15 segundos; pausar e retomar evita
  if (voz && !voz.localService) {
    manterViva = setInterval(() => {
      if (!sintese.speaking) return;
      sintese.pause();
      sintese.resume();
    }, 10000);
  }

  const estavaOcupada = sintese.speaking || sintese.pending;
  sintese.cancel();
  if (sintese.paused) sintese.resume();
  if (estavaOcupada) {
    // Safari engole o speak() logo depois de um cancel(); um respiro curto resolve
    setTimeout(() => falaAtual === controle && sintese.speak(fala), 60);
  } else {
    sintese.speak(fala);
  }
  return true;
}

/** Texto de ajuda quando não há voz em português, conforme o sistema. */
export function dicaSemVoz() {
  const ua = navigator.userAgent;
  const ehIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const ehAndroid = /Android/.test(ua);
  const ehBrave = Boolean(navigator.brave);
  if (!sintese) {
    return 'Este navegador não tem síntese de voz. Abra o Ecoa no Chrome, no Edge ou no Safari. Enquanto isso, use o Palco para mostrar a frase.';
  }
  if (ehBrave) {
    return 'O Brave esconde as vozes para proteger contra rastreamento. Toque no leão na barra de endereço e desative os escudos para este site, ou use o Palco para mostrar a frase.';
  }
  if (ehIOS) {
    return 'No iPhone, abra Ajustes, Acessibilidade, Conteúdo Falado, Vozes e baixe uma voz em Português (Brasil). Depois volte ao Ecoa.';
  }
  if (ehAndroid) {
    return 'No Android, instale ou atualize os Serviços de fala do Google e baixe a voz em Português (Brasil) nas configurações de conversão de texto em voz.';
  }
  return 'Instale uma voz em Português (Brasil) nas configurações de fala do sistema e recarregue o Ecoa. Enquanto isso, use o Palco para mostrar a frase.';
}
