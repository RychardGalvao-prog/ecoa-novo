// Esquema de dados do Ecoa e migrações entre versões.
// Toda leitura (localStorage ou arquivo importado) passa por migrar().

import { CATEGORIAS, FRASES_PADRAO, FIXADAS_PADRAO, RESPOSTAS_RAPIDAS, ABERTURA_PADRAO } from './frases-padrao.js';

export const VERSAO_ESQUEMA = 1;

export const AJUSTES_PADRAO = {
  tema: 'sistema', // sistema | claro | escuro | contraste
  corDestaque: null, // null = verde oficial
  tamanhoTexto: 1, // 1 | 1.2 | 1.4
  tamanhoBotoes: 1, // 1 | 1.2
  vozURI: null, // null = melhor voz pt-BR disponível
  velocidade: 1,
  tom: 1,
  agradecimento: 'neutro', // neutro | obrigado | obrigada
};

export function dadosIniciais() {
  const agora = new Date().toISOString();
  return {
    versaoEsquema: VERSAO_ESQUEMA,
    frases: FRASES_PADRAO.map((f) => ({ ...f, usos: 0, ultimoUso: null, criadaEm: agora })),
    categorias: CATEGORIAS.map((c) => ({ ...c })),
    respostasRapidas: RESPOSTAS_RAPIDAS.map((r) => ({ ...r })),
    perfis: [{ id: 'geral', nome: 'Geral', fixadas: [...FIXADAS_PADRAO] }],
    perfilAtivo: 'geral',
    abertura: { texto: ABERTURA_PADRAO, saudacaoPorHorario: true },
    historico: [],
    variaveis: { nome: '', curso: '' },
    ajustes: { ...AJUSTES_PADRAO },
    boasVindasVistas: false,
  };
}

/**
 * Migrações: a chave é a versão de destino. Cada função recebe os dados na
 * versão anterior e devolve na versão da chave. Exemplo para a Fase 2:
 *   2: (d) => ({ ...d, versaoEsquema: 2, perfis: d.perfis.map(...) })
 */
const MIGRACOES = {
  // A versão 1 é a primeira; não há o que migrar.
};

export class ErroDeDados extends Error {}

function lista(valor) {
  return Array.isArray(valor) ? valor : [];
}

function texto(valor, maximo = 500) {
  return typeof valor === 'string' ? valor.slice(0, maximo) : '';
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
      icone: typeof f.icone === 'string' ? f.icone : null,
      cor: typeof f.cor === 'string' ? f.cor : null,
      padrao: Boolean(f.padrao),
      usos: Number.isFinite(f.usos) ? f.usos : 0,
      ultimoUso: typeof f.ultimoUso === 'string' ? f.ultimoUso : null,
      criadaEm: typeof f.criadaEm === 'string' ? f.criadaEm : new Date().toISOString(),
    }));
  const categorias = lista(d.categorias).filter((c) => c && c.id && c.nome);
  const perfis = lista(d.perfis)
    .filter((p) => p && p.id)
    .map((p) => ({ id: p.id, nome: texto(p.nome, 60) || 'Perfil', fixadas: lista(p.fixadas).filter((id) => typeof id === 'string') }));
  return {
    versaoEsquema: VERSAO_ESQUEMA,
    frases,
    categorias: categorias.length ? categorias : base.categorias,
    respostasRapidas: lista(d.respostasRapidas).length ? d.respostasRapidas : base.respostasRapidas,
    perfis: perfis.length ? perfis : base.perfis,
    perfilAtivo: perfis.some((p) => p.id === d.perfilAtivo) ? d.perfilAtivo : (perfis[0]?.id ?? 'geral'),
    abertura: {
      texto: texto(d.abertura?.texto, 300) || base.abertura.texto,
      saudacaoPorHorario: d.abertura?.saudacaoPorHorario !== false,
    },
    historico: lista(d.historico)
      .filter((h) => h && texto(h.texto).trim())
      .slice(0, 20)
      .map((h) => ({ texto: texto(h.texto, 300), em: typeof h.em === 'string' ? h.em : new Date().toISOString() })),
    variaveis: { ...base.variaveis, ...(d.variaveis && typeof d.variaveis === 'object' ? d.variaveis : {}) },
    ajustes: { ...AJUSTES_PADRAO, ...(d.ajustes && typeof d.ajustes === 'object' ? d.ajustes : {}) },
    boasVindasVistas: Boolean(d.boasVindasVistas),
  };
}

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
