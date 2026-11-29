// Pacotes de frases: compartilhar um conjunto de frases com outra pessoa, por link, QR ou arquivo.
//
// O pacote leva SÓ o que é seguro compartilhar:
//   texto (com {variáveis} SEM valor e {?lacunas}), contexto (nome e ícone), ícone, cor, texto curto,
//   e as listas de opções usadas pelas lacunas.
// Nunca leva: fotos, valores de variáveis (nome, matrícula...), ficha de emergência, histórico, perfis.
//
// Link: o JSON é compactado (CompressionStream 'deflate-raw') e vai em base64url no FRAGMENTO
// da URL (#pacote=...). O fragmento nunca é enviado ao servidor: o pacote vai de celular a celular.
//   prefixo "z" = compactado; prefixo "j" = JSON puro (navegador sem CompressionStream).
//
// Importar: decodificar() valida tudo (o link pode vir de qualquer um) e estado.importarPacote()
// aplica com "adicionar" (junta, sem repetir) ou "substituir" (troca as frases dos contextos do pacote).
//
// Funções testadas em ferramentas/testar-pacotes.mjs. Quem usa: telas/pacotes.js (montar, mostrar
// o QR, ler link, arquivo ou câmera) e app.js (reconhece #pacote= no endereço ao abrir).

import { lacunasDoTexto } from './lacunas.js';

export const FORMATO = 'ecoa-pacote';
export const VERSAO_PACOTE = 1;
const LIMITES = { frases: 200, texto: 300, nome: 40, listas: 20, opcoes: 40, opcao: 60 };
const TONS = ['escuro', 'medio', 'claro', 'contorno'];

/* Montar */

/**
 * Monta o pacote com as frases escolhidas, levando só os contextos e listas que elas usam.
 * Fotos e valores de variáveis ficam de fora de propósito (privacidade).
 *
 * @param {object} dados  estado.obter()
 * @param {{ nome: string, ids: string[] }} escolha  frases escolhidas, na ordem
 */
export function montarPacote(dados, { nome, ids }) {
  const frases = ids.map((id) => dados.frases.find((f) => f.id === id)).filter(Boolean).slice(0, LIMITES.frases);
  const categorias = new Map();
  const listas = new Map();
  for (const f of frases) {
    const c = dados.categorias.find((x) => x.id === f.categoria);
    if (c) categorias.set(c.id, { nome: c.nome, icone: c.icone });
    for (const id of lacunasDoTexto(f.texto)) {
      const l = dados.listas.find((x) => x.id === id);
      if (l) listas.set(l.id, { id: l.id, nome: l.nome, icone: l.icone, opcoes: l.opcoes.map((o) => o.texto) });
    }
  }
  return {
    formato: FORMATO,
    versao: VERSAO_PACOTE,
    nome: nome.trim().slice(0, LIMITES.nome) || 'Frases do Ecoa',
    categorias: [...categorias.values()],
    listas: [...listas.values()],
    frases: frases.map((f) => ({
      texto: f.texto,
      contexto: categorias.get(f.categoria)?.nome ?? 'Social',
      icone: f.icone,
      cor: f.cor,
      textoCurto: f.textoCurto,
    })),
  };
}

/* Validar (o pacote pode vir de qualquer pessoa) */

/** Texto limpo e cortado: campos que não são texto viram vazio. */
function texto(valor, maximo) {
  return typeof valor === 'string' ? valor.trim().slice(0, maximo) : '';
}

/** Só aceita nome de ícone simples (a-z, dígitos e hífen): o nome vai num href do sprite. */
function icone(valor) {
  return typeof valor === 'string' && /^[a-z][a-z0-9-]{0,40}$/.test(valor) ? valor : null;
}

/** Erro com mensagem pronta para mostrar à pessoa. */
export class ErroDePacote extends Error {}

/**
 * Valida e limpa um pacote vindo de fora (link, QR ou arquivo). Corta tamanhos, descarta
 * ícone e cor desconhecidos e lança ErroDePacote se não for pacote do Ecoa.
 */
export function normalizarPacote(p) {
  if (!p || typeof p !== 'object' || p.formato !== FORMATO || !Array.isArray(p.frases)) {
    throw new ErroDePacote('Isto não é um pacote de frases do Ecoa.');
  }
  if (Number(p.versao) > VERSAO_PACOTE) throw new ErroDePacote('Este pacote veio de uma versão mais nova do Ecoa. Atualize o app.');
  const listas = (Array.isArray(p.listas) ? p.listas : [])
    .slice(0, LIMITES.listas)
    .map((l) => ({
      id: /^[a-z0-9_-]{1,30}$/i.test(l?.id ?? '') ? l.id : '',
      nome: texto(l?.nome, 30),
      icone: icone(l?.icone) ?? 'list',
      opcoes: (Array.isArray(l?.opcoes) ? l.opcoes : []).map((o) => texto(o, LIMITES.opcao)).filter(Boolean).slice(0, LIMITES.opcoes),
    }))
    .filter((l) => l.id && l.nome);
  const categorias = (Array.isArray(p.categorias) ? p.categorias : [])
    .map((c) => ({ nome: texto(c?.nome, LIMITES.nome), icone: icone(c?.icone) ?? 'map-pin' }))
    .filter((c) => c.nome);
  const frases = p.frases
    .slice(0, LIMITES.frases)
    .map((f) => ({
      texto: texto(f?.texto, LIMITES.texto),
      contexto: texto(f?.contexto, LIMITES.nome) || 'Social',
      icone: icone(f?.icone),
      cor: TONS.includes(f?.cor) ? f.cor : null,
      textoCurto: texto(f?.textoCurto, 24) || null,
    }))
    .filter((f) => f.texto);
  if (!frases.length) throw new ErroDePacote('Este pacote está vazio.');
  return { formato: FORMATO, versao: VERSAO_PACOTE, nome: texto(p.nome, LIMITES.nome) || 'Frases do Ecoa', categorias, listas, frases };
}

/* Codificar para o link */

/** base64url: base64 sem "+", "/" e "=", que quebrariam o link. Em blocos, para não estourar a pilha. */
function paraBase64Url(bytes) {
  let binario = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function deBase64Url(texto) {
  const normal = texto.replace(/-/g, '+').replace(/_/g, '/');
  const binario = atob(normal + '='.repeat((4 - (normal.length % 4)) % 4));
  return Uint8Array.from(binario, (c) => c.charCodeAt(0));
}

/** Passa os bytes por CompressionStream ou DecompressionStream ('deflate-raw'). */
async function transformar(bytes, Fluxo) {
  const resposta = new Response(new Blob([bytes]).stream().pipeThrough(new Fluxo('deflate-raw')));
  return new Uint8Array(await resposta.arrayBuffer());
}

/** Safari antigo e alguns navegadores não têm CompressionStream: aí o link vai sem compactar. */
export function compressaoDisponivel() {
  return typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
}

/** Pacote em texto curto para o link: "z" + deflate em base64url, ou "j" + JSON em base64url. */
export async function codificar(pacote) {
  const json = new TextEncoder().encode(JSON.stringify(pacote));
  if (compressaoDisponivel()) return `z${paraBase64Url(await transformar(json, CompressionStream))}`;
  return `j${paraBase64Url(json)}`;
}

/** Decodifica e valida. Lança ErroDePacote com mensagem para a pessoa. */
export async function decodificar(codigo) {
  try {
    const tipo = codigo[0];
    const bytes = deBase64Url(codigo.slice(1));
    let json;
    if (tipo === 'z') {
      if (!compressaoDisponivel()) throw new ErroDePacote('Este navegador não consegue abrir pacotes compactados. Atualize o navegador.');
      json = new TextDecoder().decode(await transformar(bytes, DecompressionStream));
    } else if (tipo === 'j') {
      json = new TextDecoder().decode(bytes);
    } else {
      throw new ErroDePacote('Este link de pacote não é do Ecoa.');
    }
    return normalizarPacote(JSON.parse(json));
  } catch (erro) {
    if (erro instanceof ErroDePacote) throw erro;
    throw new ErroDePacote('Este link de pacote está incompleto ou corrompido. Peça para enviarem de novo.');
  }
}

/** Link completo para compartilhar: o pacote vai no fragmento (#), que nunca sai do aparelho. */
export function linkDoPacote(codigo, base = location.origin + location.pathname) {
  return `${base}#pacote=${codigo}`;
}

/** Tira o código de um link ou de um hash ("#pacote=..."). */
export function codigoDoLink(link) {
  const m = String(link).match(/#pacote=([A-Za-z0-9_-]+)/);
  return m ? m[1] : null;
}
