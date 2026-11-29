// Fotos dos cartões: redimensionadas no aparelho e guardadas no IndexedDB (nunca no localStorage).
// O localStorage tem pouco espaço (cerca de 5 MB) e só guarda texto; o IndexedDB guarda o Blob direto.
// A frase guarda só o id da foto. Quem usa: telas/dialogos.js (escolher e salvar a foto),
// telas/frases.js (mostrar no cartão), armazenamento.js (backup) e app.js (limpeza de órfãs).

const BANCO = 'ecoa';
const DEPOSITO = 'fotos';
const LADO_MAXIMO = 320;

let conexao = null;
const urls = new Map(); // id -> objectURL, para não recriar a cada desenho

/** Abre o banco uma vez só e reaproveita a mesma conexão (guardada como promessa). */
function abrir() {
  if (conexao) return conexao;
  conexao = new Promise((resolver, rejeitar) => {
    const pedido = indexedDB.open(BANCO, 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore(DEPOSITO);
    pedido.onsuccess = () => resolver(pedido.result);
    pedido.onerror = () => rejeitar(pedido.error);
  });
  return conexao;
}

/** Roda uma ação no depósito de fotos e resolve só quando a transação termina de fato. */
async function operar(modo, acao) {
  const banco = await abrir();
  return new Promise((resolver, rejeitar) => {
    const transacao = banco.transaction(DEPOSITO, modo);
    const pedido = acao(transacao.objectStore(DEPOSITO));
    transacao.oncomplete = () => resolver(pedido?.result);
    transacao.onerror = () => rejeitar(transacao.error);
    transacao.onabort = () => rejeitar(transacao.error);
  });
}

function blobDoCanvas(canvas, tipo, qualidade) {
  return new Promise((resolver) => canvas.toBlob(resolver, tipo, qualidade));
}

/** Reduz a foto para no máximo 320px de lado. WebP quando o navegador gera; senão JPEG. */
export async function redimensionar(arquivo) {
  const imagem = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagem.width, imagem.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(imagem.width * escala));
  canvas.height = Math.max(1, Math.round(imagem.height * escala));
  const contexto = canvas.getContext('2d');
  contexto.imageSmoothingQuality = 'high';
  contexto.drawImage(imagem, 0, 0, canvas.width, canvas.height);
  imagem.close?.();
  let blob = await blobDoCanvas(canvas, 'image/webp', 0.82);
  // Safari antigo ignora WebP e devolve PNG: usa JPEG, que é bem menor
  if (!blob || blob.type !== 'image/webp') blob = await blobDoCanvas(canvas, 'image/jpeg', 0.84);
  return blob;
}

/** Grava a foto e devolve o id. O id leva a data em base 36, usada por limparOrfas(). */
export async function salvarFoto(blob, id = `foto-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`) {
  await operar('readwrite', (deposito) => deposito.put(blob, id));
  return id;
}

/** Blob da foto guardada, ou undefined se não existir. */
export async function obterFoto(id) {
  return operar('readonly', (deposito) => deposito.get(id));
}

/** URL para usar em <img>. Devolve null se a foto não existir. */
export async function urlDaFoto(id) {
  if (urls.has(id)) return urls.get(id);
  const blob = await obterFoto(id).catch(() => null);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  urls.set(id, url);
  return url;
}

/** Apaga a foto do banco e libera a objectURL que estava em memória. */
export async function apagarFoto(id) {
  if (urls.has(id)) {
    URL.revokeObjectURL(urls.get(id));
    urls.delete(id);
  }
  await operar('readwrite', (deposito) => deposito.delete(id));
}

async function todosOsIds() {
  return operar('readonly', (deposito) => deposito.getAllKeys());
}

/** Apaga fotos que nenhuma frase usa mais (sobras de remoções e trocas). */
export async function limparOrfas(idsEmUso) {
  const usados = new Set(idsEmUso);
  const limite = Date.now() - 30 * 60 * 1000;
  for (const id of await todosOsIds()) {
    // Fotos recentes podem estar num editor ainda aberto, esperando o Salvar
    const criadaEm = parseInt(String(id).split('-')[1], 36);
    if (Number.isFinite(criadaEm) && criadaEm > limite) continue;
    if (!usados.has(id)) await apagarFoto(id);
  }
}

function blobParaDataUrl(blob) {
  return new Promise((resolver, rejeitar) => {
    const leitor = new FileReader();
    leitor.onload = () => resolver(leitor.result);
    leitor.onerror = () => rejeitar(leitor.error);
    leitor.readAsDataURL(blob);
  });
}

/** Fotos em data URL, para ir dentro do backup JSON. */
export async function exportarFotos(ids) {
  const saida = {};
  for (const id of ids) {
    const blob = await obterFoto(id).catch(() => null);
    if (blob) saida[id] = await blobParaDataUrl(blob);
  }
  return saida;
}

/**
 * Grava no IndexedDB as fotos de um backup. Só aceita data URL de imagem,
 * porque o arquivo vem de fora e pode ter qualquer coisa.
 */
export async function importarFotos(mapa) {
  for (const [id, dataUrl] of Object.entries(mapa ?? {})) {
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) continue;
    const blob = await (await fetch(dataUrl)).blob();
    if (urls.has(id)) {
      URL.revokeObjectURL(urls.get(id));
      urls.delete(id);
    }
    await salvarFoto(blob, id);
  }
}
