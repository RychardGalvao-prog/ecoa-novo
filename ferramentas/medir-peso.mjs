// Mede o peso do app: tudo o que o service worker baixa no primeiro acesso (a lista ARQUIVOS do sw.js),
// bruto e comprimido com gzip (como a Vercel serve). Depois do primeiro acesso, nada mais é baixado.
// Uso: node ferramentas/medir-peso.mjs
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const sw = await readFile(join(raiz, 'sw.js'), 'utf8');
const bloco = sw.slice(sw.indexOf('const ARQUIVOS'), sw.indexOf('];', sw.indexOf('const ARQUIVOS')));
const arquivos = [...bloco.matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((a) => a !== './');

const grupos = new Map();
let totalBruto = 0;
let totalGzip = 0;
for (const arquivo of arquivos) {
  const conteudo = await readFile(join(raiz, arquivo));
  // Fontes e imagens já vêm comprimidas: gzip não ajuda e a Vercel não comprime esses tipos
  const jaComprimido = /\.(woff2|png)$/.test(arquivo);
  const gz = jaComprimido ? conteudo.length : gzipSync(conteudo, { level: 9 }).length;
  const grupo = arquivo.startsWith('js/') ? 'JavaScript' : arquivo.startsWith('css/') ? 'CSS' : arquivo.includes('fontes') ? 'Fontes' : arquivo.includes('icones') ? 'Ícones (sprite)' : arquivo.includes('brand') ? 'Marca e ícones do PWA' : 'HTML e manifest';
  const atual = grupos.get(grupo) ?? { bruto: 0, gzip: 0, n: 0 };
  grupos.set(grupo, { bruto: atual.bruto + conteudo.length, gzip: atual.gzip + gz, n: atual.n + 1 });
  totalBruto += conteudo.length;
  totalGzip += gz;
}

const kb = (n) => `${(n / 1024).toFixed(1).replace('.', ',')} KB`;
console.log(`Peso do primeiro acesso (${arquivos.length} arquivos, ${(await stat(join(raiz, 'sw.js'))).size ? 'lista do sw.js' : ''})\n`);
console.log('Grupo'.padEnd(24), 'Arquivos'.padStart(8), 'Bruto'.padStart(11), 'Com gzip'.padStart(11));
for (const [grupo, v] of [...grupos].sort((a, b) => b[1].gzip - a[1].gzip)) {
  console.log(grupo.padEnd(24), String(v.n).padStart(8), kb(v.bruto).padStart(11), kb(v.gzip).padStart(11));
}
console.log('-'.repeat(56));
console.log('Total'.padEnd(24), String(arquivos.length).padStart(8), kb(totalBruto).padStart(11), kb(totalGzip).padStart(11));
