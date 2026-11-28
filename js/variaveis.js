// Variáveis nas frases: {nome}, {curso} e as criadas pela pessoa.
// Funções puras: recebem a lista de variáveis [{ chave, rotulo, valor }].

const PADRAO = /\{(\w+)\}/g;

export function chavesDoTexto(texto) {
  return [...new Set([...texto.matchAll(PADRAO)].map((m) => m[1]))];
}

function valorDe(chave, variaveis) {
  return variaveis.find((v) => v.chave === chave)?.valor?.trim() ?? '';
}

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
  const resultado = texto.replace(PADRAO, (inteiro, chave) => {
    const valor = valorDe(chave, variaveis);
    if (valor) return valor;
    return omitirFaltantes ? '' : inteiro;
  });
  return omitirFaltantes ? arrumar(resultado) : resultado;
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
