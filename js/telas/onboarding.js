// Onboarding que monta o app: seis passos curtos, todos puláveis e editáveis depois nos Ajustes.
// Passos: 1 boas-vindas (logo completo), 2 sobre você ({nome}, {curso}, agradecimento),
// 3 jeito de se comunicar (define a tela de partida), 4 lugares (ordem dos contextos e fixadas),
// 5 aparência e voz (aplicadas ao vivo), 6 resumo com miniatura do app e cartão de apresentação.
// As respostas ficam num rascunho (r) e só são gravadas em finalizar(), exceto a aparência.
// Também serve para "Refazer o onboarding" nos Ajustes: aí não mexe nas fixadas.
// Quem usa: app.js (abre no primeiro uso e avisa o fim com aoTerminar, que leva à tela de partida).

import * as estado from '../estado.js';
import * as voz from '../voz.js';
import { el, icone } from '../interface.js';
import { montarLogo } from '../marca.js';
import { entrarVista } from '../animacoes.js';
import { AGRADECIMENTOS, FIXADAS_PADRAO } from '../frases-padrao.js';

// Lugares do passo 4: cada um traz uma frase que entra nas fixadas do perfil geral
const LUGARES = [
  { id: 'secretaria', nome: 'Secretaria', icone: 'identification-card', fixada: 'p-secretaria-4' },
  { id: 'biblioteca', nome: 'Biblioteca', icone: 'books', fixada: 'p-biblioteca-1' },
  { id: 'ru', nome: 'RU', icone: 'fork-knife', fixada: 'p-ru-1' },
  { id: 'social', nome: 'Com colegas', icone: 'chats-circle', fixada: 'p-social-2' },
];

// Jeitos de se comunicar do passo 3 (ajustes.modoComunicacao)
const MODOS = [
  { id: 'tocar', nome: 'Tocar em frases prontas', icone: 'hand-tap', dica: 'O app abre nas frases.' },
  { id: 'digitar', nome: 'Digitar o que quero dizer', icone: 'keyboard', dica: 'O app abre no Escrever, com suas frases fixadas como atalho.' },
  { id: 'ambos', nome: 'Os dois', icone: 'chats-circle', dica: 'O app abre nas frases, com um campo para digitar no topo.' },
];

const TOTAL = 6;
let caixa;
let ganchos;
let passo = 1;
let refazendo = false;
let r; // respostas em andamento
let originais; // valores antes do onboarding, para o Pular de cada passo

/** Guarda os ganchos (falar e aoTerminar). Chamado uma vez pelo app.js. */
export function iniciarOnboarding(g) {
  ganchos = g;
  caixa = document.querySelector('#onboarding');
}

/** O app.js usa para não mostrar a barra de fala nem avisos de voz por cima do onboarding. */
export function onboardingAberto() {
  return Boolean(caixa && !caixa.hidden);
}

/** Valores atuais, para começar o rascunho (e para o Pular de cada passo voltar a eles). */
function lerAtuais() {
  const d = estado.obter();
  return {
    nome: estado.valorVariavel('nome'),
    curso: estado.valorVariavel('curso'),
    agradecimento: d.ajustes.agradecimento,
    modo: d.ajustes.modoComunicacao,
    lugares: new Set(refazendo ? d.categorias.slice(0, 2).map((c) => c.id).filter((id) => LUGARES.some((l) => l.id === id)) : []),
    outroLugar: '',
    tema: d.ajustes.tema,
    tamanhoTexto: d.ajustes.tamanhoTexto,
    vozURI: d.ajustes.vozURI,
    velocidade: d.ajustes.velocidade,
    apresentacao: d.apresentacao.ativa || !refazendo,
  };
}

/** Abre o onboarding por cima do app (que fica inert). refazendo: veio dos Ajustes. */
export function mostrarOnboarding({ refazendo: refazer = false } = {}) {
  refazendo = refazer;
  r = lerAtuais();
  originais = { ...r, lugares: new Set(r.lugares) };
  passo = 1;
  caixa.hidden = false;
  document.querySelector('#app').inert = true;
  voz.carregarVozes().then(() => passo === 5 && desenhar());
  desenhar();
}

/* Partes comuns */

/** Grupo de opções em botões (rádio), com legenda para o leitor de tela. */
function segmentado(nome, legenda, opcoes, atual, aoMudar) {
  const fs = el(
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
  fs.addEventListener('change', (e) => aoMudar(e.target.value));
  return fs;
}

function campoTexto(id, rotulo, valor, atributos, aoMudar) {
  const entrada = el('input', { class: 'campo', id, type: 'text', maxlength: '80', ...atributos });
  entrada.value = valor;
  entrada.addEventListener('input', () => aoMudar(entrada.value));
  return el('div', {}, el('label', { class: 'rotulo', for: id }, rotulo), entrada);
}

/** Topo dos passos: voltar, barra de progresso (só visual) e Pular. O passo atual vai em texto oculto. */
function topo() {
  const segmentos = Array.from({ length: TOTAL }, (_, i) => el('span', { class: `ob-segmento${i < passo ? ' ob-segmento--feito' : ''}` }));
  return el(
    'div',
    { class: 'ob-topo' },
    passo > 1
      ? el('button', { class: 'botao-icone', type: 'button', 'aria-label': 'Voltar ao passo anterior', onclick: () => irPara(passo - 1) }, icone('arrow-left'))
      : el('span', { class: 'ob-espaco' }),
    el('div', { class: 'ob-progresso', 'aria-hidden': 'true' }, segmentos),
    el('p', { class: 'visualmente-oculto' }, `Passo ${passo} de ${TOTAL}`),
    passo > 1 && passo < TOTAL
      ? el('button', { class: 'botao ob-pular', type: 'button', onclick: pularPasso }, 'Pular')
      : el('span', { class: 'ob-espaco' }),
  );
}

function titulo(texto) {
  return el('h1', { id: 'ob-titulo', tabindex: '-1' }, texto);
}

function rodape(rotulo, acao, extra) {
  return el(
    'div',
    { class: 'ob-rodape' },
    extra,
    el('button', { class: 'botao botao--principal botao--largo', type: 'button', onclick: acao }, rotulo, icone('arrow-right')),
  );
}

function irPara(n) {
  passo = Math.min(TOTAL, Math.max(1, n));
  desenhar();
}

/** Pular devolve o passo aos valores de antes e segue. */
function pularPasso() {
  if (passo === 2) Object.assign(r, { nome: originais.nome, curso: originais.curso, agradecimento: originais.agradecimento });
  if (passo === 3) r.modo = originais.modo;
  if (passo === 4) Object.assign(r, { lugares: new Set(originais.lugares), outroLugar: '' });
  if (passo === 5) {
    Object.assign(r, { tema: originais.tema, tamanhoTexto: originais.tamanhoTexto, vozURI: originais.vozURI, velocidade: originais.velocidade });
    aplicarAparenciaAoVivo();
  }
  irPara(passo + 1);
}

/** Tema, texto e voz valem na hora: o app inteiro é a prévia. */
function aplicarAparenciaAoVivo() {
  estado.atualizar((d) => {
    d.ajustes.tema = r.tema;
    d.ajustes.tamanhoTexto = r.tamanhoTexto;
    d.ajustes.vozURI = r.vozURI;
    d.ajustes.velocidade = r.velocidade;
  }, 'ajustes');
}

/* Passos */

function passoComeco() {
  const logo = el('span', { class: 'logo' });
  montarLogo(logo, 'assets/brand/svg/ecoa-logo-completo.svg');
  return [
    el(
      'div',
      { class: 'ob-passo ob-passo--comeco' },
      logo,
      el('h1', { id: 'ob-titulo', tabindex: '-1' }, el('span', {}, refazendo ? 'Vamos ajustar' : 'Vamos montar'), el('span', {}, 'o seu Ecoa.')),
      el(
        'p',
        { class: 'ob-texto' },
        'São quatro perguntas rápidas. Dá para pular qualquer uma e mudar tudo depois nos Ajustes.',
      ),
    ),
    el(
      'div',
      { class: 'ob-rodape' },
      el(
        'button',
        { class: 'botao botao--secundario botao--largo', type: 'button', onclick: () => finalizar({ pulouTudo: true }) },
        refazendo ? 'Deixar como está' : 'Pular e usar o padrão',
      ),
      el('button', { class: 'botao botao--principal botao--largo', type: 'button', onclick: () => irPara(2) }, 'Começar', icone('arrow-right')),
    ),
  ];
}

function passoSobreVoce() {
  return [
    el(
      'div',
      { class: 'ob-passo' },
      titulo('Sobre você'),
      el('p', { class: 'ob-texto' }, 'Opcional. Com isso o Ecoa pode te apresentar e preencher frases como "Meu nome é…".'),
      campoTexto('ob-nome', 'Seu nome', r.nome, { autocomplete: 'given-name', autocapitalize: 'words' }, (v) => (r.nome = v)),
      campoTexto('ob-curso', 'Seu curso', r.curso, { autocomplete: 'off', autocapitalize: 'words', placeholder: 'Ex.: Ciência da Computação' }, (v) => (r.curso = v)),
      segmentado(
        'ob-agradecimento',
        'Como você agradece',
        Object.entries(AGRADECIMENTOS).map(([chave, f]) => [chave, f.rotulo]),
        r.agradecimento,
        (v) => (r.agradecimento = v),
      ),
      el('p', { class: 'dica' }, 'É o que o botão de agradecer mostra e fala.'),
    ),
    rodape('Continuar', () => irPara(3)),
  ];
}

function passoModo() {
  const grupo = el(
    'div',
    { class: 'ob-opcoes', role: 'radiogroup', 'aria-labelledby': 'ob-titulo' },
    MODOS.map((m) =>
      el(
        'label',
        { class: 'ob-opcao' },
        el('input', { type: 'radio', name: 'ob-modo', value: m.id, checked: r.modo === m.id }),
        icone(m.icone),
        el('span', { class: 'ob-opcao-texto' }, el('strong', {}, m.nome), el('span', {}, m.dica)),
      ),
    ),
  );
  grupo.addEventListener('change', (e) => (r.modo = e.target.value));
  return [el('div', { class: 'ob-passo' }, titulo('Como você prefere se comunicar?'), grupo), rodape('Continuar', () => irPara(4))];
}

function passoLugares() {
  const outro = el('input', { class: 'campo', id: 'ob-outro', type: 'text', maxlength: '30', placeholder: 'Ex.: Laboratório', value: r.outroLugar });
  const blocoOutro = el('div', { hidden: !r.outroLugar }, el('label', { class: 'rotulo', for: 'ob-outro' }, 'Nome do lugar'), outro);
  outro.addEventListener('input', () => (r.outroLugar = outro.value));
  const grupo = el(
    'fieldset',
    { class: 'campo-ajuste' },
    el('legend', { class: 'visualmente-oculto' }, 'Lugares'),
    el(
      'div',
      { class: 'escolha-contexto escolha-contexto--multipla' },
      LUGARES.map((l) =>
        el('label', { class: 'chip' }, el('input', { type: 'checkbox', name: 'ob-lugar', value: l.id, checked: r.lugares.has(l.id) }), icone(l.icone), l.nome),
      ),
      el('label', { class: 'chip' }, el('input', { type: 'checkbox', name: 'ob-outro-lugar', checked: Boolean(r.outroLugar) }), icone('plus'), 'Outro lugar'),
    ),
  );
  grupo.addEventListener('change', (e) => {
    if (e.target.name === 'ob-lugar') {
      if (e.target.checked) r.lugares.add(e.target.value);
      else r.lugares.delete(e.target.value);
    }
    if (e.target.name === 'ob-outro-lugar') {
      blocoOutro.hidden = !e.target.checked;
      if (e.target.checked) outro.focus();
      else r.outroLugar = '';
    }
  });
  return [
    el(
      'div',
      { class: 'ob-passo' },
      titulo('Onde você mais precisa do Ecoa?'),
      el('p', { class: 'ob-texto' }, 'Pode marcar vários. Esses lugares aparecem primeiro e ganham frases fixadas.'),
      grupo,
      blocoOutro,
    ),
    rodape('Continuar', () => irPara(5)),
  ];
}

function passoAparencia() {
  const vozes = voz.listarVozes();
  const exemplo = r.nome.trim() ? `Oi! Eu sou ${r.nome.trim()}. Esta é a minha voz.` : 'Oi! Esta é a minha voz no Ecoa.';
  const previa = el(
    'button',
    { class: 'cartao cartao--destaque falavel afundavel ob-previa-voz', type: 'button' },
    el('span', { class: 'cartao-falar cartao-falar--sem-icone' }, el('span', { class: 'cartao-texto' }, exemplo)),
  );
  previa.addEventListener('click', (e) => ganchos.falar(exemplo, previa, { ponto: { x: e.clientX, y: e.clientY } }));

  const seletorVoz = vozes.length
    ? el(
        'div',
        {},
        el('label', { class: 'rotulo', for: 'ob-voz' }, 'Voz'),
        (() => {
          const sel = el(
            'select',
            { class: 'campo', id: 'ob-voz' },
            el('option', { value: '' }, 'Automática (melhor voz em português)'),
            vozes.map((v) => el('option', { value: v.voiceURI, selected: v.voiceURI === r.vozURI }, `${v.name} (${v.lang})`)),
          );
          sel.addEventListener('change', () => {
            r.vozURI = sel.value || null;
            aplicarAparenciaAoVivo();
          });
          return sel;
        })(),
      )
    : el('p', { class: 'dica' }, voz.estadoVoz().carregou ? voz.dicaSemVoz() : 'Procurando as vozes do aparelho…');

  return [
    el(
      'div',
      { class: 'ob-passo' },
      titulo('Do seu jeito'),
      el('p', { class: 'ob-texto' }, 'Muda na hora. Toque no cartão para ouvir.'),
      previa,
      segmentado('ob-tema', 'Tema', [['sistema', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro'], ['contraste', 'Alto contraste']], r.tema, (v) => {
        r.tema = v;
        aplicarAparenciaAoVivo();
      }),
      segmentado('ob-texto', 'Tamanho do texto', [[1, 'Normal'], [1.2, 'Grande'], [1.4, 'Enorme']], r.tamanhoTexto, (v) => {
        r.tamanhoTexto = Number(v);
        aplicarAparenciaAoVivo();
      }),
      seletorVoz,
      segmentado('ob-velocidade', 'Velocidade da fala', [[0.8, 'Devagar'], [1, 'Normal'], [1.2, 'Rápida']], [0.8, 1, 1.2].includes(r.velocidade) ? r.velocidade : 1, (v) => {
        r.velocidade = Number(v);
        aplicarAparenciaAoVivo();
      }),
    ),
    rodape('Ver como ficou', () => irPara(6)),
  ];
}

/** Lugares marcados, mais o "Outro lugar" digitado (vira um contexto novo ao finalizar). */
function lugaresEscolhidos() {
  const escolhidos = LUGARES.filter((l) => r.lugares.has(l.id));
  if (r.outroLugar.trim()) escolhidos.push({ id: 'outro', nome: r.outroLugar.trim(), icone: 'map-pin' });
  return escolhidos;
}

function passoPronto() {
  const nome = r.nome.trim();
  const curso = r.curso.trim();
  const forma = AGRADECIMENTOS[r.agradecimento] ?? AGRADECIMENTOS.agradeco;
  const lugares = lugaresEscolhidos();
  const modo = MODOS.find((m) => m.id === r.modo);
  const apresentacao = el('input', { type: 'checkbox', checked: r.apresentacao && Boolean(nome) });
  apresentacao.addEventListener('change', () => {
    r.apresentacao = apresentacao.checked;
    desenhar();
  });
  const comCartao = r.apresentacao && Boolean(nome);

  // Miniatura da tela inicial, montada com as escolhas (só visual)
  const miniatura = el(
    'div',
    { class: 'ob-miniatura', 'aria-hidden': 'true' },
    comCartao
      ? el('div', { class: 'ob-mini-cartao' }, el('strong', {}, nome), curso ? el('span', {}, curso) : null)
      : el('div', { class: 'ob-mini-cartao' }, el('strong', {}, 'Bom dia!'), el('span', {}, 'Eu me comunico por esta tela.')),
    r.modo === 'ambos' ? el('div', { class: 'ob-mini-campo' }, 'Escreva e toque em Falar') : null,
    el(
      'div',
      { class: 'ob-mini-chips' },
      (lugares.length ? lugares : [{ nome: 'Destaques' }]).slice(0, 3).map((l) => el('span', {}, l.nome)),
    ),
    el('div', { class: 'ob-mini-doca' }, ['Sim', 'Não', forma.rotulo, 'Não entendi'].map((t) => el('span', {}, t))),
  );

  return [
    el(
      'div',
      { class: 'ob-passo' },
      titulo('Seu Ecoa está pronto'),
      miniatura,
      el(
        'ul',
        { class: 'ob-resumo' },
        el('li', {}, icone('hand-tap'), modo?.dica ?? ''),
        lugares.length ? el('li', {}, icone('map-pin'), `Primeiro: ${lugares.map((l) => l.nome).join(', ')}.`) : null,
        el('li', {}, icone('hand-heart'), `Para agradecer: ${forma.rotulo}.`),
      ),
      nome
        ? el('label', { class: 'interruptor' }, 'Mostrar cartão de apresentação no topo', apresentacao)
        : el('p', { class: 'dica' }, 'Com seu nome, o Ecoa pode mostrar um cartão de apresentação. Dá para ativar depois nos Ajustes.'),
    ),
    rodape('Começar a usar', () => finalizar({ pulouTudo: false })),
  ];
}

const PASSOS = { 1: passoComeco, 2: passoSobreVoce, 3: passoModo, 4: passoLugares, 5: passoAparencia, 6: passoPronto };

/** Desenha o passo atual e põe o foco no título, para o leitor de tela anunciar o passo. */
function desenhar() {
  const miolo = el('div', { class: 'onboarding-miolo' }, passo > 1 ? topo() : null, ...PASSOS[passo]());
  caixa.replaceChildren(miolo);
  caixa.scrollTop = 0;
  entrarVista(miolo);
  // Foco no título do passo: o leitor de tela anuncia onde a pessoa está
  caixa.querySelector('#ob-titulo')?.focus({ preventScroll: true });
}

/* Fim: grava tudo de uma vez */

/**
 * Pulou tudo: só marca o onboarding como feito. Senão grava nome, curso, agradecimento,
 * modo, apresentação, ordem dos contextos e fixadas iniciais num atualizar() só (motivo 'tudo').
 */
function finalizar({ pulouTudo }) {
  if (!pulouTudo) {
    const lugares = lugaresEscolhidos();
    let idOutro = null;
    if (r.outroLugar.trim()) {
      const existente = estado.obter().categorias.find((c) => c.nome.toLowerCase() === r.outroLugar.trim().toLowerCase());
      idOutro = existente?.id ?? estado.criarCategoria(r.outroLugar, 'map-pin');
    }
    estado.atualizar((d) => {
      const definir = (chave, valor) => {
        const v = d.variaveis.find((x) => x.chave === chave);
        if (v) v.valor = valor.trim();
      };
      definir('nome', r.nome);
      definir('curso', r.curso);
      d.ajustes.agradecimento = r.agradecimento;
      d.ajustes.modoComunicacao = r.modo;
      d.apresentacao.ativa = r.apresentacao && Boolean(r.nome.trim());

      // Lugares escolhidos vêm primeiro, na ordem da lista
      const ordem = lugares.map((l) => (l.id === 'outro' ? idOutro : l.id)).filter(Boolean);
      d.categorias.sort((a, b) => {
        const ia = ordem.indexOf(a.id);
        const ib = ordem.indexOf(b.id);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      });

      // Fixadas iniciais: só na primeira vez, para nunca apagar o que a pessoa montou
      if (!refazendo && lugares.some((l) => l.fixada)) {
        const existentes = new Set(d.frases.map((f) => f.id));
        const fixadas = ['p-social-3', ...lugares.map((l) => l.fixada).filter(Boolean), 'p-emergencia-1'];
        const perfil = d.perfis.find((p) => p.id === 'geral') ?? d.perfis[0];
        perfil.fixadas = [...new Set(fixadas)].filter((id) => existentes.has(id)).slice(0, 6);
      } else if (!refazendo) {
        const perfil = d.perfis.find((p) => p.id === 'geral') ?? d.perfis[0];
        if (!perfil.fixadas.length) perfil.fixadas = [...FIXADAS_PADRAO];
      }
      d.onboardingFeito = true;
    }, 'tudo');
  } else {
    estado.atualizar((d) => (d.onboardingFeito = true), 'ajustes');
  }
  caixa.hidden = true;
  caixa.replaceChildren();
  document.querySelector('#app').inert = false;
  ganchos.aoTerminar();
}
