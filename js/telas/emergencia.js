// Atalho e tela de emergência.
//
// Atalho: botão de sirene no cabeçalho (todas as telas) e nas barras do Palco e do atendente.
//   - toque simples abre uma confirmação grande ("Abrir emergência?");
//   - segurar por 1 segundo abre direto (um círculo enche dentro do botão, só com transform);
//   assim não dispara por acidente e continua rápido para quem precisa.
//
// Tela: sempre em alto contraste (preto, branco e lima), qualquer que seja o tema.
//   - frases grandes (editáveis nos Ajustes), faladas em velocidade 0,9 e volume máximo;
//   - "Repetir até eu parar": fala de novo a cada 6 segundos, com um Parar grande;
//   - "Minha ficha": mostra a ficha virada 180° para quem está ajudando;
//   - ligações (192, 193, 190 e o contato de confiança) sempre com confirmação. Nunca liga sozinho.
//
// A emergência não tem rota: abre por cima de qualquer tela, inclusive do Palco e da conversa.
// A ficha vem de emergencia-dados.js (chave própria, fora dos dados principais).
// Quem usa: app.js (iniciar, ligar os botões de sirene e o gancho editarFicha) e,
// pelos ganchos, telas/ajustes.js (editar a ficha) e telas/conversa.js (sirene da conversa).

import * as estado from '../estado.js';
import * as voz from '../voz.js';
import { el, icone, abrirDialogo, confirmar, avisar } from '../interface.js';
import { NUMEROS_EMERGENCIA } from '../frases-padrao.js';
import { lerFicha, salvarFicha, fichaPreenchida, numeroParaLigar, fichaVazia } from '../emergencia-dados.js';

const TEMPO_SEGURAR = 1000;
const INTERVALO_REPETICAO = 6000;
const VELOCIDADE_URGENCIA = 0.9;

let caixa;
let repeticao = 0;
let fraseRepetida = '';
let focoAnterior = null;

/* Atalho: liga um botão (cabeçalho, Palco, atendente) ao toque/toque longo */

/**
 * Liga um botão de sirene: toque pede confirmação, segurar 1 segundo abre direto.
 * A classe .segurando faz o círculo encher no CSS enquanto o dedo está no botão.
 */
export function ligarBotaoEmergencia(botao) {
  let temporizador = 0;
  let abriuSegurando = false;
  const soltar = () => {
    clearTimeout(temporizador);
    botao.classList.remove('segurando');
  };
  botao.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    abriuSegurando = false;
    botao.classList.add('segurando');
    temporizador = setTimeout(() => {
      abriuSegurando = true;
      botao.classList.remove('segurando');
      navigator.vibrate?.(30);
      abrirEmergencia();
    }, TEMPO_SEGURAR);
  });
  botao.addEventListener('pointerup', soltar);
  botao.addEventListener('pointerleave', soltar);
  botao.addEventListener('pointercancel', soltar);
  botao.addEventListener('contextmenu', (e) => e.preventDefault());
  botao.addEventListener('click', async () => {
    // Depois de abrir segurando, o clique que vem junto do soltar é ignorado
    if (abriuSegurando) {
      abriuSegurando = false;
      return;
    }
    const sim = await confirmar({
      titulo: 'Abrir a emergência?',
      texto: 'Mostra frases de ajuda grandes e atalhos de ligação. Dica: segure o botão da sirene por 1 segundo para abrir direto.',
      confirmar: 'Abrir emergência',
      perigo: true,
    });
    if (sim) abrirEmergencia();
  });
}

/* Tela */

/** Liga o Esc para sair. A tela em si é desenhada a cada abertura. */
export function iniciarEmergencia() {
  caixa = document.querySelector('#emergencia');
  caixa.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      fecharEmergencia();
    }
  });
}

/** Diz se a tela de emergência está aberta. */
export function emergenciaAberta() {
  return Boolean(caixa && !caixa.hidden);
}

/** Para a repetição e a fala e esconde a faixa "Repetindo". */
function pararRepeticao() {
  clearTimeout(repeticao);
  repeticao = 0;
  fraseRepetida = '';
  voz.parar();
  caixa.querySelectorAll('.falando').forEach((b) => b.classList.remove('falando'));
  const faixa = caixa.querySelector('.em-repetindo');
  if (faixa) faixa.hidden = true;
}

/**
 * Fala a frase mais devagar e no volume máximo. Com "Repetir" ligado, fala de novo até a
 * pessoa tocar em Parar, sair da tela ou escolher outra frase.
 */
function falarUrgente(texto, botao) {
  clearTimeout(repeticao);
  caixa.querySelectorAll('.falando').forEach((b) => b.classList.remove('falando'));
  botao?.classList.add('falando');
  const inicio = Date.now();
  const repetir = estado.obter().ajustes.emergenciaRepetir;
  fraseRepetida = texto;
  const faixa = caixa.querySelector('.em-repetindo');
  if (repetir) {
    faixa.hidden = false;
    faixa.querySelector('.em-repetindo-texto').textContent = `Repetindo: ${texto}`;
  }
  voz.falar(texto, {
    velocidade: VELOCIDADE_URGENCIA,
    volume: 1,
    aoTerminar: () => {
      botao?.classList.remove('falando');
      if (!repetir || fraseRepetida !== texto || caixa.hidden) return;
      // "A cada 6 segundos": conta do começo da fala, com um respiro mínimo entre as repetições
      const espera = Math.max(1500, INTERVALO_REPETICAO - (Date.now() - inicio));
      repeticao = setTimeout(() => {
        if (fraseRepetida === texto && !caixa.hidden) falarUrgente(texto, botao?.isConnected ? botao : null);
      }, espera);
    },
  });
}

/** Ligação só depois de confirmar. O link tel: é criado na hora e clicado por código. */
async function ligar(numero, nome) {
  const sim = await confirmar({
    titulo: `Ligar para ${numero}, ${nome}?`,
    texto: 'O celular vai abrir a ligação. Nada é discado sem esta confirmação.',
    confirmar: 'Ligar',
    perigo: true,
  });
  if (!sim) return;
  const link = el('a', { href: `tel:${numeroParaLigar(numero)}`, hidden: true });
  document.body.append(link);
  link.click();
  link.remove();
}

/** Tela principal: frases, Repetir, ficha e ligações (192, 193, 190 e o contato de confiança, se houver). */
function desenhar() {
  const { frasesEmergencia, ajustes } = estado.obter();
  const ficha = lerFicha();
  const temFicha = fichaPreenchida(ficha);

  const repetir = el('input', { type: 'checkbox', checked: ajustes.emergenciaRepetir });
  repetir.addEventListener('change', () => {
    estado.mudarAjuste('emergenciaRepetir', repetir.checked);
    if (!repetir.checked) pararRepeticao();
  });

  const ligacoes = [...NUMEROS_EMERGENCIA];
  if (ficha.contatoTelefone) ligacoes.push({ numero: ficha.contatoTelefone, nome: ficha.contatoNome || 'meu contato' });

  caixa.replaceChildren(
    el(
      'div',
      { class: 'em-miolo' },
      el(
        'div',
        { class: 'em-topo' },
        icone('siren'),
        el('h2', { id: 'em-titulo' }, 'Emergência'),
        el('button', { class: 'botao em-sair', type: 'button', onclick: fecharEmergencia }, icone('x'), 'Sair'),
      ),
      el(
        'div',
        { class: 'em-repetindo', hidden: true, role: 'status' },
        el('span', { class: 'em-repetindo-texto' }),
        el('button', { class: 'botao em-parar', type: 'button', onclick: pararRepeticao }, icone('stop-circle'), 'Parar'),
      ),
      el(
        'ul',
        { class: 'em-frases', 'aria-label': 'Frases de emergência' },
        frasesEmergencia.map((f) =>
          el(
            'li',
            {},
            el(
              'button',
              { class: 'em-frase', type: 'button', onclick: (e) => falarUrgente(f.texto, e.currentTarget) },
              f.texto,
            ),
          ),
        ),
      ),
      el('label', { class: 'interruptor em-interruptor' }, 'Repetir a cada 6 segundos, até eu parar', repetir),
      el(
        'div',
        { class: 'em-grupo' },
        el(
          'button',
          { class: 'botao em-ficha', type: 'button', onclick: () => (temFicha ? mostrarFicha() : editarFicha()) },
          icone('identification-badge'),
          temFicha ? 'Mostrar minha ficha' : 'Preencher minha ficha',
        ),
      ),
      el('h3', { class: 'em-subtitulo' }, 'Ligar (sempre pede confirmação)'),
      el(
        'div',
        { class: 'em-ligacoes' },
        ligacoes.map((l) =>
          el(
            'button',
            { class: 'botao em-ligar', type: 'button', onclick: () => ligar(l.numero, l.nome) },
            icone('phone-call'),
            el('span', {}, el('strong', {}, l.numero), ` ${l.nome}`),
          ),
        ),
      ),
    ),
  );
}

/** Ficha virada 180° para quem está ajudando; a faixa do usuário fica embaixo, normal. */
function mostrarFicha() {
  const ficha = lerFicha();
  const linhas = [
    ficha.nome && el('p', { class: 'em-ficha-nome' }, ficha.nome),
    ficha.informacoes && el('p', { class: 'em-ficha-info' }, ficha.informacoes),
    (ficha.contatoNome || ficha.contatoTelefone) &&
      el('p', { class: 'em-ficha-contato' }, 'Contato de confiança', ficha.contatoNome ? el('strong', {}, ` ${ficha.contatoNome}`) : null),
    // Telefone numa linha própria, sem quebrar no meio
    ficha.contatoTelefone && el('p', { class: 'em-ficha-telefone' }, ficha.contatoTelefone),
  ].filter(Boolean);
  caixa.replaceChildren(
    el(
      'div',
      { class: 'em-ficha-tela' },
      el(
        'div',
        { class: 'em-ficha-barra' },
        el('button', { class: 'botao em-sair', type: 'button', onclick: desenhar }, icone('arrow-left'), 'Voltar'),
        el('button', { class: 'botao em-sair', type: 'button', onclick: editarFicha }, icone('pencil-simple'), 'Editar'),
      ),
      el('div', { class: 'em-ficha-virada', role: 'region', 'aria-label': 'Ficha, virada para quem está ajudando' }, el('p', { class: 'em-ficha-titulo' }, 'Ficha de emergência'), linhas),
    ),
  );
  caixa.querySelector('.em-sair').focus();
}

/** Editor da ficha (também aberto pelos Ajustes). Fica só no aparelho. */
export function editarFicha({ aoSalvar } = {}) {
  const dialogo = document.querySelector('#dialogo-extra');
  const ficha = lerFicha();
  const campo = (id, rotulo, valor, atributos = {}) => {
    const entrada = el(atributos.multilinha ? 'textarea' : 'input', {
      class: 'campo',
      id,
      ...(atributos.multilinha ? { rows: '4' } : { type: atributos.tipo ?? 'text' }),
      maxlength: atributos.maximo ?? '80',
      autocomplete: atributos.autocomplete ?? 'off',
      inputmode: atributos.inputmode,
    });
    entrada.value = valor;
    return { entrada, bloco: el('div', {}, el('label', { class: 'rotulo', for: id }, rotulo), entrada) };
  };
  const nome = campo('ficha-nome', 'Seu nome', ficha.nome, { autocomplete: 'name' });
  const contatoNome = campo('ficha-contato-nome', 'Contato de confiança', ficha.contatoNome);
  const contatoTelefone = campo('ficha-contato-telefone', 'Telefone do contato', ficha.contatoTelefone, { tipo: 'tel', inputmode: 'tel', maximo: '30' });
  const informacoes = campo('ficha-informacoes', 'O que quem ajudar precisa saber', ficha.informacoes, { multilinha: true, maximo: '600' });
  informacoes.entrada.placeholder = 'Ex.: Sou autista e não consigo falar em crise. Tenho alergia a dipirona.';

  dialogo.replaceChildren(
    el(
      'div',
      { class: 'editor' },
      el('h2', { class: 'folha-titulo', id: 'ficha-titulo', style: 'margin:0' }, 'Ficha de emergência'),
      el('p', { class: 'dica' }, 'Tudo opcional. A ficha fica só neste aparelho: não vai em pacotes de frases e só entra no backup se você escolher.'),
      nome.bloco,
      contatoNome.bloco,
      contatoTelefone.bloco,
      informacoes.bloco,
      el(
        'button',
        {
          class: 'botao botao--perigo botao--largo',
          type: 'button',
          onclick: async () => {
            dialogo.close();
            const sim = await confirmar({ titulo: 'Apagar a ficha?', texto: 'Os dados da ficha saem deste aparelho.', confirmar: 'Apagar', perigo: true });
            if (sim) {
              salvarFicha(fichaVazia());
              avisar('Ficha apagada.', { duracao: 2500 });
              aoSalvar?.();
              if (emergenciaAberta()) desenhar();
            }
          },
        },
        icone('trash'),
        'Apagar a ficha',
      ),
      el(
        'div',
        { class: 'folha-rodape editor-rodape' },
        el('button', { class: 'botao botao--secundario', type: 'button', onclick: () => dialogo.close() }, 'Cancelar'),
        el(
          'button',
          {
            class: 'botao botao--principal',
            type: 'button',
            onclick: () => {
              salvarFicha({
                nome: nome.entrada.value,
                contatoNome: contatoNome.entrada.value,
                contatoTelefone: contatoTelefone.entrada.value,
                informacoes: informacoes.entrada.value,
              });
              dialogo.close();
              avisar('Ficha salva neste aparelho.', { duracao: 2500 });
              aoSalvar?.();
              if (emergenciaAberta()) desenhar();
            },
          },
          'Salvar',
        ),
      ),
    ),
  );
  dialogo.setAttribute('aria-labelledby', 'ficha-titulo');
  abrirDialogo(dialogo);
  nome.entrada.focus();
}

/** Abre a emergência na frente de tudo: fecha folhas, para a fala e põe o foco na primeira frase. */
export function abrirEmergencia() {
  if (emergenciaAberta()) return;
  // Fecha folhas abertas: a emergência vem na frente de tudo
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  voz.parar();
  focoAnterior = document.activeElement;
  desenhar();
  caixa.hidden = false;
  document.querySelector('#app').inert = true;
  document.documentElement.classList.add('emergencia-aberta');
  caixa.querySelector('.em-frase')?.focus();
  document.querySelector('#anuncio-aviso').textContent = 'Tela de emergência aberta.';
}

/** Sai da emergência e devolve o foco ao ponto de origem. */
export function fecharEmergencia() {
  if (!emergenciaAberta()) return;
  pararRepeticao();
  caixa.hidden = true;
  // Só devolve o app se nenhuma outra camada (Palco, atendente, conversa) estiver aberta
  const outraCamada = document.querySelector('#palco:not([hidden]), #atendente:not([hidden]), #conversa:not([hidden]), #onboarding:not([hidden])');
  if (!outraCamada) document.querySelector('#app').inert = false;
  document.documentElement.classList.remove('emergencia-aberta');
  if (focoAnterior?.isConnected) focoAnterior.focus({ preventScroll: true });
}
