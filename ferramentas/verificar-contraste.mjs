// Confere o contraste WCAG dos pares de cor usados na interface, nos três temas.
// Uso: node ferramentas/verificar-contraste.mjs
// Lê as cores de css/tokens.css e mede com js/cor.js (a mesma conta usada para a cor de destaque).
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { contraste } from '../js/cor.js';

const css = await readFile(fileURLToPath(new URL('../css/tokens.css', import.meta.url)), 'utf8');

function lerTema(seletor) {
  const inicio = css.indexOf(seletor);
  const bloco = css.slice(css.indexOf('{', inicio) + 1, css.indexOf('}', inicio));
  const vars = {};
  for (const [, nome, valor] of bloco.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,6})\s*;/g)) vars[nome] = valor;
  return vars;
}

// [frente, fundo, mínimo, descrição]
const pares = [
  ['cor-tinta', 'cor-papel', 7, 'texto das frases (AAA)'],
  ['cor-tinta', 'cor-fundo', 7, 'texto sobre o fundo (AAA)'],
  ['cor-tinta', 'cor-papel-2', 7, 'texto em campos'],
  ['cor-tinta-suave', 'cor-fundo', 4.5, 'texto secundário'],
  ['cor-tinta-suave', 'cor-papel', 4.5, 'texto secundário no cartão'],
  ['cor-linha-forte', 'cor-fundo', 3, 'contorno de controle'],
  ['cor-sobre-quadro-1', 'cor-quadro-1', 7, 'frase em destaque (AAA)'],
  ['cor-sobre-quadro-2', 'cor-quadro-2', 4.5, 'resposta rápida, tom médio'],
  ['cor-sobre-quadro-3', 'cor-quadro-3', 4.5, 'resposta rápida, tom claro'],
  ['cor-sobre-voz', 'cor-voz', 7, 'texto durante a fala (AAA)'],
  ['cor-sobre-tom-medio', 'cor-tom-medio', 7, 'frase em cartão de tom médio (AAA)'],
  ['cor-sobre-tom-claro', 'cor-tom-claro', 7, 'frase em cartão de tom claro (AAA)'],
  ['cor-tinta', 'cor-fundo', 7, 'frase em cartão de contorno (AAA)'],
  ['cor-perigo', 'cor-fundo', 4.5, 'ação de remover'],
  ['cor-perigo', 'cor-papel', 4.5, 'ação de remover no diálogo'],
  ['cor-foco-anel', 'cor-foco', 3, 'anel de foco interno e externo'],
];

let falhas = 0;
for (const [tema, seletor] of [['claro', ':root,'], ['escuro', "[data-tema='escuro']"], ['contraste', "[data-tema='contraste']"]]) {
  const vars = lerTema(seletor);
  console.log(`\nTema ${tema}`);
  for (const [frente, fundo, minimo, descricao] of pares) {
    const valor = contraste(vars[frente], vars[fundo]);
    const ok = valor >= minimo;
    if (!ok) falhas++;
    console.log(`  ${ok ? 'ok   ' : 'FALHA'} ${valor.toFixed(2).padStart(5)} (mín ${minimo})  ${descricao}`);
  }
}
process.exit(falhas ? 1 : 0);
