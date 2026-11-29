// Folhas inferiores (dialog nativo, abrem de baixo):
//   abrirAcoes        ações de uma frase: falar, Palco, mostrar ao atendente, fixar, editar, remover
//   abrirEditor       criar/editar frase: texto com chips de variável e lacuna, contexto, cor, ícone, foto
//   pedirVariaveis    pede o valor de uma variável vazia antes de falar
//   escolherLacunas   escolha da lacuna em cartões grandes ("Onde fica ___?"), com "Digitar outra"
//
// Usam três <dialog> do index.html: #dialogo-acoes, #dialogo-editor e #dialogo-extra (pedidos na hora).
// Com showModal(), o foco fica preso na folha e o Esc fecha, sem código extra.
// Quem usa: app.js, que repassa abrirAcoes e abrirEditor às telas pelos ganchos e chama
// pedirVariaveis e escolherLacunas ao resolver uma frase antes de falar.

import * as estado from '../estado.js';
import { el, icone, avisar, abrirDialogo, fecharAoTocarFora, confirmar } from '../interface.js';
import { ICONES_FRASE, TONS_CARTAO } from '../frases-padrao.js';
import { redimensionar, salvarFoto, urlDaFoto } from '../fotos.js';
import { textoInicial } from './frases.js';
import { completar } from '../lacunas.js';

const LIMITE = 200;
let ganchos;
let dialogoAcoes;
let dialogoEditor;
let dialogoExtra;

/** Guarda os ganchos do app.js e liga o fechar ao tocar fora nas folhas. */
export function iniciarDialogos(g) {
  ganchos = g;
  dialogoAcoes = document.querySelector('#dialogo-acoes');
  dialogoEditor = document.querySelector('#dialogo-editor');
  dialogoExtra = document.querySelector('#dialogo-extra');
  fecharAoTocarFora(dialogoAcoes);
  fecharAoTocarFora(dialogoEditor);
  fecharAoTocarFora(document.querySelector('#dialogo-confirmar'));
}

/** Botão da folha de ações: fecha a folha antes de agir, para o Palco ou o editor abrirem por cima. */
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

/**
 * Folha de ações. alvo.tipo 'inicial' é o cartão de abertura ou apresentação (sem editar
 * nem remover aqui: isso fica nos Ajustes); 'frase' é um cartão comum, com alvo.id.
 */
export function abrirAcoes(alvo) {
  let titulo;
  let botoes;
  if (alvo.tipo === 'inicial') {
    const inicial = textoInicial();
    const comApresentacao = Boolean(inicial.apresentacao);
    titulo = comApresentacao ? 'Cartão de apresentação' : inicial.texto;
    botoes = [
      botaoAcao('Falar', 'speaker-high', () => ganchos.falar(inicial.texto, document.querySelector('[data-falar="inicial"]'))),
      botaoAcao('Mostrar no Palco', 'arrows-out', () => ganchos.mostrarNoPalco(inicial)),
      botaoAcao('Mostrar ao atendente', 'swap', () => ganchos.mostrarAoAtendente(inicial.texto)),
      comApresentacao
        ? botaoAcao('Editar a apresentação', 'identification-badge', () => ganchos.irParaAjustes('#grupo-dados'))
        : null,
      botaoAcao('Editar a frase de abertura', 'pencil-simple', () => ganchos.irParaAjustes('#abertura-texto')),
    ].filter(Boolean);
  } else {
    const frase = estado.frasePorId(alvo.id);
    if (!frase) return;
    const texto = estado.textoVisivel(frase.texto);
    const fixada = estado.estaFixada(frase.id);
    titulo = texto;
    const origem = () => document.querySelector(`[data-falar="${CSS.escape(frase.id)}"]`)?.closest('.falavel') ?? null;
    botoes = [
      botaoAcao('Falar', 'speaker-high', () => ganchos.falarFrase(frase.texto, origem(), { fraseId: frase.id })),
      botaoAcao('Mostrar no Palco', 'arrows-out', () => ganchos.mostrarFrase(frase.texto, 'palco')),
      botaoAcao('Mostrar ao atendente', 'swap', () => ganchos.mostrarFrase(frase.texto, 'atendente')),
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
    el('form', { method: 'dialog', class: 'folha-rodape' }, el('button', { class: 'botao botao--secundario', value: 'fechar' }, 'Fechar')),
  );
  dialogoAcoes.setAttribute('aria-labelledby', 'acoes-titulo');
  abrirDialogo(dialogoAcoes);
}

/** Remove a frase e oferece Desfazer na faixa da doca, sem pedir confirmação antes. */
export function removerComDesfazer(id) {
  const desfazer = estado.removerFrase(id);
  // O foco vai para o Desfazer (senão cairia no body e o Tab recomeçaria do topo).
  // Ao desfazer, volta para o cartão da frase restaurada.
  avisar('Frase removida.', {
    acao: 'Desfazer',
    focarAcao: true,
    duracao: 8000,
    aoAcionar: () => {
      desfazer();
      avisar('Frase de volta.', { duracao: 2500 });
      document.querySelector(`[data-falar="${CSS.escape(id)}"]`)?.focus();
    },
  });
}

/* Variável vazia: pergunta antes de falar */

/**
 * @param {string[]} chaves  variáveis sem valor usadas na frase
 * @param {{ aoFalar: (opcoes: { omitir: boolean }) => void }} opcoes
 */
export function pedirVariaveis(chaves, { aoFalar }) {
  const { variaveis } = estado.obter();
  const campos = chaves.map((chave) => {
    const v = variaveis.find((x) => x.chave === chave);
    return { chave, rotulo: v?.rotulo ?? chave, campo: el('input', { class: 'campo', id: `pedir-${chave}`, type: 'text', autocomplete: 'off', maxlength: '120' }) };
  });
  const varias = campos.length > 1;
  dialogoExtra.replaceChildren(
    el('h2', { class: 'folha-titulo', id: 'pedir-titulo' }, varias ? 'Faltam informações' : `Falta: ${campos[0].rotulo}`),
    el('p', { class: 'folha-texto' }, 'Esta frase usa uma informação que ainda está vazia. Preencha uma vez e o Ecoa guarda para as próximas.'),
    el(
      'div',
      { class: 'editor', style: 'margin-top: var(--e4)' },
      campos.map((c) => el('div', {}, el('label', { class: 'rotulo', for: `pedir-${c.chave}` }, c.rotulo), c.campo)),
    ),
    el(
      'div',
      { class: 'folha-acoes', style: 'margin-top: var(--e5)' },
      el(
        'button',
        {
          class: 'botao botao--principal botao--largo',
          type: 'button',
          onclick: () => {
            campos.forEach((c) => c.campo.value.trim() && estado.definirVariavel(c.chave, c.campo.value));
            dialogoExtra.close();
            aoFalar({ omitir: true });
          },
        },
        icone('speaker-high'),
        'Salvar e falar',
      ),
      el(
        'button',
        {
          class: 'botao botao--secundario botao--largo',
          type: 'button',
          onclick: () => {
            dialogoExtra.close();
            aoFalar({ omitir: true });
          },
        },
        'Falar sem essa parte',
      ),
    ),
    el('form', { method: 'dialog', class: 'folha-rodape' }, el('button', { class: 'botao botao--secundario', value: 'cancelar' }, 'Cancelar')),
  );
  dialogoExtra.setAttribute('aria-labelledby', 'pedir-titulo');
  abrirDialogo(dialogoExtra);
  campos[0].campo.focus();
}

/* Lacunas: escolha em cartões grandes, dois toques e a frase é falada */

/**
 * Pergunta cada lacuna da frase, uma por vez. aoCompleto recebe a frase completa
 * dentro do toque da última escolha (a fala continua liberada no iPhone).
 * @param {string} texto  frase com {?lista}
 * @param {string[]} listas  ids das listas, na ordem das lacunas
 * @param {(completo: string) => void} aoCompleto
 */
export function escolherLacunas(texto, listas, aoCompleto) {
  const escolhas = [];

  const desenhar = () => {
    const i = escolhas.length;
    const lista = estado.listaPorId(listas[i]);
    // Título com as escolhas já feitas; completar() põe traço nas lacunas que ainda faltam
    const parcial = estado.textoVisivel(completar(texto, escolhas));
    const escolher = (valor) => {
      escolhas.push(valor);
      if (escolhas.length < listas.length) {
        desenhar();
        return;
      }
      dialogoExtra.close();
      aoCompleto(completar(texto, escolhas));
    };

    const campoOutra = el('input', { class: 'campo', id: 'lacuna-outra', type: 'text', maxlength: '60', autocomplete: 'off', enterkeyhint: 'send' });
    const guardar = el('input', { type: 'checkbox', id: 'lacuna-guardar', checked: true });
    const usarOutra = () => {
      const valor = campoOutra.value.trim();
      if (!valor) {
        campoOutra.focus();
        return;
      }
      if (guardar.checked && lista) estado.adicionarOpcao(lista.id, valor);
      escolher(valor);
    };
    campoOutra.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        usarOutra();
      }
    });
    const blocoOutra = el(
      'div',
      { class: 'lacuna-outra', hidden: Boolean(lista) },
      el('label', { class: 'rotulo', for: 'lacuna-outra' }, 'Escreva a opção'),
      el(
        'div',
        { class: 'linha-variavel-campo' },
        campoOutra,
        el('button', { class: 'botao botao--principal', type: 'button', onclick: usarOutra }, icone('speaker-high'), 'Usar'),
      ),
      lista ? el('label', { class: 'interruptor' }, `Guardar em "${lista.nome}"`, guardar) : null,
    );

    const opcoes = (lista?.opcoes ?? []).map((o) =>
      el('button', { class: 'lacuna-opcao falavel afundavel', type: 'button', onclick: () => escolher(o.texto) }, o.texto),
    );
    dialogoExtra.replaceChildren(
      ...[
        el('h2', { class: 'folha-titulo', id: 'lacuna-titulo' }, parcial),
        listas.length > 1 ? el('p', { class: 'dica', style: 'margin-bottom: var(--e3)' }, `Escolha ${i + 1} de ${listas.length}`) : null,
        lista ? null : el('p', { class: 'dica' }, 'A lista desta lacuna foi apagada. Digite a opção.'),
        el(
          'div',
          { class: 'grade-lacuna', role: 'group', 'aria-label': lista ? `Opções de ${lista.nome}` : 'Opções' },
          opcoes,
          el(
            'button',
            {
              class: 'lacuna-opcao lacuna-opcao--outra',
              type: 'button',
              onclick: () => {
                blocoOutra.hidden = false;
                campoOutra.focus();
              },
            },
            icone('keyboard'),
            'Digitar outra',
          ),
        ),
        blocoOutra,
        el('form', { method: 'dialog', class: 'folha-rodape' }, el('button', { class: 'botao botao--secundario', value: 'cancelar' }, 'Cancelar')),
      ].filter(Boolean),
    );
    dialogoExtra.setAttribute('aria-labelledby', 'lacuna-titulo');
  };

  desenhar();
  abrirDialogo(dialogoExtra);
  // Foco na primeira opção: com teclado, Enter já escolhe
  (dialogoExtra.querySelector('.lacuna-opcao') ?? dialogoExtra.querySelector('#lacuna-outra'))?.focus();
}

/* Editor */

/** Nomes falados dos ícones de frase, para o leitor de tela no seletor de ícone. */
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
  warning: 'Atenção',
};

function nomeDoIcone(nome) {
  return NOMES_ICONES[nome] ?? nome;
}

/**
 * Chips que inserem variáveis no ponto do cursor, mais o botão de criar uma nova.
 * O chip Lacuna abre a escolha da lista e insere {?id}; "Nova informação" cria a variável e já insere.
 */
function chipsDeVariaveis(campo, aoMudar) {
  const caixa = el('div', { class: 'chips-variaveis' });
  const formularioNova = el('div', { class: 'nova-variavel', hidden: true });
  // Escolha da lista de uma lacuna nova (abre ao tocar no chip "Lacuna")
  const escolhaLista = el('div', { class: 'nova-variavel escolha-lista', hidden: true });

  const inserir = (chave) => {
    const inicio = campo.selectionStart ?? campo.value.length;
    const fim = campo.selectionEnd ?? inicio;
    const antes = campo.value.slice(0, inicio);
    const espaco = antes && !/\s$/.test(antes) ? ' ' : '';
    campo.setRangeText(`${espaco}{${chave}}`, inicio, fim, 'end');
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    campo.focus();
  };

  const desenhar = () => {
    caixa.replaceChildren(
      ...estado.obter().variaveis.map((v) =>
        el(
          'button',
          { class: 'chip chip--variavel', type: 'button', 'aria-label': `Inserir ${v.rotulo}`, onclick: () => inserir(v.chave) },
          icone('plus'),
          v.rotulo,
        ),
      ),
      el(
        'button',
        {
          class: 'chip chip--lacuna',
          type: 'button',
          'aria-expanded': 'false',
          onclick: (e) => {
            escolhaLista.hidden = !escolhaLista.hidden;
            e.currentTarget.setAttribute('aria-expanded', String(!escolhaLista.hidden));
            if (!escolhaLista.hidden) escolhaLista.querySelector('button')?.focus();
          },
        },
        icone('list'),
        'Lacuna',
      ),
      el(
        'button',
        {
          class: 'chip chip--acao',
          type: 'button',
          onclick: () => {
            formularioNova.hidden = false;
            formularioNova.querySelector('input').focus();
          },
        },
        icone('textbox'),
        'Nova informação',
      ),
    );
    escolhaLista.replaceChildren(
      el('p', { class: 'dica' }, 'A lacuna é escolhida na hora de falar. De qual lista vêm as opções?'),
      el(
        'div',
        { class: 'chips-variaveis', style: 'margin-top: var(--e2)' },
        estado.obter().listas.map((l) =>
          el(
            'button',
            {
              class: 'chip',
              type: 'button',
              onclick: () => {
                escolhaLista.hidden = true;
                inserir(`?${l.id}`);
              },
            },
            icone(l.icone),
            `${l.nome} (${l.opcoes.length})`,
          ),
        ),
      ),
    );
  };

  const rotulo = el('input', { class: 'campo', id: 'nova-var-rotulo', type: 'text', maxlength: '30', placeholder: 'Ex.: Matrícula' });
  const valor = el('input', { class: 'campo', id: 'nova-var-valor', type: 'text', maxlength: '120', placeholder: 'Ex.: 2024001234' });
  formularioNova.append(
    el('label', { class: 'rotulo', for: 'nova-var-rotulo' }, 'Nome da informação'),
    rotulo,
    el('label', { class: 'rotulo', for: 'nova-var-valor', style: 'margin-top: var(--e3)' }, 'Valor (pode deixar para depois)'),
    valor,
    el(
      'div',
      { class: 'folha-rodape', style: 'margin-top: var(--e3)' },
      el('button', { class: 'botao botao--secundario', type: 'button', onclick: () => (formularioNova.hidden = true) }, 'Cancelar'),
      el(
        'button',
        {
          class: 'botao botao--principal',
          type: 'button',
          onclick: () => {
            if (!rotulo.value.trim()) {
              rotulo.focus();
              return;
            }
            const chave = estado.criarVariavel(rotulo.value, valor.value);
            rotulo.value = '';
            valor.value = '';
            formularioNova.hidden = true;
            desenhar();
            inserir(chave);
            aoMudar();
          },
        },
        'Criar e inserir',
      ),
    ),
  );
  desenhar();
  return { chips: caixa, formularioNova, escolhaLista };
}

/**
 * Abre o editor. Sem id cria uma frase nova.
 * A prévia mostra o que será falado (variáveis preenchidas, lacunas como [Lista]).
 * A foto é gravada no IndexedDB ao ser escolhida; se a pessoa cancelar, limparOrfas() apaga depois.
 * @param {{id?: string, texto?: string, categoria?: string, fixar?: boolean}} dados
 */
export function abrirEditor({ id, texto = '', categoria = 'social', fixar = false } = {}) {
  const frase = id ? estado.frasePorId(id) : null;
  const inicial = {
    texto: frase?.texto ?? texto,
    categoria: frase?.categoria ?? categoria,
    icone: frase?.icone ?? null,
    cor: frase?.cor ?? null,
    foto: frase?.foto ?? null,
    textoCurto: frase?.textoCurto ?? '',
    fixar: frase ? estado.estaFixada(frase.id) : fixar,
  };
  let fotoAtual = inicial.foto;
  const { categorias } = estado.obter();

  const campo = el('textarea', {
    class: 'campo editor-campo',
    id: 'editor-texto',
    name: 'texto',
    rows: '3',
    maxlength: String(LIMITE),
    required: true,
    enterkeyhint: 'done',
    'aria-describedby': 'editor-previa editor-contador',
  });
  campo.value = inicial.texto;
  const contador = el('p', { class: 'contador', id: 'editor-contador', 'aria-live': 'polite' });
  const previa = el('div', { class: 'previa', id: 'editor-previa' });
  const atualizar = () => {
    const restam = LIMITE - campo.value.length;
    contador.textContent = restam <= 40 ? `Restam ${restam} caracteres` : '';
    const valor = campo.value.trim();
    if (!/\{\??[\w-]+\}/.test(valor)) {
      previa.replaceChildren();
      return;
    }
    const faltam = estado.variaveisFaltando(valor).map((c) => estado.obter().variaveis.find((v) => v.chave === c)?.rotulo ?? c);
    previa.replaceChildren(
      ...[
        el(
          'p',
          {},
          el('strong', {}, 'O Ecoa vai falar: '),
          // Lacuna aparece como [Lugares]: o nome da lista de onde a opção vai sair
          estado
            .preencherVariaveis(valor, { omitirFaltantes: true })
            .replace(/\{\?([\w-]+)\}/g, (_, id) => `[${estado.listaPorId(id)?.nome ?? id}]`) || '…',
        ),
        faltam.length ? el('p', { class: 'dica' }, `${faltam.join(', ')} ainda sem valor. Na hora de falar, o Ecoa pergunta.`) : null,
      ].filter(Boolean),
    );
  };
  campo.addEventListener('input', atualizar);
  const { chips, formularioNova, escolhaLista } = chipsDeVariaveis(campo, atualizar);
  atualizar();

  const opcoesContexto = categorias.map((c) =>
    el('label', { class: 'chip' }, el('input', { type: 'radio', name: 'categoria', value: c.id, checked: c.id === inicial.categoria }), icone(c.icone), c.nome),
  );

  const opcoesTom = TONS_CARTAO.map((t) =>
    el(
      'label',
      { class: 'tom' },
      el('input', { type: 'radio', name: 'cor', value: t.id ?? '', checked: (t.id ?? null) === inicial.cor }),
      el('span', { class: `tom-amostra cartao${t.id ? ` cartao--tom-${t.id}` : ''}`, 'aria-hidden': 'true' }, 'Aa'),
      t.nome,
    ),
  );

  const opcaoNenhum = el('label', { class: 'opcao-nenhum' }, el('input', { type: 'radio', name: 'icone', value: '', checked: inicial.icone === null }), 'Nenhum');
  const opcoesIcone = ICONES_FRASE.map((nome) =>
    el('label', {}, el('input', { type: 'radio', name: 'icone', value: nome, checked: inicial.icone === nome, 'aria-label': nomeDoIcone(nome) }), icone(nome)),
  );

  // Foto: redimensionada e guardada no IndexedDB assim que escolhida; a frase só aponta para ela ao salvar
  const entradaFoto = el('input', { type: 'file', accept: 'image/*', hidden: true, id: 'editor-foto' });
  const miniatura = el('img', { class: 'foto-miniatura', alt: 'Foto escolhida', hidden: true });
  const botaoRemoverFoto = el('button', { class: 'botao botao--secundario', type: 'button', hidden: true }, icone('trash'), 'Remover foto');
  const rotuloEscolher = el('span', {}, 'Escolher foto');
  const botaoEscolherFoto = el('button', { class: 'botao botao--secundario', type: 'button' }, icone('camera'), rotuloEscolher);
  const situacaoFoto = el('p', { class: 'dica', 'aria-live': 'polite' });
  const mostrarFoto = async () => {
    const url = fotoAtual ? await urlDaFoto(fotoAtual) : null;
    miniatura.hidden = !url;
    if (url) miniatura.src = url;
    botaoRemoverFoto.hidden = !url;
    rotuloEscolher.textContent = url ? 'Trocar foto' : 'Escolher foto';
  };
  botaoEscolherFoto.addEventListener('click', () => entradaFoto.click());
  botaoRemoverFoto.addEventListener('click', () => {
    fotoAtual = null;
    mostrarFoto();
    situacaoFoto.textContent = 'Foto removida. Salve para confirmar.';
  });
  entradaFoto.addEventListener('change', async () => {
    const arquivo = entradaFoto.files?.[0];
    entradaFoto.value = '';
    if (!arquivo) return;
    situacaoFoto.textContent = 'Preparando a foto…';
    try {
      const blob = await redimensionar(arquivo);
      fotoAtual = await salvarFoto(blob);
      await mostrarFoto();
      situacaoFoto.textContent = `Foto pronta (${Math.max(1, Math.round(blob.size / 1024))} KB).`;
    } catch {
      situacaoFoto.textContent = 'Não foi possível usar esta imagem. Tente outra.';
    }
  });
  mostrarFoto();

  const textoCurto = el('input', {
    class: 'campo',
    id: 'editor-texto-curto',
    name: 'textoCurto',
    type: 'text',
    maxlength: '24',
    placeholder: 'Ex.: Refeição',
    'aria-describedby': 'dica-texto-curto',
  });
  textoCurto.value = inicial.textoCurto;

  const fixarCampo = el('input', { type: 'checkbox', name: 'fixar', checked: inicial.fixar });
  const erro = el('p', { class: 'dica', id: 'editor-erro', role: 'alert' });

  const formulario = el(
    'form',
    { class: 'editor', method: 'dialog', novalidate: true },
    el('h2', { class: 'folha-titulo', id: 'editor-titulo', style: 'margin:0' }, frase ? 'Editar frase' : 'Nova frase'),
    el(
      'div',
      {},
      el('label', { class: 'rotulo', for: 'editor-texto' }, 'O que o Ecoa vai falar'),
      campo,
      contador,
      erro,
      el('p', { class: 'dica', style: 'margin: var(--e2) 0' }, 'Toque para inserir uma informação sua na frase:'),
      chips,
      escolhaLista,
      formularioNova,
      previa,
    ),
    el('fieldset', { class: 'campo-ajuste' }, el('legend', { class: 'rotulo' }, 'Contexto'), el('div', { class: 'escolha-contexto' }, opcoesContexto)),
    el('fieldset', { class: 'campo-ajuste' }, el('legend', { class: 'rotulo' }, 'Cor do cartão'), el('div', { class: 'escolha-tom' }, opcoesTom)),
    el('fieldset', { class: 'campo-ajuste' }, el('legend', { class: 'rotulo' }, 'Ícone'), el('div', { class: 'grade-icones' }, opcaoNenhum, opcoesIcone)),
    el(
      'div',
      { class: 'campo-ajuste' },
      el('span', { class: 'rotulo' }, 'Foto'),
      el('div', { class: 'linha-foto' }, miniatura, el('div', { class: 'botoes-linha' }, botaoEscolherFoto, botaoRemoverFoto)),
      entradaFoto,
      situacaoFoto,
    ),
    el(
      'div',
      {},
      el('label', { class: 'rotulo', for: 'editor-texto-curto' }, 'Texto curto'),
      textoCurto,
      el('p', { class: 'dica', id: 'dica-texto-curto', style: 'margin-top: var(--e1)' }, 'Aparece no estilo Ícones. Se ficar vazio, entram as primeiras palavras.'),
    ),
    el('label', { class: 'interruptor' }, 'Fixar nos destaques', fixarCampo),
    frase
      ? el(
          'button',
          {
            class: 'botao botao--perigo botao--largo',
            type: 'button',
            onclick: async () => {
              dialogoEditor.close();
              const sim = await confirmar({ titulo: 'Remover esta frase?', texto: 'Você ainda pode desfazer logo depois.', confirmar: 'Remover', perigo: true });
              if (sim) removerComDesfazer(frase.id);
            },
          },
          icone('trash'),
          'Remover frase',
        )
      : null,
    el(
      'div',
      { class: 'folha-rodape editor-rodape' },
      el('button', { class: 'botao botao--secundario', type: 'button', onclick: () => dialogoEditor.close() }, 'Cancelar'),
      el('button', { class: 'botao botao--principal', type: 'submit' }, frase ? 'Salvar' : 'Criar frase'),
    ),
  );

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
      cor: dadosFormulario.get('cor') || null,
      foto: fotoAtual,
      textoCurto: textoCurto.value.trim() || null,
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
