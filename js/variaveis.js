// Variáveis nas frases: {nome}, {curso} e as criadas pela pessoa.
// Funções puras: recebem a lista de variáveis [{ chave, rotulo, valor }].
// Os valores vêm do onboarding e dos Ajustes; a frase guarda só a chave, então mudar o nome
// atualiza todas as frases de uma vez. Testadas em ferramentas/testar-variaveis.mjs.
// Quem usa: estado.js, que expõe o texto pronto para falar e as partes para desenhar.

const PADRAO = /\{(\w+)\}/g;

/** Chaves usadas no texto, sem repetição. */
export function chavesDoTexto(texto) {
  return [...new Set([...texto.matchAll(PADRAO)].map((m) => m[1]))];
}

/** Valor preenchido da variável, sem espaços nas pontas. Vazio se não existir. */
function valorDe(chave, variaveis) {
  return variaveis.find((v) => v.chave === chave)?.valor?.trim() ?? '';
}

/** Nome legível da variável ("Seu nome"), para o cartão mostrar no lugar do valor vazio. */
export function rotuloDe(chave, variaveis) {
  return variaveis.find((v) => v.chave === chave)?.rotulo ?? chave;
}

/** Chaves usadas no texto que ainda não têm valor. */
export function faltando(texto, variaveis) {
  return chavesDoTexto(texto).filter((chave) => !valorDe(chave, variaveis));
}

/** Arruma espaços e pontuação que sobram quando um trecho sai. */
function arrumar(texto) {
  return texto
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.!?;:])/g, '$1')
    .replace(/([,;:])(?=[.!?])/g, '')
    .replace(/^[\s,;:.]+/, '')
    .replace(/,\s*$/, '.')
    .trim();
}

/**
 * Troca as variáveis pelos valores. Variável sem valor nunca é falada como "chave nome":
 * com omitirFaltantes ela sai do texto; sem isso, fica como está (para quem chama decidir).
 */
export function preencher(texto, variaveis, { omitirFaltantes = false } = {}) {
  const trocar = (trecho, semValor) =>
    trecho.replace(PADRAO, (inteiro, chave) => valorDe(chave, variaveis) || semValor(inteiro));
  if (!omitirFaltantes) return trocar(texto, (inteiro) => inteiro);
  if (!faltando(texto, variaveis).length) return trocar(texto, () => '');

  // Sai a oração inteira que tem a variável vazia: "Meu nome é {nome}, estudo Letras." vira "Estudo Letras."
  // As lacunas ({?lista}) têm "?" dentro; ficam protegidas para não partirem a oração ao meio.
  const lacunas = [];
  const protegido = texto.replace(/\{\?[a-z0-9_-]+\}/gi, (l) => `\u0001${lacunas.push(l) - 1}\u0001`);
  const oracoes = (protegido.match(/[^,;.!?]+[,;.!?]*/g) ?? [protegido]).map((o) =>
    o.replace(/\u0001(\d+)\u0001/g, (_, i) => lacunas[Number(i)]),
  );
  const mantidas = [];
  for (const oracao of oracoes) {
    if (faltando(oracao, variaveis).length) {
      // Se a oração removida fechava a frase (. ! ?), a anterior herda esse fechamento
      const fim = oracao.trim().match(/[.!?]+$/)?.[0];
      if (fim && mantidas.length) mantidas[mantidas.length - 1] = mantidas.at(-1).replace(/[,;]\s*$/, fim);
      continue;
    }
    mantidas.push(trocar(oracao, () => ''));
  }
  let resultado = arrumar(mantidas.join(''));
  // Se nada sobrou (a frase inteira dependia da variável), cai para tirar só a variável
  if (!resultado.replace(/[\s,;.!?]/g, '')) resultado = arrumar(trocar(texto, () => ''));
  return resultado.charAt(0).toUpperCase() + resultado.slice(1);
}

/** Partes para desenhar o texto: variáveis preenchidas ou vazias ficam marcadas. */
export function partes(texto, variaveis) {
  const saida = [];
  let ultimo = 0;
  for (const m of texto.matchAll(PADRAO)) {
    if (m.index > ultimo) saida.push({ tipo: 'texto', valor: texto.slice(ultimo, m.index) });
    const valor = valorDe(m[1], variaveis);
    saida.push({ tipo: 'variavel', chave: m[1], valor: valor || rotuloDe(m[1], variaveis), vazia: !valor });
    ultimo = m.index + m[0].length;
  }
  if (ultimo < texto.length) saida.push({ tipo: 'texto', valor: texto.slice(ultimo) });
  return saida;
}

/** Cria uma chave a partir do rótulo: "Matrícula UFMA" vira "matricula_ufma". */
export function chaveDoRotulo(rotulo, existentes = []) {
  const base =
    rotulo
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 24) || 'campo';
  let chave = base;
  let n = 2;
  while (existentes.includes(chave)) chave = `${base}_${n++}`;
  return chave;
}
