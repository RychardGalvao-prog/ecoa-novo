// Perfis por contexto: cada um tem fixadas, as quatro respostas da doca e, se quiser, voz própria.
// Ex.: "Dia de prova" com Espera e Repete? na doca, ou "RU" com as frases do restaurante.
// Trocar de perfil muda os destaques, a doca e a voz de uma vez (estado.trocarPerfil).
// Folhas usam o #dialogo-extra. Quem usa: app.js (rota #perfis e o gancho abrirSeletorDePerfil,
// chamado pela pílula de perfil da tela de frases).

import * as estado from '../estado.js';
import * as voz from '../voz.js';
import { el, icone, avisar, abrirDialogo, confirmar } from '../interface.js';
import { SUGESTOES_PERFIL, ICONES_PERFIL } from '../frases-padrao.js';

let vista;
let dialogo;
let ganchos;

// Nomes falados dos ícones de perfil, para o leitor de tela no seletor de ícone
const NOMES_ICONES_PERFIL = {
  'user-circle': 'Pessoa',
  exam: 'Prova',
  books: 'Livros',
  'fork-knife': 'Talheres',
  student: 'Estudante',
  'chats-circle': 'Conversa',
  star: 'Estrela',
  heart: 'Coração',
  'first-aid': 'Saúde',
  'map-pin': 'Lugar',
};

/** Liga os botões da tela Perfis por delegação. Chamado uma vez pelo app.js. */
export function iniciarPerfis(g) {
  ganchos = g;
  vista = document.querySelector('#vista-perfis');
  dialogo = document.querySelector('#dialogo-extra');
  vista.addEventListener('click', (e) => {
    const usar = e.target.closest('[data-usar]');
    if (usar) {
      trocar(usar.dataset.usar);
      return;
    }
    const editar = e.target.closest('[data-editar]');
    if (editar) {
      abrirEditorDePerfil(editar.dataset.editar);
      return;
    }
    if (e.target.closest('[data-novo-perfil]')) abrirNovoPerfil();
  });
}

/** Troca o perfil e confirma na faixa da doca. */
function trocar(id) {
  estado.trocarPerfil(id);
  avisar(`Perfil: ${estado.perfilAtivo().nome}.`, { duracao: 2500 });
}

/** Linhas do resumo no cartão do perfil: fixadas, respostas da doca e se tem voz própria. */
function resumo(perfil) {
  const banco = estado.bancoDeRespostas();
  const respostas = perfil.respostas.map((id) => banco.find((r) => r.id === id)?.rotulo).filter(Boolean);
  const partes = [
    `${perfil.fixadas.length} ${perfil.fixadas.length === 1 ? 'frase fixada' : 'frases fixadas'}`,
    `Respostas: ${respostas.join(', ')}`,
  ];
  if (perfil.voz) partes.push('Voz própria');
  return partes;
}

/* Seletor rápido, aberto pela pílula no topo das frases */
export function abrirSeletorDePerfil() {
  const { perfis, perfilAtivo } = estado.obter();
  dialogo.replaceChildren(
    el('h2', { class: 'folha-titulo', id: 'seletor-titulo' }, 'Trocar de perfil'),
    el(
      'div',
      { class: 'lista-perfis-rapida', role: 'radiogroup', 'aria-labelledby': 'seletor-titulo' },
      perfis.map((p) =>
        el(
          'button',
          {
            class: `perfil-opcao${p.id === perfilAtivo ? ' perfil-opcao--ativa' : ''}`,
            type: 'button',
            role: 'radio',
            'aria-checked': String(p.id === perfilAtivo),
            onclick: () => {
              dialogo.close();
              if (p.id !== perfilAtivo) trocar(p.id);
            },
          },
          icone(p.icone),
          el('span', { class: 'perfil-opcao-nome' }, p.nome),
          p.id === perfilAtivo ? icone('check', 'perfil-opcao-marca') : null,
        ),
      ),
    ),
    el(
      'div',
      { class: 'folha-rodape' },
      el(
        'button',
        {
          class: 'botao botao--secundario',
          type: 'button',
          onclick: () => {
            dialogo.close();
            location.hash = '#perfis';
          },
        },
        icone('sliders-horizontal'),
        'Gerenciar',
      ),
      el('button', { class: 'botao botao--principal', type: 'button', onclick: () => dialogo.close() }, 'Fechar'),
    ),
  );
  dialogo.setAttribute('aria-labelledby', 'seletor-titulo');
  abrirDialogo(dialogo);
}

/** Tela Perfis: a lista de perfis, com o ativo marcado como "Em uso". */
export function renderizarPerfis() {
  if (!vista) return;
  const { perfis, perfilAtivo } = estado.obter();
  vista.replaceChildren(
    el(
      'p',
      { class: 'intro' },
      'Um perfil guarda as frases fixadas, as respostas rápidas da doca e, se quiser, uma voz própria. Troque pela pílula no topo das frases.',
    ),
    el(
      'ul',
      { class: 'lista-perfis' },
      perfis.map((p) =>
        el(
          'li',
          { class: `perfil-cartao${p.id === perfilAtivo ? ' perfil-cartao--ativo' : ''}` },
          el(
            'div',
            { class: 'perfil-cartao-cabeca' },
            icone(p.icone),
            el('h2', {}, p.nome),
            p.id === perfilAtivo ? el('span', { class: 'selo' }, 'Em uso') : null,
          ),
          el('ul', { class: 'perfil-resumo' }, resumo(p).map((linha) => el('li', {}, linha))),
          el(
            'div',
            { class: 'botoes-linha' },
            p.id === perfilAtivo
              ? null
              : el('button', { class: 'botao botao--principal', type: 'button', dataset: { usar: p.id } }, 'Usar este perfil'),
            el('button', { class: 'botao botao--secundario', type: 'button', dataset: { editar: p.id } }, icone('pencil-simple'), 'Editar'),
          ),
        ),
      ),
    ),
    el('button', { class: 'cartao-nova afundavel', type: 'button', dataset: { novoPerfil: '1' } }, icone('plus'), 'Novo perfil'),
  );
}

/* Novo perfil: sugestões prontas ou em branco */
/** Sugestões já criadas (pelo nome) somem da lista. Depois de criar, abre o editor para ajustar. */
function abrirNovoPerfil() {
  const criar = (base) => {
    dialogo.close();
    const id = estado.criarPerfil(base);
    avisar(`Perfil ${base.nome} criado.`, { duracao: 2500 });
    abrirEditorDePerfil(id, { novo: true });
  };
  const existentes = new Set(estado.obter().perfis.map((p) => p.nome));
  dialogo.replaceChildren(
    el('h2', { class: 'folha-titulo', id: 'novo-perfil-titulo' }, 'Novo perfil'),
    el('p', { class: 'folha-texto' }, 'Comece de uma sugestão e ajuste depois, ou crie um em branco.'),
    el(
      'div',
      { class: 'folha-acoes', style: 'margin-top: var(--e4)' },
      SUGESTOES_PERFIL.filter((s) => !existentes.has(s.nome)).map((s) =>
        el('button', { class: 'botao', type: 'button', onclick: () => criar(s) }, icone(s.icone), s.nome),
      ),
      el('button', { class: 'botao', type: 'button', onclick: () => criar({ nome: 'Novo perfil', icone: 'user-circle' }) }, icone('plus'), 'Em branco'),
    ),
    el('form', { method: 'dialog', class: 'folha-rodape' }, el('button', { class: 'botao botao--secundario', value: 'cancelar' }, 'Cancelar')),
  );
  dialogo.setAttribute('aria-labelledby', 'novo-perfil-titulo');
  abrirDialogo(dialogo);
}

/** 1.2 vira "1,2x", com vírgula, como se lê em português. */
function formatarFator(valor) {
  return `${Number(valor).toFixed(1).replace('.', ',')}x`;
}

/** Controle deslizante de velocidade ou tom, com o valor visível e aria-valuetext legível. */
function faixaDeVoz(id, rotulo, min, max, valor) {
  const saida = el('output', { class: 'faixa-valor', for: id }, formatarFator(valor));
  const entrada = el('input', { class: 'faixa', type: 'range', id, min: String(min), max: String(max), step: '0.1', value: String(valor) });
  entrada.addEventListener('input', () => {
    saida.textContent = formatarFator(entrada.value);
    entrada.setAttribute('aria-valuetext', formatarFator(entrada.value));
  });
  return {
    entrada,
    bloco: el(
      'div',
      { class: 'campo-ajuste' },
      el('div', { class: 'faixa-cabecalho' }, el('label', { class: 'rotulo', for: id, style: 'margin:0' }, rotulo), saida),
      entrada,
    ),
  };
}

/**
 * Editor de perfil: nome, ícone, as quatro respostas da doca (com criar resposta nova)
 * e voz própria. Desligar a voz própria volta para a voz geral dos Ajustes.
 */
function abrirEditorDePerfil(id, { novo = false } = {}) {
  const perfil = estado.obter().perfis.find((p) => p.id === id);
  if (!perfil) return;
  const banco = estado.bancoDeRespostas();
  const ajustes = estado.obter().ajustes;

  const nome = el('input', { class: 'campo', id: 'perfil-nome', type: 'text', maxlength: '40', value: perfil.nome });
  const icones = ICONES_PERFIL.map((n) =>
    el('label', {}, el('input', { type: 'radio', name: 'perfil-icone', value: n, checked: perfil.icone === n, 'aria-label': NOMES_ICONES_PERFIL[n] ?? n }), icone(n)),
  );

  const seletores = [0, 1, 2, 3].map((i) => {
    const sel = el(
      'select',
      { class: 'campo', id: `perfil-resposta-${i}` },
      banco.map((r) => el('option', { value: r.id, selected: perfil.respostas[i] === r.id }, r.rotulo)),
    );
    return { sel, bloco: el('div', {}, el('label', { class: 'rotulo', for: `perfil-resposta-${i}` }, `Posição ${i + 1}`), sel) };
  });

  // Criar resposta nova direto daqui
  const novaRotulo = el('input', { class: 'campo', id: 'nova-resposta-rotulo', type: 'text', maxlength: '20', placeholder: 'Ex.: Pode sim' });
  const novaTexto = el('input', { class: 'campo', id: 'nova-resposta-texto', type: 'text', maxlength: '120', placeholder: 'Ex.: Pode sim, obrigado.' });
  const formNova = el(
    'div',
    { class: 'nova-variavel', hidden: true },
    el('label', { class: 'rotulo', for: 'nova-resposta-rotulo' }, 'Texto do botão'),
    novaRotulo,
    el('label', { class: 'rotulo', for: 'nova-resposta-texto', style: 'margin-top: var(--e3)' }, 'O que o Ecoa fala'),
    novaTexto,
    el(
      'div',
      { class: 'folha-rodape', style: 'margin-top: var(--e3)' },
      el('button', { class: 'botao botao--secundario', type: 'button', onclick: () => (formNova.hidden = true) }, 'Cancelar'),
      el(
        'button',
        {
          class: 'botao botao--principal',
          type: 'button',
          onclick: () => {
            if (!novaRotulo.value.trim()) {
              novaRotulo.focus();
              return;
            }
            const novaId = estado.criarResposta({ rotulo: novaRotulo.value, texto: novaTexto.value.trim() || novaRotulo.value });
            const r = estado.bancoDeRespostas().find((x) => x.id === novaId);
            for (const { sel } of seletores) sel.append(el('option', { value: r.id }, r.rotulo));
            seletores[3].sel.value = r.id;
            formNova.hidden = true;
            novaRotulo.value = '';
            novaTexto.value = '';
            seletores[3].sel.focus();
            avisar(`Resposta "${r.rotulo}" criada e colocada na posição 4.`, { duracao: 3000 });
          },
        },
        'Criar resposta',
      ),
    ),
  );

  // Voz própria
  const comVoz = el('input', { type: 'checkbox', id: 'perfil-com-voz', checked: Boolean(perfil.voz) });
  const vozBase = perfil.voz ?? { vozURI: ajustes.vozURI, velocidade: ajustes.velocidade, tom: ajustes.tom };
  const vozes = voz.listarVozes();
  const seletorVoz = el(
    'select',
    { class: 'campo', id: 'perfil-voz' },
    el('option', { value: '' }, 'Automática (melhor voz em português)'),
    vozes.map((v) => el('option', { value: v.voiceURI, selected: v.voiceURI === vozBase.vozURI }, `${v.name} (${v.lang})`)),
  );
  const velocidade = faixaDeVoz('perfil-velocidade', 'Velocidade', 0.5, 1.8, vozBase.velocidade);
  const tom = faixaDeVoz('perfil-tom', 'Tom', 0.5, 1.5, vozBase.tom);
  const blocoVoz = el(
    'div',
    { class: 'editor', hidden: !perfil.voz },
    vozes.length ? el('div', {}, el('label', { class: 'rotulo', for: 'perfil-voz' }, 'Voz'), seletorVoz) : null,
    velocidade.bloco,
    tom.bloco,
  );
  comVoz.addEventListener('change', () => (blocoVoz.hidden = !comVoz.checked));

  const salvar = () => {
    const respostas = seletores.map(({ sel }) => sel.value);
    estado.editarPerfil(id, {
      nome: nome.value,
      icone: dialogo.querySelector('input[name="perfil-icone"]:checked')?.value,
      respostas,
      voz: comVoz.checked
        ? { vozURI: seletorVoz.value || null, velocidade: Number(velocidade.entrada.value), tom: Number(tom.entrada.value) }
        : null,
    });
    dialogo.close();
    avisar('Perfil salvo.', { duracao: 2500 });
  };

  dialogo.replaceChildren(
    el(
      'div',
      { class: 'editor' },
      el('h2', { class: 'folha-titulo', id: 'perfil-titulo', style: 'margin:0' }, novo ? 'Ajuste o novo perfil' : 'Editar perfil'),
      el('div', {}, el('label', { class: 'rotulo', for: 'perfil-nome' }, 'Nome'), nome),
      el('fieldset', { class: 'campo-ajuste' }, el('legend', { class: 'rotulo' }, 'Ícone'), el('div', { class: 'grade-icones' }, icones)),
      el(
        'fieldset',
        { class: 'campo-ajuste' },
        el('legend', { class: 'rotulo' }, 'Respostas rápidas da doca'),
        el('div', { class: 'grade-respostas' }, seletores.map((s) => s.bloco)),
        el('button', { class: 'botao botao--secundario botao--largo', type: 'button', onclick: () => { formNova.hidden = false; novaRotulo.focus(); } }, icone('plus'), 'Criar resposta'),
        formNova,
      ),
      el('label', { class: 'interruptor' }, 'Voz própria neste perfil', comVoz),
      blocoVoz,
      el('p', { class: 'dica' }, 'As frases fixadas deste perfil são as que você fixar enquanto ele estiver em uso.'),
      perfil.id === 'geral'
        ? null
        : el(
            'button',
            {
              class: 'botao botao--perigo botao--largo',
              type: 'button',
              onclick: async () => {
                dialogo.close();
                const sim = await confirmar({
                  titulo: `Apagar o perfil ${perfil.nome}?`,
                  texto: 'As frases continuam no app. Só a seleção de fixadas e respostas deste perfil some.',
                  confirmar: 'Apagar',
                  perigo: true,
                });
                if (sim) {
                  estado.apagarPerfil(perfil.id);
                  avisar('Perfil apagado.', { duracao: 2500 });
                }
              },
            },
            icone('trash'),
            'Apagar perfil',
          ),
      el(
        'div',
        { class: 'folha-rodape editor-rodape' },
        el('button', { class: 'botao botao--secundario', type: 'button', onclick: () => dialogo.close() }, 'Cancelar'),
        el('button', { class: 'botao botao--principal', type: 'button', onclick: salvar }, 'Salvar'),
      ),
    ),
  );
  dialogo.setAttribute('aria-labelledby', 'perfil-titulo');
  abrirDialogo(dialogo);
}
