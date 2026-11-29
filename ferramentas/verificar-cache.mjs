// Confere se todo arquivo que o app usa está na lista de cache do sw.js, e vice-versa.
// Uso: node ferramentas/verificar-cache.mjs
import { readFile, readdir, stat } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const sw = await readFile(join(raiz, 'sw.js'), 'utf8');
const bloco = sw.slice(sw.indexOf('const ARQUIVOS'), sw.indexOf('];', sw.indexOf('const ARQUIVOS')));
const lista = [...bloco.matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((a) => a !== './');

async function arquivos(pasta) {
  const saida = [];
  for (const nome of await readdir(join(raiz, pasta))) {
    const caminho = join(pasta, nome);
    if ((await stat(join(raiz, caminho))).isDirectory()) saida.push(...(await arquivos(caminho)));
    else saida.push(caminho.split(sep).join('/'));
  }
  return saida;
}

// O que o app precisa em runtime: CSS, JS do app, fontes, sprite e a marca usada
const usados = [
  'index.html',
  'manifest.webmanifest',
  ...(await arquivos('css')),
  ...(await arquivos('js')),
  ...(await arquivos('assets/fontes')).filter((a) => a.endsWith('.woff2')),
  'assets/icones/sprite.svg',
];

let problemas = 0;
for (const a of usados) {
  if (!lista.includes(a)) {
    console.log(`FALTA no cache: ${a}`);
    problemas++;
  }
}
for (const a of lista) {
  try {
    await stat(join(raiz, a));
  } catch {
    console.log(`NÃO EXISTE: ${a}`);
    problemas++;
  }
}
// Todo módulo do app precisa de <link rel="modulepreload"> no index.html (carrega em paralelo)
const html = await readFile(join(raiz, 'index.html'), 'utf8');
for (const a of usados.filter((x) => x.startsWith('js/') && x !== 'js/tema-inicial.js')) {
  if (!html.includes(`rel="modulepreload" href="${a}"`)) {
    console.log(`SEM modulepreload no index.html: ${a}`);
    problemas++;
  }
}
const versao = sw.match(/const VERSAO = '([^']+)'/)?.[1];
console.log(problemas ? `${problemas} problema(s).` : `Cache ${versao} completo: ${lista.length} arquivos.`);
process.exit(problemas ? 1 : 0);
