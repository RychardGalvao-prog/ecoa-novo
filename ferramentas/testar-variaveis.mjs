// Testa as variáveis nas frases, em especial o "Falar sem essa parte".
// Uso: node ferramentas/testar-variaveis.mjs
import { preencher, faltando, chaveDoRotulo } from '../js/variaveis.js';

const vars = [
  { chave: 'nome', rotulo: 'Nome', valor: '' },
  { chave: 'curso', rotulo: 'Curso', valor: 'Letras' },
  { chave: 'matricula', rotulo: 'Matrícula', valor: '' },
];

const casos = [
  // [texto, omitir, esperado]
  ['Meu nome é {nome}, estudo {curso}.', false, 'Meu nome é {nome}, estudo Letras.'],
  ['Meu nome é {nome}, estudo {curso}.', true, 'Estudo Letras.'],
  ['Estudo {curso}, meu nome é {nome}.', true, 'Estudo Letras.'],
  ['Oi, {nome}! Tudo bem?', true, 'Oi! Tudo bem?'],
  ['Minha matrícula é {matricula}.', true, 'Minha matrícula é.'],
  ['Estudo {curso}.', true, 'Estudo Letras.'],
  ['Sem variável nenhuma.', true, 'Sem variável nenhuma.'],
  ['Eu sou {nome}. Estudo {curso}. Prazer!', true, 'Estudo Letras. Prazer!'],
];

let falhas = 0;
for (const [texto, omitir, esperado] of casos) {
  const obtido = preencher(texto, vars, { omitirFaltantes: omitir });
  const ok = obtido === esperado;
  if (!ok) falhas++;
  console.log(`${ok ? 'ok   ' : 'FALHA'} ${JSON.stringify(texto)} -> ${JSON.stringify(obtido)}${ok ? '' : ` (esperado ${JSON.stringify(esperado)})`}`);
}

const conferir = (descricao, condicao) => {
  if (!condicao) falhas++;
  console.log(`${condicao ? 'ok   ' : 'FALHA'} ${descricao}`);
};
conferir('faltando lista só as vazias', JSON.stringify(faltando('{nome} {curso} {matricula}', vars)) === '["nome","matricula"]');
conferir('chave a partir do rótulo', chaveDoRotulo('Matrícula UFMA') === 'matricula_ufma');
conferir('chave repetida ganha número', chaveDoRotulo('Nome', ['nome']) === 'nome_2');

console.log(falhas ? `\n${falhas} falha(s).` : '\nVariáveis ok.');
process.exit(falhas ? 1 : 0);
