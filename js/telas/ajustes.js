// Tela de Ajustes: seus dados, aparência, exibição, voz, toque e som, abertura, perfis e backup.
// Também: listas de lacuna, conversa e atendente, emergência e compartilhar frases.
//
// Como funciona: cada grupo é uma <section> desenhada do estado. Os eventos ficam na vista
// (delegação): change grava na hora, input grava com atraso curto (salvarDepois) para não
// redesenhar o app a cada letra, e click trata os botões. Nada aqui altera dados direto:
// tudo passa por estado.js, e o app.js reaplica tema, cor e voz pelo motivo 'ajustes'.
// Quem usa: app.js (rota #ajustes, com os ganchos para voz, ficha, pacotes e onboarding).

import * as estado from '../estado.js';
import * as voz from '../voz.js';
import { el, icone, avisar, confirmar } from '../interface.js';
import { DESTAQUES, corValida } from '../cor.js';
import { exportar, lerBackup, gravarFotosDoBackup, gravarFichaDoBackup } from '../armazenamento.js';
import { fichaPreenchida } from '../emergencia-dados.js';
import { reconhecimentoDisponivel } from './conversa.js';
import { leitorDeQrDisponivel } from './pacotes.js';
import { AGRADECIMENTOS } from '../frases-padrao.js';
import { vibracaoDisponivel, somDeFala } from '../retorno.js';
import { ESTILOS } from './frases.js';

let vista;
let ganchos;

/** Liga os eventos da tela uma vez só e redesenha o grupo de voz quando as vozes chegam. */
export function iniciarAjustes(g) {
  ganchos = g;
  vista = document.querySelector('#vista-ajustes');
  // Enter num campo de "nova opção" ou "nova lista" equivale a tocar no botão ao lado
  vista.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    const campo = e.target.closest('[id^="nova-opcao-"], #nova-lista, [id^="novo-"]');
    if (!campo) return;
    e.preventDefault();
    campo.parentElement.querySelector('button')?.click();
  });
  vista.addEventListener('change', aoMudar);
  vista.addEventListener('input', aoDigitar);
  vista.addEventListener('click', aoClicar);
  voz.aoMudarVozes(() => {
    if (!vista.hidden) renderizarVoz();
  });
  renderizarAjustes();
}

/** Grupo de opções em botões (rádio), com legenda para o leitor de tela. */
function segmentado(nome, legenda, opcoes, atual, { comIcones = false } = {}) {
  return el(
    'fieldset',
    { class: 'campo-ajuste' },
    el('legend', { class: 'rotulo' }, legenda),
    el(
      'div',
      { class: `segmentado${comIcones ? ' segmentado--icones' : ''}` },
      opcoes.map(([valor, rotulo, nomeIcone]) =>
        el(
          'label',
          {},
          el('input', { type: 'radio', name: nome, value: String(valor), checked: String(valor) === String(atual) }),
          nomeIcone ? icone(nomeIcone) : null,
          rotulo,
        ),
      ),
    ),
  );
}

/** 1.2 vira "1,2x", com vírgula, como se lê em português. */
function formatarFator(valor) {
  return `${Number(valor).toFixed(1).replace('.', ',')}x`;
}

/** Controle deslizante com o valor visível ao lado e aria-valuetext legível ("1,2x"). */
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

/** Interruptor: um checkbox nativo dentro do rótulo, estilizado como chave. */
function interruptor(nome, rotulo, ligado, extra = {}) {
  return el('label', { class: 'interruptor' }, rotulo, el('input', { type: 'checkbox', name: nome, checked: ligado, ...extra }));
}

/** Seção com título; o id grupo-* serve para o app.js rolar até ela (ex.: #grupo-voz). */
function grupo(id, titulo, ...conteudo) {
  return el('section', { class: 'ajustes-grupo', 'aria-labelledby': `aj-${id}`, id: `grupo-${id}` }, el('h2', { id: `aj-${id}` }, titulo), ...conteudo);
}

/* Seus dados: nome, curso, informações próprias, agradecimento e cartão de apresentação */
function blocoDados() {
  const d = estado.obter();
  const linhaVariavel = (v) => {
    const fixa = v.chave === 'nome' || v.chave === 'curso';
    const entrada = el('input', {
      class: 'campo',
      type: 'text',
      id: `var-${v.chave}`,
      maxlength: '120',
      dataset: { variavel: v.chave },
      autocomplete: v.chave === 'nome' ? 'given-name' : 'off',
    });
    entrada.value = v.valor;
    return el(
      'div',
      { class: 'linha-variavel' },
      el('label', { class: 'rotulo', for: `var-${v.chave}` }, v.rotulo),
      el(
        'div',
        { class: 'linha-variavel-campo' },
        entrada,
        fixa
          ? null
          : el('button', { class: 'botao-icone', type: 'button', 'aria-label': `Apagar ${v.rotulo}`, dataset: { apagarVariavel: v.chave } }, icone('trash')),
      ),
    );
  };
  return grupo(
    'dados',
    'Seus dados',
    el('p', { class: 'dica' }, 'Usados nas frases com informação sua, como "Meu nome é…", e no cartão de apresentação.'),
    ...d.variaveis.map(linhaVariavel),
    el(
      'div',
      { class: 'nova-informacao' },
      el('label', { class: 'rotulo', for: 'nova-informacao' }, 'Nova informação'),
      el(
        'div',
        { class: 'linha-variavel-campo' },
        el('input', { class: 'campo', id: 'nova-informacao', type: 'text', maxlength: '30', placeholder: 'Ex.: Matrícula' }),
        el('button', { class: 'botao botao--secundario', type: 'button', dataset: { criarVariavel: '1' } }, icone('plus'), 'Criar'),
      ),
    ),
    segmentado(
      'agradecimento',
      'Como você agradece',
      Object.entries(AGRADECIMENTOS).map(([chave, f]) => [chave, f.rotulo]),
      d.ajustes.agradecimento,
    ),
    el(
      'fieldset',
      { class: 'campo-ajuste' },
      el('legend', { class: 'rotulo' }, 'Cartão de apresentação'),
      interruptor('apresentacao-ativa', 'Mostrar no topo das frases', d.apresentacao.ativa),
      interruptor('apresentacao-nome', 'Com o nome', d.apresentacao.mostrarNome),
      interruptor('apresentacao-curso', 'Com o curso', d.apresentacao.mostrarCurso),
      el('p', { class: 'dica' }, 'O texto do cartão é a frase de abertura, mais abaixo.'),
    ),
  );
}

/** Tema, cor de destaque (prontas ou livre, pelo seletor de cor) e tamanhos de texto e botões. */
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

  return grupo(
    'aparencia',
    'Aparência',
    segmentado('tema', 'Tema', [['sistema', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro'], ['contraste', 'Alto contraste']], a.tema),
    el(
      'fieldset',
      { class: 'campo-ajuste' },
      el('legend', { class: 'rotulo' }, 'Cor de destaque'),
      el('div', { class: 'amostras' }, amostras),
      el('p', { class: 'dica', id: 'dica-destaque' }, dicaDestaque(a.tema)),
    ),
    segmentado('tamanhoTexto', 'Tamanho do texto', [[1, 'Normal'], [1.2, 'Grande'], [1.4, 'Enorme']], a.tamanhoTexto),
    segmentado('tamanhoBotoes', 'Tamanho dos botões', [[1, 'Normal'], [1.2, 'Grande']], a.tamanhoBotoes),
  );
}

/** Explica por que a cor de destaque não vale no alto contraste. */
function dicaDestaque(tema) {
  return tema === 'contraste'
    ? 'No alto contraste a interface fica em preto e branco, então a cor de destaque não se aplica.'
    : 'A interface inteira se ajusta à cor, sempre com contraste de leitura garantido. O logo continua nas cores do Ecoa.';
}

/** Estilo de exibição global, mão dominante e tela de partida. */
function blocoExibicao(a) {
  return grupo(
    'exibicao',
    'Exibição',
    segmentado('estiloExibicao', 'Como mostrar as frases', ESTILOS.map((s) => [s.id, s.nome, s.icone]), a.estiloExibicao, { comIcones: true }),
    el('p', { class: 'dica' }, 'Vale para todos os contextos. Para mudar só um, use o botão Exibição ao lado dos contextos.'),
    segmentado('mao', 'Mão que segura o celular', [['destro', 'Direita'], ['canhoto', 'Esquerda'], ['centro', 'Tanto faz']], a.mao),
    el('p', { class: 'dica' }, 'Com direita ou esquerda, Escrever e Palco descem para a doca, do lado do polegar.'),
    segmentado('modoComunicacao', 'O app abre em', [['tocar', 'Frases'], ['digitar', 'Escrever'], ['ambos', 'Frases com campo']], a.modoComunicacao),
  );
}

/** Grupo Voz: o conteúdo é redesenhado sozinho quando a lista de vozes muda. */
function blocoVoz(a) {
  return grupo('voz', 'Voz', el('div', { id: 'voz-conteudo', style: 'display:grid;gap:var(--e5)' }, conteudoVoz(a)));
}

/** Aviso de falta de voz pt-BR (com dica para o sistema), seletor de voz, velocidade, tom e teste. */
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
  const perfil = estado.perfilAtivo();
  if (perfil.voz) {
    partes.push(el('p', { class: 'alerta' }, icone('user-circle'), `O perfil ${perfil.nome} usa voz própria. Esta é a voz padrão dos outros perfis.`));
  }
  if (situacao.suportada) {
    const vozes = voz.listarVozes();
    partes.push(
      el(
        'div',
        {},
        el('label', { class: 'rotulo', for: 'vozURI' }, 'Voz padrão'),
        el(
          'select',
          { class: 'campo', id: 'vozURI', name: 'vozURI', disabled: !vozes.length },
          el('option', { value: '' }, vozes.length ? 'Automática (melhor voz em português)' : 'Nenhuma voz encontrada'),
          vozes.map((v) => el('option', { value: v.voiceURI, selected: v.voiceURI === a.vozURI }, `${v.name} (${v.lang})`)),
        ),
      ),
    );
    partes.push(faixa('velocidade', 'Velocidade', 0.5, 1.8, 0.1, a.velocidade));
    partes.push(faixa('tom', 'Tom', 0.5, 1.5, 0.1, a.tom));
    partes.push(el('button', { class: 'botao botao--secundario botao--largo falavel', type: 'button', id: 'testar-voz' }, icone('speaker-high'), 'Testar a voz'));
  }
  return partes;
}

function renderizarVoz() {
  const alvo = vista.querySelector('#voz-conteudo');
  if (alvo) alvo.replaceChildren(...conteudoVoz(estado.obter().ajustes));
}

/** Vibração (só se o aparelho permite) e som de início da fala, com botão para ouvir. */
function blocoToqueESom(a) {
  const temVibracao = vibracaoDisponivel();
  return grupo(
    'toque',
    'Toque e som',
    temVibracao
      ? interruptor('vibracao', 'Vibrar de leve ao tocar', a.vibracao)
      : el('p', { class: 'dica' }, 'Este aparelho não permite vibração pelo navegador (o iPhone não permite). O eco na tela continua mostrando cada toque.'),
    interruptor('som', 'Som curto quando o Ecoa começa a falar', a.som),
    el('button', { class: 'botao botao--secundario botao--largo', type: 'button', id: 'ouvir-som' }, icone('music-notes'), 'Ouvir o som'),
    el('p', { class: 'dica' }, 'No iPhone, o som respeita a chave de silencioso.'),
  );
}

/** Frase de abertura do topo das frases e a saudação pelo horário. */
function blocoAbertura(abertura) {
  const campo = el('textarea', { class: 'campo', id: 'abertura-texto', name: 'abertura-texto', rows: '3', maxlength: '300' });
  campo.value = abertura.texto;
  return grupo(
    'abertura',
    'Frase de abertura',
    el('div', {}, el('label', { class: 'rotulo', for: 'abertura-texto' }, 'O que o Ecoa fala quando você toca no topo das frases'), campo),
    interruptor('saudacaoPorHorario', 'Começar com bom dia, boa tarde ou boa noite', abertura.saudacaoPorHorario),
  );
}

/* Listas de opções das lacunas ("Onde fica ___?") */

// Quais listas estão abertas, para continuarem abertas depois de redesenhar
const listasAbertas = new Set();

/** Cada lista vira um <details> com nome, opções editáveis, nova opção e apagar. */
function blocoListas() {
  const { listas } = estado.obter();
  const itemLista = (l) => {
    const usos = estado.frasesComLista(l.id).length;
    const detalhes = el(
      'details',
      { class: 'lista-opcoes', open: listasAbertas.has(l.id), dataset: { lista: l.id } },
      el(
        'summary',
        {},
        icone(l.icone),
        el('span', {}, l.nome),
        el('span', { class: 'dica' }, `${l.opcoes.length} ${l.opcoes.length === 1 ? 'opção' : 'opções'}`),
      ),
      el(
        'div',
        { class: 'lista-opcoes-corpo' },
        el('label', { class: 'rotulo', for: `lista-nome-${l.id}` }, 'Nome da lista'),
        el('input', { class: 'campo', id: `lista-nome-${l.id}`, type: 'text', maxlength: '30', value: l.nome, dataset: { renomearLista: l.id } }),
        el('p', { class: 'rotulo', style: 'margin: var(--e2) 0 0' }, 'Opções'),
        ...l.opcoes.map((o) =>
          el(
            'div',
            { class: 'linha-variavel-campo' },
            el('input', {
              class: 'campo',
              type: 'text',
              maxlength: '60',
              value: o.texto,
              'aria-label': `Opção: ${o.texto}`,
              dataset: { editarOpcao: o.id, lista: l.id },
            }),
            el(
              'button',
              { class: 'botao-icone', type: 'button', 'aria-label': `Tirar a opção ${o.texto}`, dataset: { removerOpcao: o.id, lista: l.id } },
              icone('trash'),
            ),
          ),
        ),
        el(
          'div',
          { class: 'linha-variavel-campo' },
          el('input', { class: 'campo', type: 'text', maxlength: '60', placeholder: 'Nova opção', 'aria-label': `Nova opção em ${l.nome}`, id: `nova-opcao-${l.id}` }),
          el('button', { class: 'botao botao--secundario', type: 'button', dataset: { adicionarOpcao: l.id } }, icone('plus'), 'Pôr'),
        ),
        el(
          'button',
          { class: 'botao botao--perigo botao--largo', type: 'button', dataset: { apagarLista: l.id, usos: String(usos) } },
          icone('trash'),
          'Apagar lista',
        ),
      ),
    );
    detalhes.addEventListener('toggle', () => (detalhes.open ? listasAbertas.add(l.id) : listasAbertas.delete(l.id)));
    return detalhes;
  };
  return grupo(
    'listas',
    'Listas de opções',
    el('p', { class: 'dica' }, 'São as escolhas das frases com lacuna, como "Onde fica ___?". Para usar uma lista, toque em Lacuna ao editar uma frase.'),
    ...listas.map(itemLista),
    el(
      'div',
      {},
      el('label', { class: 'rotulo', for: 'nova-lista' }, 'Nova lista'),
      el(
        'div',
        { class: 'linha-variavel-campo' },
        el('input', { class: 'campo', id: 'nova-lista', type: 'text', maxlength: '30', placeholder: 'Ex.: Salas do bloco' }),
        el('button', { class: 'botao botao--secundario', type: 'button', dataset: { criarLista: '1' } }, icone('plus'), 'Criar'),
      ),
    ),
  );
}

/** Redesenha os Ajustes mantendo a rolagem (as listas mudam de altura ao editar). */
function redesenharMantendoPosicao(focoSeletor) {
  const conteudo = document.querySelector('#conteudo');
  const rolagem = conteudo.scrollTop;
  renderizarAjustes();
  conteudo.scrollTop = rolagem;
  if (focoSeletor) vista.querySelector(focoSeletor)?.focus({ preventScroll: true });
}

/* Lista de textos editáveis (frases de emergência, respostas do atendente) */
function blocoTextos(campo, rotuloItem) {
  const itens = estado.obter()[campo];
  return el(
    'div',
    { class: 'textos-editaveis', dataset: { textos: campo } },
    ...itens.map((item, i) =>
      el(
        'div',
        { class: 'linha-variavel-campo' },
        el('input', { class: 'campo', type: 'text', maxlength: '120', value: item.texto, 'aria-label': `${rotuloItem} ${i + 1}`, dataset: { textoDe: campo } }),
        el('button', { class: 'botao-icone', type: 'button', 'aria-label': `Tirar: ${item.texto}`, dataset: { tirarTexto: campo, indice: String(i) } }, icone('trash')),
      ),
    ),
    el(
      'div',
      { class: 'linha-variavel-campo' },
      el('input', { class: 'campo', type: 'text', maxlength: '120', placeholder: 'Nova', 'aria-label': `Novo item: ${rotuloItem}`, id: `novo-${campo}` }),
      el('button', { class: 'botao botao--secundario', type: 'button', dataset: { porTexto: campo } }, icone('plus'), 'Pôr'),
    ),
  );
}

/** Lê os campos da tela na ordem, para gravar a lista inteira de uma vez (definirTextos). */
function textosAtuais(campo) {
  return [...vista.querySelectorAll(`[data-texto-de="${campo}"]`)].map((c) => c.value);
}

/** Ficha de emergência (só no aparelho) e frases da tela de emergência. */
function blocoEmergencia() {
  const temFicha = fichaPreenchida();
  return grupo(
    'emergencia',
    'Emergência',
    el('p', { class: 'dica' }, 'O botão da sirene, no alto da tela, abre a emergência: toque e confirme, ou segure por 1 segundo.'),
    el(
      'button',
      { class: 'botao botao--secundario botao--largo', type: 'button', id: 'editar-ficha' },
      icone('identification-badge'),
      temFicha ? 'Editar minha ficha de emergência' : 'Preencher minha ficha de emergência',
    ),
    el('p', { class: 'dica' }, 'A ficha fica só neste aparelho. Ela nunca vai em pacotes de frases e só entra no backup se você marcar abaixo, em Suas frases.'),
    el('p', { class: 'rotulo', style: 'margin:0' }, 'Frases da tela de emergência'),
    blocoTextos('frasesEmergencia', 'Frase de emergência'),
  );
}

/** Respostas prontas do atendente, microfone da conversa (se o navegador tem) e linha de apoio. */
function blocoConversa(a) {
  return grupo(
    'conversa',
    'Conversa e atendente',
    el('p', { class: 'dica' }, 'Na conversa, a tela se divide: a parte de cima fica virada para o atendente, que responde tocando.'),
    el('p', { class: 'rotulo', style: 'margin:0' }, 'Respostas prontas do atendente'),
    blocoTextos('respostasAtendente', 'Resposta do atendente'),
    reconhecimentoDisponivel()
      ? interruptor('reconhecimentoVoz', 'Microfone para ouvir o atendente (precisa de internet)', a.reconhecimentoVoz)
      : el('p', { class: 'dica' }, 'Este navegador não tem reconhecimento de voz. O atendente responde tocando ou digitando.'),
    el('div', {}, el('label', { class: 'rotulo', for: 'linha-apoio' }, 'Linha de apoio do "Mostrar ao atendente"'), (() => {
      const campo = el('textarea', { class: 'campo', id: 'linha-apoio', name: 'linha-apoio', rows: '2', maxlength: '200' });
      campo.value = a.linhaApoio;
      return campo;
    })()),
  );
}

/** Compartilhar por QR, link ou arquivo; ler QR com a câmera só aparece se o navegador consegue. */
function blocoCompartilhar() {
  return grupo(
    'compartilhar',
    'Compartilhar frases',
    el('p', { class: 'dica' }, 'Mande um contexto, as fixadas de um perfil ou frases escolhidas para outra pessoa, por QR, link ou arquivo. Só vão as frases: nunca fotos nem seus dados.'),
    el('button', { class: 'botao botao--secundario botao--largo', type: 'button', id: 'compartilhar-frases' }, icone('upload-simple'), 'Compartilhar frases'),
    el('button', { class: 'botao botao--secundario botao--largo', type: 'button', id: 'abrir-pacote' }, icone('download-simple'), 'Abrir pacote (arquivo)'),
    el('input', { type: 'file', id: 'arquivo-pacote', accept: 'application/json,.json', hidden: true }),
    leitorDeQrDisponivel()
      ? el('button', { class: 'botao botao--secundario botao--largo', type: 'button', id: 'ler-qr' }, icone('camera'), 'Ler QR de um pacote')
      : el('p', { class: 'dica' }, 'Para abrir um pacote por QR, aponte a câmera do celular para o código: o link abre o Ecoa.'),
  );
}

function blocoPerfis() {
  const { perfis } = estado.obter();
  return grupo(
    'perfis',
    'Perfis',
    el('p', { class: 'dica' }, `${perfis.length} ${perfis.length === 1 ? 'perfil' : 'perfis'}. Em uso: ${estado.perfilAtivo().nome}.`),
    el('a', { class: 'botao botao--secundario botao--largo', href: '#perfis' }, icone('user-circle'), 'Gerenciar perfis'),
  );
}

/** Backup (exportar e importar), opção de incluir a ficha e restaurar as frases padrão. */
function blocoFrases() {
  return grupo(
    'frases',
    'Suas frases',
    el('p', { class: 'dica' }, 'O backup guarda frases, fotos, perfis, histórico e ajustes num arquivo. Use para trocar de celular ou não perder nada.'),
    el(
      'div',
      { class: 'botoes-linha' },
      el('button', { class: 'botao botao--secundario', type: 'button', id: 'exportar' }, icone('download-simple'), 'Exportar backup'),
      el('button', { class: 'botao botao--secundario', type: 'button', id: 'importar' }, icone('upload-simple'), 'Importar backup'),
    ),
    el(
      'label',
      { class: 'interruptor' },
      'Incluir minha ficha de emergência no backup',
      el('input', { type: 'checkbox', id: 'incluir-ficha', disabled: !fichaPreenchida() }),
    ),
    el('input', { type: 'file', id: 'arquivo-importar', accept: 'application/json,.json', hidden: true }),
    el('button', { class: 'botao botao--secundario botao--largo', type: 'button', id: 'restaurar' }, icone('arrow-counter-clockwise'), 'Restaurar frases padrão'),
  );
}

function blocoSobre() {
  return grupo(
    'sobre',
    'Sobre',
    el(
      'p',
      { class: 'sobre' },
      'Ecoa, prancha digital de comunicação com voz. Projeto de Tecnologia Assistiva de Baixo Custo na UFMA. Depois do primeiro acesso, funciona sem internet.',
    ),
    el('button', { class: 'botao botao--secundario botao--largo', type: 'button', id: 'refazer-onboarding' }, 'Refazer a configuração inicial'),
  );
}

/** Redesenha todos os grupos. Chamado ao entrar na rota e quando um backup troca tudo. */
export function renderizarAjustes() {
  if (!vista) return;
  const dados = estado.obter();
  vista.replaceChildren(
    blocoDados(),
    blocoAparencia(dados.ajustes),
    blocoExibicao(dados.ajustes),
    blocoVoz(dados.ajustes),
    blocoToqueESom(dados.ajustes),
    blocoAbertura(dados.abertura),
    blocoListas(),
    blocoConversa(dados.ajustes),
    blocoEmergencia(),
    blocoPerfis(),
    blocoCompartilhar(),
    blocoFrases(),
    blocoSobre(),
  );
  vista.querySelector('#arquivo-importar').addEventListener('change', importar);
  vista.querySelector('#arquivo-pacote').addEventListener('change', (e) => {
    const arquivo = e.target.files?.[0];
    e.target.value = '';
    if (arquivo) ganchos.abrirArquivoDePacote(arquivo);
  });
}

/** Botões da tela: pelo id (ações únicas) ou pelos data-* (itens de listas e textos). */
async function aoClicar(e) {
  const alvo = e.target.closest('button');
  if (!alvo) return;
  switch (alvo.id) {
    case 'testar-voz':
      ganchos.falar('Olá! Esta é a voz do Ecoa. Assim eu vou falar por você.', alvo);
      return;
    case 'ouvir-som':
      somDeFala(true);
      return;
    case 'exportar':
      await exportar(estado.obter(), { incluirFicha: vista.querySelector('#incluir-ficha')?.checked });
      avisar('Backup salvo na pasta de downloads.', { duracao: 3500 });
      return;
    case 'importar':
      vista.querySelector('#arquivo-importar').click();
      return;
    case 'restaurar':
      restaurar();
      return;
    case 'refazer-onboarding':
      ganchos.refazerOnboarding();
      return;
    case 'compartilhar-frases':
      ganchos.abrirCompartilhar();
      return;
    case 'abrir-pacote':
      vista.querySelector('#arquivo-pacote').click();
      return;
    case 'ler-qr':
      ganchos.lerQrComCamera();
      return;
    case 'editar-ficha':
      ganchos.editarFicha({ aoSalvar: () => redesenharMantendoPosicao('#editar-ficha') });
      return;
  }
  if (alvo.dataset.porTexto) {
    const campo = alvo.dataset.porTexto;
    const novo = vista.querySelector(`#novo-${campo}`);
    if (!novo.value.trim()) {
      novo.focus();
      return;
    }
    estado.definirTextos(campo, [...textosAtuais(campo), novo.value]);
    redesenharMantendoPosicao(`#novo-${campo}`);
    return;
  }
  if (alvo.dataset.tirarTexto) {
    const campo = alvo.dataset.tirarTexto;
    const textos = textosAtuais(campo);
    if (textos.length <= 1) {
      avisar('Deixe pelo menos uma.', { duracao: 2500 });
      return;
    }
    textos.splice(Number(alvo.dataset.indice), 1);
    estado.definirTextos(campo, textos);
    redesenharMantendoPosicao(`#novo-${campo}`);
    return;
  }
  if (alvo.dataset.adicionarOpcao) {
    const id = alvo.dataset.adicionarOpcao;
    const campo = vista.querySelector(`#nova-opcao-${CSS.escape(id)}`);
    if (!campo.value.trim()) {
      campo.focus();
      return;
    }
    estado.adicionarOpcao(id, campo.value);
    redesenharMantendoPosicao(`#nova-opcao-${CSS.escape(id)}`);
    return;
  }
  if (alvo.dataset.removerOpcao) {
    estado.removerOpcao(alvo.dataset.lista, alvo.dataset.removerOpcao);
    redesenharMantendoPosicao(`#nova-opcao-${CSS.escape(alvo.dataset.lista)}`);
    return;
  }
  if (alvo.dataset.criarLista) {
    const campo = vista.querySelector('#nova-lista');
    if (!campo.value.trim()) {
      campo.focus();
      return;
    }
    const id = estado.criarLista(campo.value);
    listasAbertas.add(id);
    redesenharMantendoPosicao(`#nova-opcao-${CSS.escape(id)}`);
    return;
  }
  if (alvo.dataset.apagarLista) {
    const id = alvo.dataset.apagarLista;
    const usos = Number(alvo.dataset.usos);
    const sim = await confirmar({
      titulo: `Apagar a lista "${estado.listaPorId(id)?.nome}"?`,
      texto: usos
        ? `${usos} ${usos === 1 ? 'frase usa' : 'frases usam'} esta lista. Nelas, a lacuna passa a pedir que você digite a opção.`
        : 'Nenhuma frase usa esta lista.',
      confirmar: 'Apagar',
      perigo: true,
    });
    if (sim) {
      estado.apagarLista(id);
      redesenharMantendoPosicao();
    }
    return;
  }
  if (alvo.dataset.apagarVariavel) {
    const chave = alvo.dataset.apagarVariavel;
    const rotulo = estado.obter().variaveis.find((v) => v.chave === chave)?.rotulo ?? chave;
    const sim = await confirmar({
      titulo: `Apagar "${rotulo}"?`,
      texto: 'Frases que usam esta informação passam a ser faladas sem ela.',
      confirmar: 'Apagar',
      perigo: true,
    });
    if (sim) {
      estado.apagarVariavel(chave);
      renderizarAjustes();
    }
    return;
  }
  if (alvo.dataset.criarVariavel) {
    const campo = vista.querySelector('#nova-informacao');
    if (!campo.value.trim()) {
      campo.focus();
      return;
    }
    const chave = estado.criarVariavel(campo.value);
    renderizarAjustes();
    vista.querySelector(`#var-${CSS.escape(chave)}`)?.focus();
    avisar('Informação criada. Preencha o valor e use nas frases pelo editor.', { duracao: 4000 });
  }
}

/**
 * Importar backup: lê e valida o arquivo, mostra o que tem e só troca tudo depois de confirmar.
 * Fotos vão para o IndexedDB e a ficha (se veio) para a chave própria dela.
 */
async function importar(e) {
  const arquivo = e.target.files?.[0];
  e.target.value = '';
  if (!arquivo) return;
  try {
    const { dados: novos, fotos, ficha } = await lerBackup(arquivo);
    const totalFotos = Object.keys(fotos).length;
    const sim = await confirmar({
      titulo: 'Trocar tudo por este backup?',
      texto: `O arquivo tem ${novos.frases.length} frases${totalFotos ? ` e ${totalFotos} fotos` : ''}${ficha ? ' e uma ficha de emergência' : ''}. As frases e os ajustes de agora serão substituídos.`,
      confirmar: 'Importar',
    });
    if (!sim) return;
    await gravarFotosDoBackup(fotos);
    gravarFichaDoBackup(ficha);
    estado.substituirTudo({ ...novos, onboardingFeito: true });
    avisar('Backup importado.', { duracao: 3000 });
  } catch (erro) {
    avisar(erro.message || 'Não foi possível ler este arquivo.', { duracao: 6000 });
  }
}

/** Restaurar as frases padrão, depois de confirmar. As criadas pela pessoa ficam. */
async function restaurar() {
  const sim = await confirmar({
    titulo: 'Restaurar as frases padrão?',
    texto: 'As frases padrão apagadas voltam e as editadas voltam ao texto original. As frases que você criou continuam.',
    confirmar: 'Restaurar',
  });
  if (!sim) return;
  const total = estado.restaurarPadroes();
  avisar(total ? `${total} ${total === 1 ? 'frase restaurada' : 'frases restauradas'}.` : 'As frases padrão já estavam completas.', { duracao: 3500 });
}

/** Mudanças que valem na hora (rádios, interruptores, seletores e faixas). */
function aoMudar(e) {
  const { name, value, checked, type } = e.target;
  switch (name) {
    case 'tema':
      estado.mudarAjuste('tema', value);
      vista.querySelector('#dica-destaque').textContent = dicaDestaque(value);
      return;
    case 'corDestaque':
      if (value !== 'livre') estado.mudarAjuste('corDestaque', value || null);
      return;
    case 'tamanhoTexto':
    case 'tamanhoBotoes':
      estado.mudarAjuste(name, Number(value));
      return;
    case 'vozURI':
      estado.mudarAjuste('vozURI', value || null);
      return;
    case 'agradecimento':
    case 'mao':
    case 'modoComunicacao':
      estado.mudarAjuste(name, value);
      return;
    case 'estiloExibicao':
      estado.definirEstilo(null, value);
      return;
    case 'reconhecimentoVoz':
    case 'vibracao':
    case 'som':
      estado.mudarAjuste(name, checked);
      return;
    case 'saudacaoPorHorario':
      estado.atualizar((d) => (d.abertura.saudacaoPorHorario = checked), 'abertura');
      return;
    case 'apresentacao-ativa':
      if (checked && !estado.valorVariavel('nome') && !estado.valorVariavel('curso')) {
        avisar('Preencha pelo menos o nome ou o curso para o cartão ter o que mostrar.', { duracao: 4500 });
      }
      estado.atualizar((d) => (d.apresentacao.ativa = checked), 'abertura');
      return;
    case 'apresentacao-nome':
      estado.atualizar((d) => (d.apresentacao.mostrarNome = checked), 'abertura');
      return;
    case 'apresentacao-curso':
      estado.atualizar((d) => (d.apresentacao.mostrarCurso = checked), 'abertura');
      return;
  }
  if (e.target.dataset.textoDe) {
    const campo = e.target.dataset.textoDe;
    estado.definirTextos(campo, textosAtuais(campo));
    return;
  }
  if (e.target.dataset.renomearLista) {
    estado.renomearLista(e.target.dataset.renomearLista, value);
    return;
  }
  if (e.target.dataset.editarOpcao) {
    if (value.trim()) estado.editarOpcao(e.target.dataset.lista, e.target.dataset.editarOpcao, value);
    return;
  }
  if (e.target.id === 'cor-livre' && corValida(value)) {
    vista.querySelector('input[name="corDestaque"][value="livre"]').checked = true;
    vista.querySelector('.amostra-livre .amostra-cor').style.background = value;
    estado.mudarAjuste('corDestaque', value.toLowerCase());
    return;
  }
  if (type === 'range') estado.mudarAjuste(name, Number(value));
}

// Um temporizador por campo: trocar de campo no meio da digitação não perde o que foi digitado
const temporizadores = new Map();

/** Grava depois de 400 ms sem digitar. */
function salvarDepois(campo, acao) {
  clearTimeout(temporizadores.get(campo));
  temporizadores.set(campo, setTimeout(acao, 400));
}

/** Campos de texto: atualizam o valor mostrado das faixas e gravam com atraso. */
function aoDigitar(e) {
  const { name, value, type } = e.target;
  if (type === 'range') {
    const saida = vista.querySelector(`#${name}-valor`);
    if (saida) saida.textContent = formatarFator(value);
    e.target.setAttribute('aria-valuetext', formatarFator(value));
    return;
  }
  if (name === 'linha-apoio') {
    salvarDepois(name, () => value.trim() && estado.mudarAjuste('linhaApoio', value.trim()));
    return;
  }
  if (name === 'abertura-texto') {
    salvarDepois(name, () => {
      const texto = value.trim();
      if (texto) estado.atualizar((d) => (d.abertura.texto = texto), 'abertura');
    });
  } else if (e.target.dataset.variavel) {
    const chave = e.target.dataset.variavel;
    salvarDepois(`var-${chave}`, () => estado.definirVariavel(chave, value));
  }
}
