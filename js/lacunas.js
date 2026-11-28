// Frases com lacuna: "Onde fica {?lugares}?" tem um espaço a completar com uma opção da lista "lugares".
// Ao tocar, o app pergunta qual opção (cartões grandes) e fala a frase completa.
//
// Sintaxe no texto da frase:
//   {nome}        variável (Fase 2): valor fixo guardado pela pessoa
//   {?lugares}    lacuna (Fase 3): escolhida na hora, a cada vez que a frase é falada
// O "?" separa as duas; o padrão de variáveis (\{(\w+)\}) nunca casa com uma lacuna.
//
// Funções puras, testadas em ferramentas/testar-lacunas.mjs.

const PADRAO = /\{\?([a-z0-9_-]+)\}/gi;

/** Marcador visível de uma lacuna, usado no Palco, em títulos e aria-labels. */
export const TRACO = '___';

export function temLacuna(texto) {
  PADRAO.lastIndex = 0;
  return PADRAO.test(texto);
}

/** Ids das listas usadas no texto, na ordem em que aparecem (com repetição, uma por lacuna). */
export function lacunasDoTexto(texto) {
  return [...texto.matchAll(PADRAO)].map((m) => m[1]);
}

/** Troca cada lacuna, em ordem, pela escolha correspondente. */
export function completar(texto, escolhas) {
  let i = 0;
  return texto.replace(PADRAO, () => escolhas[i++] ?? TRACO);
}

/** Texto para mostrar sem escolha feita: cada lacuna vira um traço. */
export function comTraco(texto) {
  return texto.replace(PADRAO, TRACO);
}

/**
 * Partes para desenhar o texto no cartão e no editor.
 * @returns {{tipo:'texto', valor:string} | {tipo:'lacuna', lista:string, rotulo:string}}[]
 */
export function partesComLacuna(texto, listas) {
  const saida = [];
  let ultimo = 0;
  for (const m of texto.matchAll(PADRAO)) {
    if (m.index > ultimo) saida.push({ tipo: 'texto', valor: texto.slice(ultimo, m.index) });
    const lista = listas.find((l) => l.id === m[1]);
    saida.push({ tipo: 'lacuna', lista: m[1], rotulo: lista?.nome ?? m[1] });
    ultimo = m.index + m[0].length;
  }
  if (ultimo < texto.length) saida.push({ tipo: 'texto', valor: texto.slice(ultimo) });
  return saida;
}

/** Troca o id de uma lista em todas as lacunas do texto (usado ao importar pacotes). */
export function trocarLista(texto, de, para) {
  return texto.replace(PADRAO, (inteiro, id) => (id === de ? `{?${para}}` : inteiro));
}
