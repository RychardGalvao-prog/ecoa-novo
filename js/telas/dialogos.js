// Folhas inferiores: ações de uma frase e editor (criar, editar, remover).

import * as estado from '../estado.js';
import { el, icone, avisar, abrirDialogo, fecharAoTocarFora, confirmar } from '../interface.js';
import { ICONES_FRASE } from '../frases-padrao.js';

const LIMITE = 200;
let ganchos;
let dialogoAcoes;
let dialogoEditor;

/**
 * @param {object} g
 * @param {(texto: string, origem: Element|null) => void} g.falar
 * @param {(texto: string) => void} g.mostrarNoPalco
 * @param {() => string} g.textoAbertura
 * @param {() => void} g.editarAbertura
 */
export function iniciarDialogos(g) {
  ganchos = g;
  dialogoAcoes = document.querySelector('#dialogo-acoes');
  dialogoEditor = document.querySelector('#dialogo-editor');
  fecharAoTocarFora(dialogoAcoes);
  fecharAoTocarFora(dialogoEditor);
  fecharAoTocarFora(document.querySelector('#dialogo-confirmar'));
}

function botaoAcao(rotulo, nomeIcone, aoTocar, classe = '') {
  return el(
    'button',
    {
      class: `botao ${classe}`.trim(),
      type: 'button',
      onclick: () => {
        dialogoAcoes.close();
        aoTocar();
      },
    },
    icone(nomeIcone),
    rotulo,
  );
}

export function abrirAcoes(alvo) {
  let titulo;
  let botoes;
  if (alvo.tipo === 'abertura') {
    const texto = ganchos.textoAbertura();
    titulo = texto;
    botoes = [
      botaoAcao('Falar', 'speaker-high', () => ganchos.falar(texto, document.querySelector('.abertura'))),
      botaoAcao('Mostrar no Palco', 'arrows-out', () => ganchos.mostrarNoPalco(texto)),
      botaoAcao('Editar a abertura', 'pencil-simple', () => ganchos.editarAbertura()),
    ];
  } else {
    const frase = estado.frasePorId(alvo.id);
    if (!frase) return;
    const texto = estado.preencherVariaveis(frase.texto);
    const fixada = estado.estaFixada(frase.id);
    titulo = texto;
    const origem = () => document.querySelector(`[data-falar="${CSS.escape(frase.id)}"]`)?.closest('.falavel') ?? null;
    botoes = [
      botaoAcao('Falar', 'speaker-high', () => ganchos.falar(texto, origem(), { fraseId: frase.id })),
      botaoAcao('Mostrar no Palco', 'arrows-out', () => ganchos.mostrarNoPalco(texto)),
      botaoAcao(fixada ? 'Tirar dos destaques' : 'Fixar nos destaques', fixada ? 'push-pin-slash' : 'push-pin', () => {
        const agora = estado.alternarFixada(frase.id);
        avisar(agora ? 'Frase fixada nos destaques.' : 'Frase tirada dos destaques.', { duracao: 3000 });
      }),
      botaoAcao('Editar', 'pencil-simple', () => abrirEditor({ id: frase.id })),
      botaoAcao('Remover', 'trash', () => removerComDesfazer(frase.id), 'botao--perigo-texto'),
    ];
  }
  dialogoAcoes.replaceChildren(
    el('h2', { class: 'folha-titulo', id: 'acoes-titulo' }, titulo),
    el('div', { class: 'folha-acoes' }, botoes),
    el(
      'form',
      { method: 'dialog', class: 'folha-rodape' },
      el('button', { class: 'botao botao--secundario', value: 'fechar' }, 'Fechar'),
    ),
  );
  dialogoAcoes.setAttribute('aria-labelledby', 'acoes-titulo');
  abrirDialogo(dialogoAcoes);
}

export function removerComDesfazer(id) {
  const desfazer = estado.removerFrase(id);
  avisar('Frase removida.', { acao: 'Desfazer', aoAcionar: () => {
    desfazer();
    avisar('Frase de volta.', { duracao: 2500 });
  } });
}

/**
 * Abre o editor. Sem id cria uma frase nova.
 * @param {{id?: string, texto?: string, categoria?: string, fixar?: boolean}} dados
 */
export function abrirEditor({ id, texto = '', categoria = 'social', fixar = false } = {}) {
  const frase = id ? estado.frasePorId(id) : null;
  const inicial = {
    texto: frase?.texto ?? texto,
    categoria: frase?.categoria ?? categoria,
    icone: frase?.icone ?? null,
    fixar: frase ? estado.estaFixada(frase.id) : fixar,
  };
  const { categorias } = estado.obter();

  const campo = el('textarea', {
    class: 'campo editor-campo',
    id: 'editor-texto',
    name: 'texto',
    rows: '3',
    maxlength: String(LIMITE),
    required: true,
    enterkeyhint: 'done',
    'aria-describedby': 'editor-contador',
  });
  campo.value = inicial.texto;
  const contador = el('p', { class: 'contador', id: 'editor-contador', 'aria-live': 'polite' });
  const atualizarContador = () => {
    const restam = LIMITE - campo.value.length;
    contador.textContent = restam <= 40 ? `Restam ${restam} caracteres` : '';
  };
  campo.addEventListener('input', atualizarContador);
  atualizarContador();

  const opcoesContexto = categorias.map((c) =>
    el(
      'label',
      { class: 'chip' },
      el('input', { type: 'radio', name: 'categoria', value: c.id, checked: c.id === inicial.categoria }),
      icone(c.icone),
      c.nome,
    ),
  );

  const iconeDoContexto = () => {
    const escolhida = formulario.querySelector('input[name="categoria"]:checked')?.value;
    return estado.categoriaPorId(escolhida)?.icone ?? 'chat-text';
  };
  const opcaoPadrao = el(
    'label',
    { title: 'Ícone do contexto' },
    el('input', { type: 'radio', name: 'icone', value: '', checked: inicial.icone === null, 'aria-label': 'Ícone do contexto' }),
    icone(estado.categoriaPorId(inicial.categoria)?.icone ?? 'chat-text', 'icone-do-contexto'),
  );
  const opcoesIcone = ICONES_FRASE.map((nome) =>
    el(
      'label',
      {},
      el('input', { type: 'radio', name: 'icone', value: nome, checked: inicial.icone === nome, 'aria-label': nomeDoIcone(nome) }),
      icone(nome),
    ),
  );

  const fixarCampo = el('input', { type: 'checkbox', name: 'fixar', checked: inicial.fixar });
  const erro = el('p', { class: 'dica', id: 'editor-erro', role: 'alert' });

  const formulario = el(
    'form',
    { class: 'editor', method: 'dialog', novalidate: true },
    el('h2', { class: 'folha-titulo', id: 'editor-titulo', style: 'margin:0' }, frase ? 'Editar frase' : 'Nova frase'),
    el('div', {}, el('label', { class: 'rotulo', for: 'editor-texto' }, 'O que o Ecoa vai falar'), campo, contador, erro),
    el('fieldset', { class: 'campo-ajuste' }, el('legend', { class: 'rotulo' }, 'Contexto'), el('div', { class: 'escolha-contexto' }, opcoesContexto)),
    el('fieldset', { class: 'campo-ajuste' }, el('legend', { class: 'rotulo' }, 'Ícone'), el('div', { class: 'grade-icones' }, opcaoPadrao, opcoesIcone)),
    el('label', { class: 'interruptor' }, 'Fixar nos destaques', fixarCampo),
    frase
      ? el(
          'button',
          {
            class: 'botao botao--perigo botao--largo',
            type: 'button',
            onclick: async () => {
              dialogoEditor.close();
              const sim = await confirmar({
                titulo: 'Remover esta frase?',
                texto: 'Você ainda pode desfazer logo depois.',
                confirmar: 'Remover',
                perigo: true,
              });
              if (sim) removerComDesfazer(frase.id);
            },
          },
          icone('trash'),
          'Remover frase',
        )
      : null,
    el(
      'div',
      { class: 'folha-rodape', style: 'margin-top:0' },
      el('button', { class: 'botao botao--secundario', type: 'button', onclick: () => dialogoEditor.close() }, 'Cancelar'),
      el('button', { class: 'botao botao--principal', type: 'submit' }, frase ? 'Salvar' : 'Criar frase'),
    ),
  );

  formulario.addEventListener('change', (e) => {
    if (e.target.name === 'categoria') {
      const svgUso = formulario.querySelector('.icone-do-contexto use');
      svgUso?.setAttribute('href', `assets/icones/sprite.svg#i-${iconeDoContexto()}`);
    }
  });

  formulario.addEventListener('submit', (e) => {
    e.preventDefault();
    const valor = campo.value.trim();
    if (!valor) {
      erro.textContent = 'Escreva a frase antes de salvar.';
      campo.setAttribute('aria-invalid', 'true');
      campo.focus();
      return;
    }
    const dadosFormulario = new FormData(formulario);
    const dados = {
      texto: valor,
      categoria: dadosFormulario.get('categoria') || 'social',
      icone: dadosFormulario.get('icone') || null,
      fixar: fixarCampo.checked,
    };
    if (frase) {
      estado.editarFrase(frase.id, dados);
      avisar('Frase salva.', { duracao: 2500 });
    } else {
      estado.criarFrase(dados);
      avisar(dados.fixar ? 'Frase criada e fixada nos destaques.' : 'Frase criada.', { duracao: 3000 });
    }
    dialogoEditor.close();
  });

  dialogoEditor.replaceChildren(formulario);
  dialogoEditor.setAttribute('aria-labelledby', 'editor-titulo');
  abrirDialogo(dialogoEditor);
  if (!inicial.texto) campo.focus();
}

const NOMES_ICONES = {
  'chat-text': 'Balão de conversa',
  star: 'Estrela',
  heart: 'Coração',
  question: 'Pergunta',
  'map-pin': 'Lugar',
  clock: 'Relógio',
  'calendar-blank': 'Calendário',
  books: 'Livros',
  'fork-knife': 'Talheres',
  coffee: 'Café',
  bus: 'Ônibus',
  money: 'Dinheiro',
  printer: 'Impressora',
  'wifi-high': 'Wi-fi',
  phone: 'Telefone',
  'door-open': 'Porta',
  warning: 'Atenção',
  smiley: 'Rosto sorrindo',
};

function nomeDoIcone(nome) {
  return NOMES_ICONES[nome] ?? nome;
}
