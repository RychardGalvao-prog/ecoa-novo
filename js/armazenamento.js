// Persistência no localStorage, exportação e importação de backup em JSON.
// Lê e grava a chave "ecoa:dados", sempre passando pela migração de esquema (migracoes.js).
// O backup junta dados, fotos (do IndexedDB, via fotos.js) e, só se a pessoa pedir, a ficha de emergência.
// Quem usa: estado.js (carregar e salvar) e telas/ajustes.js (exportar e importar backup).

import { dadosIniciais, migrar, ErroDeDados, VERSAO_ESQUEMA } from './migracoes.js';
import { exportarFotos, importarFotos } from './fotos.js';
import { lerFicha, salvarFicha, normalizarFicha, fichaPreenchida } from './emergencia-dados.js';

const CHAVE = 'ecoa:dados';

/**
 * Lê os dados salvos e já devolve migrados para a versão atual do esquema.
 * Nunca lança erro: dados ilegíveis viram o padrão, e a cópia ruim fica guardada à parte.
 */
export function carregar() {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return dadosIniciais();
    const original = JSON.parse(bruto);
    const dados = migrar(original);
    const versaoAntiga = Number(original.versaoEsquema) || 1;
    if (versaoAntiga !== VERSAO_ESQUEMA) {
      // Guarda a versão anterior intacta antes de gravar a migrada, por segurança
      try {
        localStorage.setItem(`${CHAVE}:v${versaoAntiga}`, bruto);
      } catch {}
      salvar(dados);
    }
    return dados;
  } catch (erro) {
    console.warn('Dados do Ecoa ilegíveis, recomeçando do padrão.', erro);
    // Guarda a cópia ruim para não perder nada de vez
    try {
      const bruto = localStorage.getItem(CHAVE);
      if (bruto) localStorage.setItem(`${CHAVE}:ilegivel`, bruto);
    } catch {}
    return dadosIniciais();
  }
}

/** Salva e devolve true. Devolve false se o armazenamento estiver cheio ou bloqueado. */
export function salvar(dados) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(dados));
    return true;
  } catch (erro) {
    console.warn('Não foi possível salvar no localStorage.', erro);
    return false;
  }
}

function dataDeHoje() {
  const d = new Date();
  const doisDigitos = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`;
}

/**
 * Baixa o backup: dados e fotos num JSON só.
 * A ficha de emergência só entra se a pessoa marcar incluirFicha (ela mora fora dos dados).
 */
export async function exportar(dados, { incluirFicha = false } = {}) {
  const idsFotos = dados.frases.map((f) => f.foto).filter(Boolean);
  const fotos = idsFotos.length ? await exportarFotos(idsFotos) : {};
  const extra = incluirFicha && fichaPreenchida() ? { fichaEmergencia: lerFicha() } : {};
  const conteudo = JSON.stringify({ ...dados, ...extra, fotos, exportadoEm: new Date().toISOString(), app: 'Ecoa' }, null, 2);
  const blob = new Blob([conteudo], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `ecoa-frases-${dataDeHoje()}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Lê um backup escolhido pela pessoa. Devolve { dados, fotos } já migrados, sem gravar nada.
 * Lança ErroDeDados se o arquivo for inválido.
 */
export async function lerBackup(arquivo) {
  let json;
  try {
    json = JSON.parse(await arquivo.text());
  } catch {
    throw new ErroDeDados('O arquivo não é um JSON válido.');
  }
  const fotos = json && typeof json.fotos === 'object' ? json.fotos : {};
  const ficha = json?.fichaEmergencia ? normalizarFicha(json.fichaEmergencia) : null;
  return { dados: migrar(json), fotos, ficha };
}

/** Grava a ficha de emergência que veio num backup (só quando a pessoa a incluiu ao exportar). */
export function gravarFichaDoBackup(ficha) {
  if (ficha) salvarFicha(ficha);
}

/** Grava as fotos de um backup no IndexedDB. */
export async function gravarFotosDoBackup(fotos) {
  await importarFotos(fotos);
}
