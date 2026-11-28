// Ajuste de fonte do Palco: o maior tamanho em que a frase cabe inteira,
// sem quebrar palavra no meio. Busca binária medindo o próprio elemento.

/**
 * @param {HTMLElement} texto  elemento com a frase; ocupa 100% da largura da caixa
 * @param {HTMLElement} caixa  área disponível (tamanho do conteúdo, sem padding)
 */
export function ajustarAoEspaco(texto, caixa, { minimo = 16, maximo = 520 } = {}) {
  const estilo = getComputedStyle(caixa);
  const altura = caixa.clientHeight - parseFloat(estilo.paddingTop) - parseFloat(estilo.paddingBottom);
  const largura = caixa.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight);
  if (altura <= 0 || largura <= 0) return null;

  texto.style.overflowWrap = 'normal';
  const cabe = (tamanho) => {
    texto.style.fontSize = `${tamanho}px`;
    // scrollWidth denuncia palavra maior que a linha; scrollHeight, frase maior que a área
    return texto.scrollWidth <= largura + 0.5 && texto.scrollHeight <= altura + 0.5;
  };

  let baixo = minimo;
  let alto = Math.min(maximo, altura);
  if (!cabe(baixo)) {
    // Último recurso: uma palavra gigante (um link, por exemplo) pode quebrar
    texto.style.overflowWrap = 'anywhere';
    texto.style.fontSize = `${minimo}px`;
    return minimo;
  }
  while (alto - baixo > 0.5) {
    const meio = (baixo + alto) / 2;
    if (cabe(meio)) baixo = meio;
    else alto = meio;
  }
  const final = Math.floor(baixo * 2) / 2;
  texto.style.fontSize = `${final}px`;
  return final;
}
