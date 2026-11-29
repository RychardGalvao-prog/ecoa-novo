// Conversa de duas vias, para o balcão: o atendente também participa.
//
// Tela dividida, pensada para o celular deitado no balcão entre os dois:
//   - metade de cima, virada 180°: é do ATENDENTE. Mostra a última frase do usuário em destaque,
//     respostas prontas grandes (editáveis nos Ajustes), "Digitar" e, se ativado, o microfone;
//   - metade de baixo: é do USUÁRIO. Mostra a última resposta do atendente em texto grande,
//     o histórico da conversa (para reler), as respostas da doca, as fixadas e um campo para escrever.
//
// O que o usuário toca é falado (com eco) e aparece para o atendente. O que o atendente toca
// NÃO é falado: só aparece para o usuário ler.
//
// "Digitar" do atendente abre um painel na posição normal (o teclado do celular não vira):
// o atendente pega o celular, escreve e devolve.
//
// Microfone (reconhecimento de voz): desligado por padrão nos Ajustes, só aparece se o navegador
// tiver SpeechRecognition e diz com clareza que precisa de internet. Todo o resto funciona offline.
//
// A conversa só existe na memória: ao encerrar, a pessoa escolhe se guarda as frases dela
// no histórico do Escrever. Quem usa: app.js (rota #conversa, aberta pelo botão Conversar e
// pelo Palco) e telas/ajustes.js (reconhecimentoDisponivel, para mostrar ou não a opção do microfone).

import * as estado from '../estado.js';
import { el, icone, confirmar, avisar } from '../interface.js';

let caixa;
let ganchos;
let mensagens = []; // { de: 'usuario' | 'atendente', texto }
let reconhecedor = null;
let ouvindo = false;
let focoAnterior = null;

const Reconhecimento = window.SpeechRecognition || window.webkitSpeechRecognition;

/** O Chrome e o Safari têm SpeechRecognition (com prefixo webkit); o Firefox não. */
export function reconhecimentoDisponivel() {
  return Boolean(Reconhecimento);
}

/**
 * Guarda os ganchos e liga o Esc (que não fecha a conversa se o painel Digitar estiver aberto).
 *
 * @param {object} g
 * @param {(texto: string, origem: Element|null, extra?: object) => void} g.falar
 * @param {(texto: string, origem: Element|null, extra?: object) => void} g.falarFrase
 * @param {() => void} g.aoFechar
 */
export function iniciarConversa(g) {
  ganchos = g;
  caixa = document.querySelector('#conversa');
  caixa.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !caixa.querySelector('.cv-digitar:not([hidden])')) {
      e.preventDefault();
      encerrar();
    }
  });
  window.addEventListener('online', () => conversaAberta() && desenharMicrofone());
  window.addEventListener('offline', () => conversaAberta() && desenharMicrofone());
}

/** Usado pelo app.js nas rotas, para fechar esta camada quando outra abre. */
export function conversaAberta() {
  return Boolean(caixa && !caixa.hidden);
}

/* Mensagens */

/** Guarda a mensagem e atualiza as duas metades da tela. */
function adicionar(de, texto) {
  const limpo = texto.trim();
  if (!limpo) return;
  mensagens.push({ de, texto: limpo });
  atualizarMensagens();
}

/** O que o usuário toca é falado com eco, sem a barra de fala (a conversa já mostra o texto). */
function usuarioFala(texto, origem) {
  adicionar('usuario', texto);
  ganchos.falar(texto, origem, { mostrarBarra: false });
}

/** Última frase de cada lado em destaque, histórico completo e anúncio da resposta ao leitor de tela. */
function atualizarMensagens() {
  const ultimaDoUsuario = [...mensagens].reverse().find((m) => m.de === 'usuario');
  const ultimaDoAtendente = [...mensagens].reverse().find((m) => m.de === 'atendente');
  caixa.querySelector('.cv-disse').textContent = ultimaDoUsuario?.texto ?? 'As frases da pessoa aparecem aqui.';
  caixa.querySelector('.cv-disse').classList.toggle('cv-vazio', !ultimaDoUsuario);
  const resposta = caixa.querySelector('.cv-resposta');
  resposta.textContent = ultimaDoAtendente?.texto ?? 'A resposta do atendente aparece aqui.';
  resposta.classList.toggle('cv-vazio', !ultimaDoAtendente);

  const lista = caixa.querySelector('.cv-historico');
  lista.replaceChildren(
    ...mensagens.map((m) =>
      el(
        'li',
        { class: `cv-msg cv-msg--${m.de}` },
        el('span', { class: 'visualmente-oculto' }, m.de === 'usuario' ? 'Você: ' : 'Atendente: '),
        m.texto,
      ),
    ),
  );
  lista.scrollTop = lista.scrollHeight;
  // Leitor de tela: anuncia o que o atendente respondeu
  if (ultimaDoAtendente && mensagens.at(-1)?.de === 'atendente') {
    const regiao = document.querySelector('#anuncio-aviso');
    regiao.textContent = '';
    requestAnimationFrame(() => (regiao.textContent = `Atendente: ${ultimaDoAtendente.texto}`));
  }
}

/* Microfone */

/** Desliga o reconhecimento de voz e redesenha o botão do microfone. */
function pararDeOuvir() {
  ouvindo = false;
  try {
    reconhecedor?.stop();
  } catch {}
  reconhecedor = null;
  desenharMicrofone();
}

/** Liga ou desliga o microfone. Sem internet nem tenta: o reconhecimento roda num servidor. */
function ouvir() {
  if (ouvindo) {
    pararDeOuvir();
    return;
  }
  if (!navigator.onLine) {
    avisar('Sem internet: o microfone precisa de conexão. Use as respostas prontas ou Digitar.', { duracao: 5000 });
    return;
  }
  reconhecedor = new Reconhecimento();
  reconhecedor.lang = 'pt-BR';
  reconhecedor.interimResults = true;
  reconhecedor.continuous = false;
  const previa = caixa.querySelector('.cv-ouvindo');
  reconhecedor.onresult = (e) => {
    const resultado = e.results[e.results.length - 1];
    previa.textContent = resultado[0].transcript;
    if (resultado.isFinal) adicionar('atendente', resultado[0].transcript);
  };
  reconhecedor.onerror = (e) => {
    const explicacao =
      e.error === 'network'
        ? 'O microfone precisa de internet e a conexão falhou.'
        : e.error === 'not-allowed' || e.error === 'service-not-allowed'
          ? 'O navegador não deixou usar o microfone. Libere o microfone para este site.'
          : 'Não deu para ouvir. Tente de novo ou use Digitar.';
    avisar(explicacao, { duracao: 5000 });
  };
  reconhecedor.onend = () => {
    ouvindo = false;
    previa.textContent = '';
    desenharMicrofone();
  };
  try {
    reconhecedor.start();
    ouvindo = true;
  } catch {
    ouvindo = false;
  }
  desenharMicrofone();
}

/** Botão do microfone, só se a pessoa ligou nos Ajustes. Fica desabilitado sem internet. */
function desenharMicrofone() {
  const lugar = caixa.querySelector('.cv-microfone');
  if (!lugar) return;
  const ativo = estado.obter().ajustes.reconhecimentoVoz && reconhecimentoDisponivel();
  lugar.hidden = !ativo;
  if (!ativo) return;
  const online = navigator.onLine;
  lugar.replaceChildren(
    el(
      'button',
      {
        class: `cv-botao-atendente${ouvindo ? ' cv-ouvindo-ativo' : ''}`,
        type: 'button',
        'aria-pressed': String(ouvindo),
        disabled: !online,
        onclick: ouvir,
      },
      icone(ouvindo ? 'stop-circle' : 'microphone'),
      el('span', {}, ouvindo ? 'Parar de ouvir' : online ? 'Falar (precisa de internet)' : 'Microfone sem internet'),
    ),
  );
}

/* Painel de digitar do atendente: na posição normal, para o teclado não ficar de ponta-cabeça */

/** Abre o painel de digitar do atendente, com o campo já focado. */
function abrirDigitar() {
  const painel = caixa.querySelector('.cv-digitar');
  const campo = painel.querySelector('textarea');
  campo.value = '';
  painel.hidden = false;
  campo.focus();
}

/** Manda a resposta digitada para a pessoa ler e fecha o painel. */
function enviarDigitado() {
  const painel = caixa.querySelector('.cv-digitar');
  const campo = painel.querySelector('textarea');
  if (!campo.value.trim()) {
    campo.focus();
    return;
  }
  adicionar('atendente', campo.value);
  painel.hidden = true;
  caixa.querySelector('.cv-resposta').focus?.();
}

/* Montagem */

/** Monta as duas metades e o painel de digitar a cada abertura, com as respostas e fixadas atuais. */
function desenhar() {
  const { respostasAtendente } = estado.obter();
  const respostasDoca = estado.respostasDaDoca();
  const fixadas = estado.perfilAtivo().fixadas.map((id) => estado.frasePorId(id)).filter(Boolean);

  const campoUsuario = el('input', { class: 'campo', id: 'cv-escrever', type: 'text', maxlength: '300', autocomplete: 'off', enterkeyhint: 'send', placeholder: 'Escreva e toque em Falar' });
  const falarEscrito = (origem) => {
    if (!campoUsuario.value.trim()) {
      campoUsuario.focus();
      return;
    }
    usuarioFala(campoUsuario.value, origem);
    campoUsuario.value = '';
  };
  campoUsuario.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      falarEscrito(null);
    }
  });

  const campoAtendente = el('textarea', { class: 'campo', id: 'cv-atendente-texto', rows: '3', maxlength: '300', 'aria-label': 'Resposta do atendente' });

  caixa.replaceChildren(
    // Parte do usuário primeiro no DOM: o leitor de tela começa por ela
    el(
      'section',
      { class: 'cv-usuario', 'aria-label': 'Sua parte da conversa' },
      el(
        'div',
        { class: 'cv-topo' },
        el('h2', { id: 'cv-titulo' }, 'Conversa'),
        el('button', { class: 'botao-icone botao-emergencia', type: 'button', 'data-emergencia-conversa': '1', 'aria-label': 'Emergência. Toque para confirmar ou segure por 1 segundo' }),
        el('button', { class: 'botao botao--secundario cv-encerrar', type: 'button', onclick: encerrar }, icone('x'), 'Encerrar'),
      ),
      el('p', { class: 'cv-rotulo' }, 'Atendente respondeu:'),
      el('p', { class: 'cv-resposta', tabindex: '-1', 'aria-live': 'off' }),
      // tabindex: a lista rola sozinha, e quem usa teclado precisa conseguir focá-la para rolar
      el('ul', { class: 'cv-historico', 'aria-label': 'Histórico da conversa', tabindex: '0' }),
      el(
        'div',
        { class: 'cv-respostas', role: 'group', 'aria-label': 'Suas respostas' },
        respostasDoca.map((r) =>
          el('button', { class: 'resposta falavel afundavel', type: 'button', onclick: (e) => usuarioFala(r.texto, e.currentTarget) }, r.rotulo),
        ),
      ),
      el(
        'div',
        { class: 'cv-escrever' },
        el('label', { class: 'visualmente-oculto', for: 'cv-escrever' }, 'Escrever para falar'),
        campoUsuario,
        el('button', { class: 'botao botao--principal falavel', type: 'button', onclick: (e) => falarEscrito(e.currentTarget) }, icone('speaker-high'), 'Falar'),
      ),
      // As fixadas vêm por último: em tela baixa, quem sai da vista é o trilho (alcançável rolando), nunca o campo
      fixadas.length
        ? el(
            'div',
            {
              class: 'cv-fixadas',
              role: 'group',
              'aria-label': 'Frases fixadas',
              // O chip focado pelo Tab entra inteiro na vista do trilho
              onfocusin: (e) => e.target.scrollIntoView({ inline: 'nearest', block: 'nearest' }),
            },
            fixadas.map((f) =>
              el(
                'button',
                {
                  class: 'chip falavel',
                  type: 'button',
                  // Fixada com lacuna ou variável vazia passa pelo resolvedor antes de falar
                  onclick: (e) => {
                    const origem = e.currentTarget;
                    ganchos.resolverFrase(f.texto, (final) => usuarioFala(final, origem));
                  },
                },
                estado.textoVisivel(f.texto),
              ),
            ),
          )
        : null,
    ),
    // Parte do atendente, virada 180°
    el(
      'section',
      { class: 'cv-atendente', 'aria-label': 'Parte do atendente, virada para o outro lado' },
      el('p', { class: 'cv-rotulo' }, 'A pessoa disse:'),
      el('p', { class: 'cv-disse' }),
      el('p', { class: 'cv-ouvindo', 'aria-live': 'polite' }),
      el(
        'div',
        { class: 'cv-respostas-atendente', role: 'group', 'aria-label': 'Respostas do atendente' },
        respostasAtendente.map((r) =>
          el('button', { class: 'cv-botao-atendente', type: 'button', onclick: () => adicionar('atendente', r.texto) }, r.texto),
        ),
      ),
      el(
        'div',
        { class: 'cv-acoes-atendente' },
        el('button', { class: 'cv-botao-atendente cv-botao-digitar', type: 'button', onclick: abrirDigitar }, icone('keyboard'), el('span', {}, 'Digitar (vire o celular para você)')),
        el('div', { class: 'cv-microfone', hidden: true }),
      ),
    ),
    // Painel de digitar do atendente, na posição normal
    el(
      'div',
      { class: 'cv-digitar', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'cv-digitar-titulo' },
      el('h2', { id: 'cv-digitar-titulo' }, 'Atendente: escreva a resposta'),
      el('p', { class: 'dica' }, 'Depois de enviar, devolva o celular. A resposta aparece para a pessoa ler.'),
      campoAtendente,
      el(
        'div',
        { class: 'folha-rodape' },
        el('button', { class: 'botao botao--secundario', type: 'button', onclick: () => (caixa.querySelector('.cv-digitar').hidden = true) }, 'Cancelar'),
        el('button', { class: 'botao botao--principal', type: 'button', onclick: enviarDigitado }, 'Enviar'),
      ),
    ),
  );
  desenharMicrofone();
  atualizarMensagens();
  ganchos.ligarEmergencia?.(caixa.querySelector('[data-emergencia-conversa]'));
}

/** Abre a conversa. frase (opcional): já começa com ela falada, por exemplo vinda do Palco. */
export function abrirConversa(frase) {
  if (conversaAberta()) return;
  mensagens = [];
  focoAnterior = document.activeElement;
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  desenhar();
  caixa.hidden = false;
  document.querySelector('#app').inert = true;
  document.documentElement.classList.add('palco-aberto');
  if (frase) adicionar('usuario', frase);
  caixa.querySelector('.cv-respostas .resposta')?.focus({ preventScroll: true });
}

/** Fecha sem perguntar nada: para o microfone, limpa a tela e devolve o foco. */
function fecharSemPerguntar() {
  pararDeOuvir();
  caixa.hidden = true;
  caixa.replaceChildren();
  document.querySelector('#app').inert = false;
  document.documentElement.classList.remove('palco-aberto');
  if (focoAnterior?.isConnected) focoAnterior.focus({ preventScroll: true });
}

/** Fecha a conversa (rota). Quem chama é o app, depois de encerrar(). */
export function fecharConversa() {
  if (conversaAberta()) fecharSemPerguntar();
}

/** Encerrar: oferece guardar as frases da pessoa no histórico do Escrever. */
async function encerrar() {
  const daPessoa = mensagens.filter((m) => m.de === 'usuario').map((m) => m.texto);
  if (daPessoa.length) {
    const guardar = await confirmar({
      titulo: 'Guardar suas frases?',
      texto: `As ${daPessoa.length === 1 ? 'uma frase que você falou vai' : `${daPessoa.length} frases que você falou vão`} para o histórico do Escrever, para repetir depois. As do atendente não são guardadas.`,
      confirmar: 'Guardar',
    });
    // Em ordem: cada registro entra no topo, então a última frase falada fica em primeiro
    if (guardar) daPessoa.forEach((t) => estado.registrarHistorico(t));
  }
  ganchos.aoFechar();
}
