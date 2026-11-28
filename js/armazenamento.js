// Persistência no localStorage, exportação e importação de backup em JSON.

import { dadosIniciais, migrar } from './migracoes.js';

const CHAVE = 'ecoa:dados';

export function carregar() {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return dadosIniciais();
    return migrar(JSON.parse(bruto));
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

export function exportar(dados) {
  const conteudo = JSON.stringify({ ...dados, exportadoEm: new Date().toISOString(), app: 'Ecoa' }, null, 2);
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

/** Lê um arquivo escolhido pela pessoa e devolve os dados já migrados. Lança ErroDeDados se inválido. */
export async function lerBackup(arquivo) {
  const texto = await arquivo.text();
  let json;
  try {
    json = JSON.parse(texto);
  } catch {
    const { ErroDeDados } = await import('./migracoes.js');
    throw new ErroDeDados('O arquivo não é um JSON válido.');
  }
  return migrar(json);
}
