// Tela Escrever: frase livre, falar, mostrar no Palco, salvar como fixa e histórico.
// Enter fala (Shift+Enter quebra a linha). O que é falado pelo campo ou levado ao Palco entra no
// histórico (estado.registrarHistorico), que guarda as 20 últimas frases sem repetir.
// No modo de comunicação "digitar", esta é a tela de partida e mostra as fixadas como atalhos.
// Quem usa: app.js (rota #escrever e redesenho quando o histórico, as frases ou o perfil mudam).

import * as estado from '../estado.js';
import { el, icone, avisar } from '../interface.js';

let vista;
let campo;
let botaoLimpar;
let lista;
let ganchos;
let sugestoes;

/**
 * Monta a tela uma vez só (campo, botões, sugestões e histórico). Chamado pelo app.js.
 *
 * @param {object} g
 * @param {(texto: string, origem: Element) => void} g.falar
 * @param {(texto: string) => void} g.mostrarNoPalco
 * @param {(dados: object) => void} g.abrirEditor
 */
export function iniciarEscrever(g) {
  ganchos = g;
  vista = document.querySelector('#vista-escrever');

  campo = el('textarea', {
    class: 'campo escrever-campo',
    id: 'campo-livre',
    rows: '3',
    maxlength: '300',
    enterkeyhint: 'send',
    autocomplete: 'off',
    autocapitalize: 'sentences',
    spellcheck: 'true',
    placeholder: 'Escreva o que você quer dizer',
  });
  botaoLimpar = el(
    'button',
    { class: 'botao-icone escrever-limpar', type: 'button', 'aria-label': 'Apagar o texto', hidden: true },
    icone('x'),
  );
  const botaoFalar = el('button', { class: 'botao botao--principal falavel afundavel', type: 'button' }, icone('speaker-high'), 'Falar');
  const botaoPalco = el('button', { class: 'botao botao--secundario', type: 'button' }, icone('arrows-out'), 'Palco');
  const botaoSalvar = el(
    'button',
    { class: 'botao botao--secundario', type: 'button', 'aria-label': 'Salvar como frase fixa' },
    icone('bookmark-simple'),
    'Salvar',
  );
  lista = el('ul', { class: 'historico', 'aria-labelledby': 'titulo-historico' });

  const texto = () => campo.value.trim();
  const exigirTexto = () => {
    if (texto()) return true;
    avisar('Escreva uma frase primeiro.', { duracao: 2500 });
    campo.focus();
    return false;
  };

  const falarCampo = () => {
    if (!exigirTexto()) return;
    ganchos.falar(texto(), botaoFalar);
    estado.registrarHistorico(texto());
  };

  botaoFalar.addEventListener('click', falarCampo);
  botaoPalco.addEventListener('click', () => {
    if (!exigirTexto()) return;
    estado.registrarHistorico(texto());
    ganchos.mostrarNoPalco(texto());
  });
  botaoSalvar.addEventListener('click', () => {
    if (!exigirTexto()) return;
    ganchos.abrirEditor({ texto: texto(), fixar: true });
  });
  botaoLimpar.addEventListener('click', () => {
    campo.value = '';
    botaoLimpar.hidden = true;
    campo.focus();
  });
  campo.addEventListener('input', () => {
    botaoLimpar.hidden = !campo.value;
  });
  campo.addEventListener('keydown', (e) => {
    // Enter fala; Shift+Enter quebra a linha
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      falarCampo();
    }
  });

  lista.addEventListener('click', (e) => {
    const item = e.target.closest('.historico-item');
    if (!item) return;
    const frase = item.dataset.texto;
    if (e.target.closest('.historico-falar')) {
      // Já está no histórico; não reordena para o item não sumir enquanto fala
      ganchos.falar(frase, item);
    } else if (e.target.closest('[data-acao="salvar"]')) {
      ganchos.abrirEditor({ texto: frase, fixar: true });
    } else if (e.target.closest('[data-acao="usar"]')) {
      campo.value = frase;
      botaoLimpar.hidden = false;
      campo.focus();
      campo.setSelectionRange(frase.length, frase.length);
    }
  });

  sugestoes = el('section', { class: 'sugestoes', 'aria-labelledby': 'titulo-sugestoes', hidden: true });
  sugestoes.addEventListener('click', (e) => {
    const botao = e.target.closest('[data-sugestao]');
    if (!botao) return;
    const frase = estado.frasePorId(botao.dataset.sugestao);
    if (frase) ganchos.falarFrase(frase.texto, botao, { fraseId: frase.id });
  });

  vista.replaceChildren(
    el('label', { class: 'visualmente-oculto', for: 'campo-livre' }, 'Frase para falar'),
    el('div', { class: 'escrever-caixa' }, campo, botaoLimpar),
    el('div', { class: 'escrever-acoes' }, botaoFalar, botaoPalco, botaoSalvar),
    sugestoes,
    el('h2', { class: 'titulo-secao', id: 'titulo-historico' }, 'Últimas frases'),
    lista,
  );
  renderizarHistorico();
  renderizarSugestoes();
}

/** No modo "digitar", as fixadas do perfil ficam aqui como atalhos, abaixo do campo. */
export function renderizarSugestoes() {
  if (!sugestoes) return;
  const ativo = estado.obter().ajustes.modoComunicacao === 'digitar';
  const fixadas = estado.perfilAtivo().fixadas.map((id) => estado.frasePorId(id)).filter(Boolean);
  sugestoes.hidden = !ativo || !fixadas.length;
  if (sugestoes.hidden) {
    sugestoes.replaceChildren();
    return;
  }
  sugestoes.replaceChildren(
    el('h2', { class: 'titulo-secao', id: 'titulo-sugestoes' }, 'Frases fixadas'),
    el(
      'ul',
      { class: 'lista-sugestoes' },
      fixadas.map((f) =>
        el(
          'li',
          {},
          el(
            'button',
            { class: 'sugestao falavel afundavel', type: 'button', dataset: { sugestao: f.id } },
            estado.textoVisivel(f.texto),
          ),
        ),
      ),
    ),
  );
}

/** Histórico do Escrever: tocar fala de novo; os botões salvam como frase fixa ou trazem de volta ao campo. */
export function renderizarHistorico() {
  const { historico } = estado.obter();
  if (!historico.length) {
    lista.replaceChildren(
      el(
        'li',
        { class: 'vazio' },
        el('strong', {}, 'Nada por aqui ainda.'),
        'A primeira frase é sua. O que você falar aqui fica guardado para repetir com um toque.',
      ),
    );
    return;
  }
  lista.replaceChildren(
    ...historico.map((h) =>
      el(
        'li',
        { class: 'historico-item falavel', dataset: { texto: h.texto } },
        el('button', { class: 'historico-falar', type: 'button' }, h.texto),
        el(
          'button',
          { class: 'botao-icone', type: 'button', 'aria-label': `Salvar como frase fixa: ${h.texto}`, dataset: { acao: 'salvar' } },
          icone('bookmark-simple'),
        ),
        el(
          'button',
          { class: 'botao-icone', type: 'button', 'aria-label': `Editar no campo: ${h.texto}`, dataset: { acao: 'usar' } },
          icone('pencil-simple'),
        ),
      ),
    ),
  );
}

/** Foco no campo ao entrar na rota #escrever, sem rolar a tela. */
export function focarCampo() {
  campo?.focus({ preventScroll: true });
}
