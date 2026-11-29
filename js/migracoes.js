// Esquema de dados do Ecoa e migrações entre versões.
// Toda leitura (localStorage ou arquivo importado) passa por migrar(), que:
//   1. aplica as migrações em sequência (1 -> 2 -> 3), cada uma pequena e testada;
//   2. normaliza o resultado, validando cada campo, porque backups vêm de fora.
// Histórico do esquema:
//   v1 (Fase 1) frases, contextos, perfis com fixadas, abertura, histórico, ajustes
//   v2 (Fase 2) variáveis em lista, apresentação, banco de respostas, voz por perfil, fotos, estilos
//   v3 (Fase 3) listas de lacuna, respostas do atendente, frases de emergência, linha de apoio
// A ficha de emergência NÃO fica aqui: mora em js/emergencia-dados.js, fora do backup padrão.
// Testes: node ferramentas/testar-migracao.mjs (dados reais das Fases 1 e 2).
// Quem usa: armazenamento.js (migrar ao carregar e ao importar) e estado.js (dados iniciais e perfis novos).

import {
  CATEGORIAS,
  FRASES_PADRAO,
  FIXADAS_PADRAO,
  RESPOSTAS,
  RESPOSTAS_DOCA_PADRAO,
  AGRADECIMENTOS,
  ABERTURA_PADRAO,
  VARIAVEIS_PADRAO,
  LISTAS_PADRAO,
  RESPOSTAS_ATENDENTE,
  FRASES_EMERGENCIA,
  LINHA_APOIO_PADRAO,
} from './frases-padrao.js';

export const VERSAO_ESQUEMA = 3;

const ESTILOS = ['grade', 'lista', 'icones', 'grande'];
const TONS = ['escuro', 'medio', 'claro', 'contorno'];

/** Lido só ao criar os dados iniciais. No Node (testes) não há matchMedia. */
function prefereMenosMovimento() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const AJUSTES_PADRAO = {
  tema: 'sistema', // sistema | claro | escuro | contraste
  corDestaque: null, // null = verde oficial
  tamanhoTexto: 1, // 1 | 1.2 | 1.4
  tamanhoBotoes: 1, // 1 | 1.2
  vozURI: null, // null = melhor voz pt-BR disponível
  velocidade: 1,
  tom: 1,
  agradecimento: 'agradeco', // obrigado | obrigada | agradeco
  modoComunicacao: 'tocar', // tocar | digitar | ambos
  estiloExibicao: 'grade', // grade | lista | icones | grande
  mao: 'centro', // destro | canhoto | centro
  vibracao: true,
  som: false,
  linhaApoio: LINHA_APOIO_PADRAO, // "mostrar ao atendente"
  emergenciaRepetir: false, // repetir a frase de emergência até tocar em Parar
  reconhecimentoVoz: false, // microfone na conversa (precisa de internet)
};

/** Listas no formato do esquema: opções com id, para poderem ser editadas uma a uma. */
function listasIniciais() {
  return LISTAS_PADRAO.map((l) => ({ id: l.id, nome: l.nome, icone: l.icone, opcoes: l.opcoes.map((texto, i) => ({ id: `${l.id}-${i + 1}`, texto })) }));
}

/** Textos editáveis (respostas do atendente, frases de emergência) com id estável. */
function textosComId(textos, prefixo) {
  return textos.map((texto, i) => ({ id: `${prefixo}-${i + 1}`, texto }));
}

function ajustesIniciais() {
  // Quem pede menos movimento começa sem vibração
  return { ...AJUSTES_PADRAO, vibracao: !prefereMenosMovimento() };
}

/** Perfil no formato do esquema. Copia as listas para o perfil novo não dividir array com outro. */
export function perfilNovo({ id, nome, icone = 'user-circle', fixadas = [], respostas = RESPOSTAS_DOCA_PADRAO, voz = null }) {
  return { id, nome, icone, fixadas: [...fixadas], respostas: [...respostas], voz };
}

/** Dados de quem abre o app pela primeira vez (ou depois de apagar tudo). */
export function dadosIniciais() {
  const agora = new Date().toISOString();
  return {
    versaoEsquema: VERSAO_ESQUEMA,
    onboardingFeito: false,
    frases: FRASES_PADRAO.map((f) => ({ ...f, foto: null, textoCurto: null, usos: 0, ultimoUso: null, criadaEm: agora })),
    categorias: CATEGORIAS.map((c) => ({ ...c, estilo: null })),
    respostas: RESPOSTAS.map((r) => ({ ...r })),
    perfis: [perfilNovo({ id: 'geral', nome: 'Geral', fixadas: FIXADAS_PADRAO })],
    perfilAtivo: 'geral',
    abertura: { texto: ABERTURA_PADRAO, saudacaoPorHorario: true },
    apresentacao: { ativa: false, mostrarNome: true, mostrarCurso: true },
    variaveis: VARIAVEIS_PADRAO.map((v) => ({ ...v })),
    listas: listasIniciais(),
    respostasAtendente: textosComId(RESPOSTAS_ATENDENTE, 'ra'),
    frasesEmergencia: textosComId(FRASES_EMERGENCIA, 'fe'),
    historico: [],
    ajustes: ajustesIniciais(),
  };
}

/**
 * Migrações: a chave é a versão de destino. Cada função recebe os dados na
 * versão anterior e devolve na versão da chave.
 */
const MIGRACOES = {
  // Fase 1 para Fase 2: personalização
  2: (d) => {
    const { boasVindasVistas, respostasRapidas, ...resto } = d;
    const antigas = d.variaveis && typeof d.variaveis === 'object' && !Array.isArray(d.variaveis) ? d.variaveis : {};
    const variaveis = VARIAVEIS_PADRAO.map((v) => ({ ...v, valor: typeof antigas[v.chave] === 'string' ? antigas[v.chave] : '' }));
    for (const [chave, valor] of Object.entries(antigas)) {
      if (!variaveis.some((v) => v.chave === chave) && /^\w+$/.test(chave)) {
        variaveis.push({ chave, rotulo: chave, valor: String(valor ?? '') });
      }
    }
    const agradecimentoAntigo = d.ajustes?.agradecimento;
    return {
      ...resto,
      versaoEsquema: 2,
      // Quem já usava não passa pelo onboarding
      onboardingFeito: Boolean(boasVindasVistas),
      variaveis,
      apresentacao: { ativa: false, mostrarNome: true, mostrarCurso: true },
      respostas: RESPOSTAS.map((r) => ({ ...r })),
      perfis: (Array.isArray(d.perfis) ? d.perfis : []).map((p) => ({
        ...p,
        icone: 'user-circle',
        respostas: [...RESPOSTAS_DOCA_PADRAO],
        voz: null,
      })),
      frases: (Array.isArray(d.frases) ? d.frases : []).map((f) => ({ ...f, foto: null, textoCurto: null })),
      categorias: (Array.isArray(d.categorias) ? d.categorias : []).map((c) => ({ ...c, estilo: null })),
      ajustes: {
        ...(d.ajustes ?? {}),
        // Na Fase 1, "neutro" mostrava Obrigado(a) e falava "Obrigado": mantém o que era falado
        agradecimento: agradecimentoAntigo === 'obrigada' ? 'obrigada' : 'obrigado',
      },
    };
  },

  // Fase 2 para Fase 3: lacunas, conversa, emergência, mostrar ao atendente
  3: (d) => {
    const agora = new Date().toISOString();
    const frases = Array.isArray(d.frases) ? [...d.frases] : [];
    // As frases com lacuna novas entram para quem já usa (sem duplicar se já existirem)
    for (const nova of FRASES_PADRAO.filter((f) => f.texto.includes('{?'))) {
      if (!frases.some((f) => f.id === nova.id)) frases.push({ ...nova, foto: null, textoCurto: null, usos: 0, ultimoUso: null, criadaEm: agora });
    }
    return {
      ...d,
      versaoEsquema: 3,
      frases,
      listas: listasIniciais(),
      respostasAtendente: textosComId(RESPOSTAS_ATENDENTE, 'ra'),
      frasesEmergencia: textosComId(FRASES_EMERGENCIA, 'fe'),
      ajustes: { ...(d.ajustes ?? {}), linhaApoio: LINHA_APOIO_PADRAO, emergenciaRepetir: false, reconhecimentoVoz: false },
    };
  },
};

/** Erro com mensagem pronta para mostrar à pessoa ao importar um backup. */
export class ErroDeDados extends Error {}

/* Validação: dados vêm do localStorage ou de arquivos de terceiros, então nada é confiado */

/** Nome de ícone do sprite: só letras minúsculas e hífen. Qualquer outra coisa vira o padrão. */
function nomeDeIcone(valor, padrao) {
  return typeof valor === 'string' && /^[a-z][a-z0-9-]{0,40}$/.test(valor) ? valor : padrao;
}

/** Número dentro do intervalo; fora dele (ou não número), o padrão. */
function numeroEntre(valor, minimo, maximo, padrao) {
  const n = Number(valor);
  return Number.isFinite(n) && n >= minimo && n <= maximo ? n : padrao;
}

function umDe(valor, opcoes, padrao) {
  return opcoes.includes(valor) ? valor : padrao;
}

function lista(valor) {
  return Array.isArray(valor) ? valor : [];
}

function texto(valor, maximo = 500) {
  return typeof valor === 'string' ? valor.slice(0, maximo) : '';
}

/** Voz própria do perfil. null quer dizer "usar a voz geral dos Ajustes". */
function vozValida(v) {
  if (!v || typeof v !== 'object') return null;
  return {
    vozURI: typeof v.vozURI === 'string' ? v.vozURI : null,
    velocidade: Number.isFinite(v.velocidade) ? v.velocidade : 1,
    tom: Number.isFinite(v.tom) ? v.tom : 1,
  };
}

/** Completa campos ausentes e descarta lixo, sem perder o que é válido. */
function normalizar(d) {
  const base = dadosIniciais();
  const frases = lista(d.frases)
    .filter((f) => f && typeof f.id === 'string' && texto(f.texto).trim())
    .map((f) => ({
      id: f.id,
      texto: texto(f.texto, 300),
      categoria: typeof f.categoria === 'string' ? f.categoria : 'social',
      icone: nomeDeIcone(f.icone, null),
      cor: TONS.includes(f.cor) ? f.cor : null,
      foto: typeof f.foto === 'string' ? f.foto : null,
      textoCurto: texto(f.textoCurto, 30).trim() || null,
      padrao: Boolean(f.padrao),
      usos: Number.isFinite(f.usos) ? f.usos : 0,
      ultimoUso: typeof f.ultimoUso === 'string' ? f.ultimoUso : null,
      criadaEm: typeof f.criadaEm === 'string' ? f.criadaEm : new Date().toISOString(),
    }));
  const categorias = lista(d.categorias)
    .filter((c) => c && c.id && c.nome)
    .map((c) => ({ id: c.id, nome: texto(c.nome, 40), icone: nomeDeIcone(c.icone, 'map-pin'), estilo: ESTILOS.includes(c.estilo) ? c.estilo : null }));
  const respostas = lista(d.respostas)
    .filter((r) => r && r.id && texto(r.rotulo).trim() && texto(r.texto).trim())
    .map((r) => ({ id: r.id, rotulo: texto(r.rotulo, 30), texto: texto(r.texto, 200), icone: nomeDeIcone(r.icone, 'chat-text') }));
  const idsRespostas = new Set((respostas.length ? respostas : base.respostas).map((r) => r.id));
  const perfis = lista(d.perfis)
    .filter((p) => p && p.id)
    .map((p) => {
      const escolhidas = lista(p.respostas).filter((id) => idsRespostas.has(id)).slice(0, 4);
      return perfilNovo({
        id: p.id,
        nome: texto(p.nome, 40) || 'Perfil',
        icone: nomeDeIcone(p.icone, 'user-circle'),
        fixadas: lista(p.fixadas).filter((id) => typeof id === 'string'),
        respostas: escolhidas.length === 4 ? escolhidas : RESPOSTAS_DOCA_PADRAO,
        voz: vozValida(p.voz),
      });
    });
  const variaveis = lista(d.variaveis)
    .filter((v) => v && /^\w+$/.test(v.chave ?? ''))
    .map((v) => ({ chave: v.chave, rotulo: texto(v.rotulo, 30) || v.chave, valor: texto(v.valor, 120) }));
  for (const padrao of base.variaveis) {
    if (!variaveis.some((v) => v.chave === padrao.chave)) variaveis.unshift({ ...padrao });
  }
  const brutos = { ...base.ajustes, ...(d.ajustes && typeof d.ajustes === 'object' ? d.ajustes : {}) };
  // Cada ajuste é checado: um valor estranho quebraria o layout (escala) ou as cores (destaque)
  const ajustes = {
    ...brutos,
    tema: umDe(brutos.tema, ['sistema', 'claro', 'escuro', 'contraste'], 'sistema'),
    corDestaque: typeof brutos.corDestaque === 'string' && /^#[0-9a-f]{6}$/i.test(brutos.corDestaque) ? brutos.corDestaque.toLowerCase() : null,
    tamanhoTexto: umDe(Number(brutos.tamanhoTexto), [1, 1.2, 1.4], 1),
    tamanhoBotoes: umDe(Number(brutos.tamanhoBotoes), [1, 1.2], 1),
    vozURI: typeof brutos.vozURI === 'string' ? brutos.vozURI.slice(0, 300) : null,
    velocidade: numeroEntre(brutos.velocidade, 0.5, 1.8, 1),
    tom: numeroEntre(brutos.tom, 0.5, 1.5, 1),
    vibracao: Boolean(brutos.vibracao),
    som: Boolean(brutos.som),
  };
  if (!AGRADECIMENTOS[ajustes.agradecimento]) ajustes.agradecimento = AJUSTES_PADRAO.agradecimento;
  if (!ESTILOS.includes(ajustes.estiloExibicao)) ajustes.estiloExibicao = 'grade';
  if (!['destro', 'canhoto', 'centro'].includes(ajustes.mao)) ajustes.mao = 'centro';
  if (!['tocar', 'digitar', 'ambos'].includes(ajustes.modoComunicacao)) ajustes.modoComunicacao = 'tocar';
  ajustes.linhaApoio = texto(ajustes.linhaApoio, 200).trim() || LINHA_APOIO_PADRAO;
  ajustes.emergenciaRepetir = Boolean(ajustes.emergenciaRepetir);
  ajustes.reconhecimentoVoz = Boolean(ajustes.reconhecimentoVoz);
  // Listas de lacuna: id curto e seguro (vai dentro do texto das frases), opções com texto
  const listas = lista(d.listas)
    .filter((l) => l && /^[a-z0-9_-]{1,30}$/i.test(l.id ?? '') && texto(l.nome).trim())
    .map((l) => ({
      id: l.id,
      nome: texto(l.nome, 30).trim(),
      icone: nomeDeIcone(l.icone, 'list'),
      opcoes: lista(l.opcoes)
        .filter((o) => o && texto(o.texto).trim())
        .slice(0, 40)
        .map((o, i) => ({ id: typeof o.id === 'string' ? o.id.slice(0, 40) : `${l.id}-${i + 1}`, texto: texto(o.texto, 60).trim() })),
    }));
  const textosValidos = (itens, prefixo, maximo) =>
    lista(itens)
      .filter((x) => x && texto(x.texto).trim())
      .slice(0, 20)
      .map((x, i) => ({ id: typeof x.id === 'string' ? x.id.slice(0, 40) : `${prefixo}-${i + 1}`, texto: texto(x.texto, maximo).trim() }));
  const respostasAtendente = textosValidos(d.respostasAtendente, 'ra', 60);
  const frasesEmergencia = textosValidos(d.frasesEmergencia, 'fe', 120);
  const apresentacao = d.apresentacao && typeof d.apresentacao === 'object' ? d.apresentacao : {};

  return {
    versaoEsquema: VERSAO_ESQUEMA,
    onboardingFeito: Boolean(d.onboardingFeito),
    frases,
    categorias: categorias.length ? categorias : base.categorias,
    respostas: respostas.length ? respostas : base.respostas,
    perfis: perfis.length ? perfis : base.perfis,
    perfilAtivo: perfis.some((p) => p.id === d.perfilAtivo) ? d.perfilAtivo : (perfis[0]?.id ?? 'geral'),
    abertura: {
      texto: texto(d.abertura?.texto, 300) || base.abertura.texto,
      saudacaoPorHorario: d.abertura?.saudacaoPorHorario !== false,
    },
    apresentacao: {
      ativa: Boolean(apresentacao.ativa),
      mostrarNome: apresentacao.mostrarNome !== false,
      mostrarCurso: apresentacao.mostrarCurso !== false,
    },
    variaveis,
    listas,
    respostasAtendente: respostasAtendente.length ? respostasAtendente : base.respostasAtendente,
    frasesEmergencia: frasesEmergencia.length ? frasesEmergencia : base.frasesEmergencia,
    historico: lista(d.historico)
      .filter((h) => h && texto(h.texto).trim())
      .slice(0, 20)
      .map((h) => ({ texto: texto(h.texto, 300), em: typeof h.em === 'string' ? h.em : new Date().toISOString() })),
    ajustes,
  };
}

/**
 * Leva qualquer versão antiga para a atual e normaliza. Lança ErroDeDados se não for backup
 * do Ecoa ou se veio de uma versão mais nova (não dá para voltar o esquema sem perder dados).
 */
export function migrar(dados) {
  if (!dados || typeof dados !== 'object' || !Array.isArray(dados.frases)) {
    throw new ErroDeDados('Este arquivo não parece ser um backup do Ecoa.');
  }
  let versao = Number(dados.versaoEsquema) || 1;
  if (versao > VERSAO_ESQUEMA) {
    throw new ErroDeDados('Este backup veio de uma versão mais nova do Ecoa. Atualize o app e tente de novo.');
  }
  let atual = dados;
  while (versao < VERSAO_ESQUEMA) {
    versao += 1;
    atual = MIGRACOES[versao](atual);
  }
  return normalizar(atual);
}
