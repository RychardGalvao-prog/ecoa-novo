// Testa as frases com lacuna e a convivência com as variáveis.
// Uso: node ferramentas/testar-lacunas.mjs
import { temLacuna, lacunasDoTexto, completar, comTraco, partesComLacuna, trocarLista } from '../js/lacunas.js';
import { preencher, chavesDoTexto } from '../js/variaveis.js';

let falhas = 0;
const conferir = (descricao, obtido, esperado) => {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? 'ok   ' : 'FALHA'} ${descricao}${ok ? '' : ` -> ${JSON.stringify(obtido)} (esperado ${JSON.stringify(esperado)})`}`);
};

const listas = [{ id: 'lugares', nome: 'Lugares' }, { id: 'ru', nome: 'No RU' }];

conferir('detecta lacuna', temLacuna('Onde fica {?lugares}?'), true);
conferir('detecta de novo (regex global sem estado preso)', temLacuna('Onde fica {?lugares}?'), true);
conferir('sem lacuna', temLacuna('Oi, {nome}!'), false);
conferir('listas na ordem', lacunasDoTexto('Quero {?ru} e {?ru} no {?lugares}.'), ['ru', 'ru', 'lugares']);
conferir('completar', completar('Onde fica {?lugares}?', ['a biblioteca']), 'Onde fica a biblioteca?');
conferir('completar duas', completar('Quero {?ru} e {?ru}.', ['água', 'o almoço']), 'Quero água e o almoço.');
conferir('traço', comTraco('Onde fica {?lugares}?'), 'Onde fica ___?');
conferir('partes', partesComLacuna('Onde fica {?lugares}?', listas), [
  { tipo: 'texto', valor: 'Onde fica ' },
  { tipo: 'lacuna', lista: 'lugares', rotulo: 'Lugares' },
  { tipo: 'texto', valor: '?' },
]);
conferir('trocar id da lista', trocarLista('Quero {?ru}, no {?lugares}.', 'ru', 'ru_2'), 'Quero {?ru_2}, no {?lugares}.');
conferir('variável não enxerga lacuna', chavesDoTexto('Eu, {nome}, quero {?ru}.'), ['nome']);
conferir(
  'variável vazia + lacuna: lacuna fica para a escolha',
  preencher('Quero {?ru}, por favor.', [{ chave: 'nome', valor: '' }], { omitirFaltantes: true }),
  'Quero {?ru}, por favor.',
);

conferir(
  'variável vazia numa oração e lacuna na outra',
  preencher('Eu sou {nome}, quero {?ru}.', [{ chave: 'nome', valor: '' }], { omitirFaltantes: true }),
  'Quero {?ru}.',
);

console.log(falhas ? `\n${falhas} falha(s).` : '\nLacunas ok.');
process.exit(falhas ? 1 : 0);
