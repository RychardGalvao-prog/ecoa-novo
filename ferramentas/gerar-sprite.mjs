// Junta os SVGs de assets/icones num único sprite com <symbol>.
// Rodar só quando um ícone for adicionado: node ferramentas/gerar-sprite.mjs
// O app usa o sprite por <use href="assets/icones/sprite.svg#i-nome"> (ver icone() em js/interface.js).
// Depois de gerar, suba a versão do cache no sw.js para o sprite novo chegar a quem já instalou.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pasta = fileURLToPath(new URL('../assets/icones/', import.meta.url));
const arquivos = (await readdir(pasta)).filter((nome) => nome.endsWith('.svg') && nome !== 'sprite.svg').sort();

const simbolos = [];
for (const nome of arquivos) {
  const svg = await readFile(join(pasta, nome), 'utf8');
  const caixa = svg.match(/viewBox="([^"]+)"/)?.[1] ?? '0 0 256 256';
  const miolo = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  simbolos.push(`<symbol id="i-${nome.replace('.svg', '')}" viewBox="${caixa}">${miolo}</symbol>`);
}

const sprite = `<svg xmlns="http://www.w3.org/2000/svg">\n${simbolos.join('\n')}\n</svg>\n`;
await writeFile(join(pasta, 'sprite.svg'), sprite);
console.log(`sprite.svg com ${simbolos.length} ícones`);
