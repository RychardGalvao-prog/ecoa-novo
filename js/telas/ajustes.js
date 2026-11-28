// Tela de Ajustes: aparência, voz, frase de abertura e backup das frases.

import * as estado from '../estado.js';
import * as voz from '../voz.js';
import { el, icone, avisar, confirmar } from '../interface.js';
import { DESTAQUES, corValida } from '../cor.js';
import { exportar, lerBackup } from '../armazenamento.js';
import { AGRADECIMENTOS } from '../frases-padrao.js';

let vista;
let ganchos;

/**
 * @param {object} g
 * @param {(texto: string, origem: Element) => void} g.falar
 * @param {() => void} g.reverBoasVindas
 */
export function iniciarAjustes(g) {
  ganchos = g;
  vista = document.querySelector('#vista-ajustes');
  vista.addEventListener('change', aoMudar);
  vista.addEventListener('input', aoDigitar);
  voz.aoMudarVozes(() => {
    if (!vista.hidden) renderizarVoz();
  });
  renderizarAjustes();
}

function segmentado(nome, legenda, opcoes, atual) {
  return el(
    'fieldset',
    { class: 'campo-ajuste' },
    el('legend', { class: 'rotulo' }, legenda),
    el(
      'div',
      { class: 'segmentado' },
      opcoes.map(([valor, rotulo]) =>
        el('label', {}, el('input', { type: 'radio', name: nome, value: String(valor), checked: String(valor) === String(atual) }), rotulo),
      ),
    ),
  );
}

function formatarFator(valor) {
  return `${Number(valor).toFixed(1).replace('.', ',')}x`;
}

function faixa(id, rotulo, min, max, passo, valor) {
  return el(
    'div',
    { class: 'campo-ajuste' },
    el(
      'div',
      { class: 'faixa-cabecalho' },
      el('label', { class: 'rotulo', for: id, style: 'margin:0' }, rotulo),
      el('output', { class: 'faixa-valor', for: id, id: `${id}-valor` }, formatarFator(valor)),
    ),
    el('input', {
      class: 'faixa',
      type: 'range',
      id,
      name: id,
      min: String(min),
      max: String(max),
      step: String(passo),
      value: String(valor),
      'aria-valuetext': formatarFator(valor),
    }),
  );
}

function blocoAparencia(a) {
  const amostras = DESTAQUES.map((d) =>
    el(
      'label',
      { class: 'amostra', style: `--amostra: ${d.amostra}` },
      el('input', { type: 'radio', name: 'corDestaque', value: d.cor ?? '', checked: (a.corDestaque ?? '') === (d.cor ?? '') }),
      el('span', { class: 'amostra-cor' }),
      d.nome,
    ),
  );
  const personalizada = a.corDestaque && !DESTAQUES.some((d) => d.cor === a.corDestaque);
  amostras.push(
    el(
      'label',
      { class: 'amostra amostra-livre' },
      el('input', { type: 'radio', name: 'corDestaque', value: 'livre', checked: personalizada, tabindex: '-1', 'aria-hidden': 'true' }),
      el('input', { type: 'color', id: 'cor-livre', value: personalizada ? a.corDestaque : '#15402a', 'aria-label': 'Escolher outra cor' }),
      el('span', { class: 'amostra-cor', style: personalizada ? `background:${a.corDestaque}` : '' }, icone('palette')),
      'Outra cor',
    ),
  );

  return el(
    'section',
    { class: 'ajustes-grupo', 'aria-labelledby': 'aj-aparencia' },
    el('h2', { id: 'aj-aparencia' }, 'Aparência'),
    segmentado('tema', 'Tema', [['sistema', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro'], ['contraste', 'Alto contraste']], a.tema),
    el(
      'fieldset',
      { class: 'campo-ajuste' },
      el('legend', { class: 'rotulo' }, 'Cor de destaque'),
      el('div', { class: 'amostras' }, amostras),
      el(
        'p',
        { class: 'dica', id: 'dica-destaque' },
        a.tema === 'contraste'
          ? 'No alto contraste a interface fica em preto e branco, então a cor de destaque não se aplica.'
          : 'A interface inteira se ajusta à cor, sempre com contraste de leitura garantido. O logo continua nas cores do Ecoa.',
      ),
    ),
    segmentado('tamanhoTexto', 'Tamanho do texto', [[1, 'Normal'], [1.2, 'Grande'], [1.4, 'Enorme']], a.tamanhoTexto),
    segmentado('tamanhoBotoes', 'Tamanho dos botões', [[1, 'Normal'], [1.2, 'Grande']], a.tamanhoBotoes),
  );
}

function blocoVoz(a) {
  return el(
    'section',
    { class: 'ajustes-grupo', 'aria-labelledby': 'aj-voz', id: 'grupo-voz' },
    el('h2', { id: 'aj-voz' }, 'Voz'),
    el('div', { id: 'voz-conteudo', style: 'display:grid;gap:var(--e5)' }, conteudoVoz(a)),
  );
}

function conteudoVoz(a) {
  const situacao = voz.estadoVoz();
  const partes = [];
  if (!situacao.suportada || (situacao.carregou && !situacao.temPortugues)) {
    partes.push(
      el(
        'div',
        { class: 'alerta', role: 'note' },
        icone('warning'),
        el('div', {}, el('p', {}, el('strong', {}, 'Sem voz em português neste navegador.')), el('p', {}, voz.dicaSemVoz())),
      ),
    );
  }
  if (situacao.suportada) {
    const vozes = voz.listarVozes();
    const seletor = el(
      'select',
      { class: 'campo', id: 'vozURI', name: 'vozURI', disabled: !vozes.length },
      el('option', { value: '' }, vozes.length ? 'Automática (melhor voz em português)' : 'Nenhuma voz encontrada'),
      vozes.map((v) =>
        el('option', { value: v.voiceURI, selected: v.voiceURI === a.vozURI }, `${v.name} (${v.lang})`),
      ),
    );
    partes.push(el('div', {}, el('label', { class: 'rotulo', for: 'vozURI' }, 'Voz'), seletor));
    partes.push(faixa('velocidade', 'Velocidade', 0.5, 1.8, 0.1, a.velocidade));
    partes.push(faixa('tom', 'Tom', 0.5, 1.5, 0.1, a.tom));
    partes.push(
      el(
        'button',
        { class: 'botao botao--secundario botao--largo falavel', type: 'button', id: 'testar-voz' },
        icone('speaker-high'),
        'Testar a voz',
      ),
    );
  }
  partes.push(
    segmentado(
      'agradecimento',
      'Como a resposta rápida agradece',
      Object.entries(AGRADECIMENTOS).map(([chave, f]) => [chave, f.rotulo]),
      a.agradecimento,
    ),
  );
  return partes;
}

function renderizarVoz() {
  const alvo = vista.querySelector('#voz-conteudo');
  if (alvo) alvo.replaceChildren(...conteudoVoz(estado.obter().ajustes));
}

function blocoAbertura(abertura) {
  const campo = el('textarea', { class: 'campo', id: 'abertura-texto', name: 'abertura-texto', rows: '3', maxlength: '300' });
  campo.value = abertura.texto;
  return el(
    'section',
    { class: 'ajustes-grupo', 'aria-labelledby': 'aj-abertura', id: 'grupo-abertura' },
    el('h2', { id: 'aj-abertura' }, 'Frase de abertura'),
    el(
      'div',
      {},
      el('label', { class: 'rotulo', for: 'abertura-texto' }, 'O que o Ecoa fala quando você toca na abertura'),
      campo,
    ),
    el(
      'label',
      { class: 'interruptor' },
      'Começar com bom dia, boa tarde ou boa noite',
      el('input', { type: 'checkbox', name: 'saudacaoPorHorario', checked: abertura.saudacaoPorHorario }),
    ),
  );
}

function blocoFrases() {
  return el(
    'section',
    { class: 'ajustes-grupo', 'aria-labelledby': 'aj-frases' },
    el('h2', { id: 'aj-frases' }, 'Suas frases'),
    el(
      'p',
      { class: 'dica' },
      'O backup guarda frases, fixadas, histórico e ajustes num arquivo. Use para trocar de celular ou não perder nada.',
    ),
    el(
      'div',
      { class: 'botoes-linha' },
      el('button', { class: 'botao botao--secundario', type: 'button', id: 'exportar' }, icone('download-simple'), 'Exportar backup'),
      el('button', { class: 'botao botao--secundario', type: 'button', id: 'importar' }, icone('upload-simple'), 'Importar backup'),
    ),
    el('input', { type: 'file', id: 'arquivo-importar', accept: 'application/json,.json', hidden: true }),
    el(
      'button',
      { class: 'botao botao--secundario botao--largo', type: 'button', id: 'restaurar' },
      icone('arrow-counter-clockwise'),
      'Restaurar frases padrão',
    ),
  );
}

function blocoSobre() {
  return el(
    'section',
    { class: 'ajustes-grupo', 'aria-labelledby': 'aj-sobre' },
    el('h2', { id: 'aj-sobre' }, 'Sobre'),
    el(
      'p',
      { class: 'sobre' },
      'Ecoa, prancha digital de comunicação com voz. Projeto de Tecnologia Assistiva de Baixo Custo na UFMA. Depois do primeiro acesso, funciona sem internet.',
    ),
    el('button', { class: 'botao botao--secundario botao--largo', type: 'button', id: 'rever-boas-vindas' }, 'Rever as boas-vindas'),
  );
}

export function renderizarAjustes() {
  const dados = estado.obter();
  vista.replaceChildren(
    blocoAparencia(dados.ajustes),
    blocoVoz(dados.ajustes),
    blocoAbertura(dados.abertura),
    blocoFrases(),
    blocoSobre(),
  );
  vista.querySelector('#exportar').addEventListener('click', () => {
    exportar(estado.obter());
    avisar('Backup salvo na pasta de downloads.', { duracao: 3500 });
  });
  const arquivo = vista.querySelector('#arquivo-importar');
  vista.querySelector('#importar').addEventListener('click', () => arquivo.click());
  arquivo.addEventListener('change', importar);
  vista.querySelector('#restaurar').addEventListener('click', restaurar);
  vista.querySelector('#rever-boas-vindas').addEventListener('click', () => ganchos.reverBoasVindas());
  vista.addEventListener('click', aoClicarVoz);
}

function aoClicarVoz(e) {
  const botao = e.target.closest('#testar-voz');
  if (!botao) return;
  ganchos.falar('Olá! Esta é a voz do Ecoa. Assim eu vou falar por você.', botao);
}

async function importar(e) {
  const arquivo = e.target.files?.[0];
  e.target.value = '';
  if (!arquivo) return;
  try {
    const novos = await lerBackup(arquivo);
    const sim = await confirmar({
      titulo: 'Trocar tudo por este backup?',
      texto: `O arquivo tem ${novos.frases.length} frases. As frases e os ajustes de agora serão substituídos.`,
      confirmar: 'Importar',
    });
    if (!sim) return;
    estado.substituirTudo({ ...novos, boasVindasVistas: true });
    avisar('Backup importado.', { duracao: 3000 });
  } catch (erro) {
    avisar(erro.message || 'Não foi possível ler este arquivo.', { duracao: 6000 });
  }
}

async function restaurar() {
  const sim = await confirmar({
    titulo: 'Restaurar as frases padrão?',
    texto: 'As frases padrão apagadas voltam e as editadas voltam ao texto original. As frases que você criou continuam.',
    confirmar: 'Restaurar',
  });
  if (!sim) return;
  const total = estado.restaurarPadroes();
  avisar(total ? `${total} ${total === 1 ? 'frase restaurada' : 'frases restauradas'}.` : 'As frases padrão já estavam completas.', {
    duracao: 3500,
  });
}

function aoMudar(e) {
  const { name, value, checked, type } = e.target;
  switch (name) {
    case 'tema':
      estado.mudarAjuste('tema', value);
      vista.querySelector('#dica-destaque').textContent =
        value === 'contraste'
          ? 'No alto contraste a interface fica em preto e branco, então a cor de destaque não se aplica.'
          : 'A interface inteira se ajusta à cor, sempre com contraste de leitura garantido. O logo continua nas cores do Ecoa.';
      break;
    case 'corDestaque':
      if (value === 'livre') return;
      estado.mudarAjuste('corDestaque', value || null);
      break;
    case 'tamanhoTexto':
    case 'tamanhoBotoes':
      estado.mudarAjuste(name, Number(value));
      break;
    case 'vozURI':
      estado.mudarAjuste('vozURI', value || null);
      break;
    case 'agradecimento':
      estado.mudarAjuste('agradecimento', value);
      break;
    case 'saudacaoPorHorario':
      estado.atualizar((d) => (d.abertura.saudacaoPorHorario = checked), 'abertura');
      break;
    default:
      if (e.target.id === 'cor-livre' && corValida(value)) {
        vista.querySelector('input[name="corDestaque"][value="livre"]').checked = true;
        vista.querySelector('.amostra-livre .amostra-cor').style.background = value;
        estado.mudarAjuste('corDestaque', value.toLowerCase());
      }
      if (type === 'range') estado.mudarAjuste(name, Number(value));
  }
}

let temporizadorAbertura = 0;

function aoDigitar(e) {
  const { name, value, type } = e.target;
  if (type === 'range') {
    const saida = vista.querySelector(`#${name}-valor`);
    if (saida) saida.textContent = formatarFator(value);
    e.target.setAttribute('aria-valuetext', formatarFator(value));
    return;
  }
  if (name === 'abertura-texto') {
    clearTimeout(temporizadorAbertura);
    temporizadorAbertura = setTimeout(() => {
      const texto = value.trim();
      if (texto) estado.atualizar((d) => (d.abertura.texto = texto), 'abertura');
    }, 400);
  }
}
