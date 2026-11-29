// Cor: contraste WCAG e paleta gerada a partir da cor de destaque do usuário.
// Funções puras (rodam também no Node, para o verificador de contraste).
// A paleta gerada garante AA na interface e AAA no texto das frases, em claro e escuro.
// O alto contraste não usa esta paleta: tem cores fixas em tokens.css.
// Quem usa: app.js (aplica a paleta), telas/ajustes.js (lista de destaques) e
// ferramentas/verificar-contraste.mjs.

/** Converte "#rgb" ou "#rrggbb" em [r, g, b] de 0 a 255. */
export function hexParaRgb(hex) {
  let h = hex.replace('#', '').trim();
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Converte [r, g, b] em "#rrggbb", arredondando e limitando cada canal. */
export function rgbParaHex([r, g, b]) {
  return '#' + [r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
}

/** Luminância relativa da cor, pela fórmula da WCAG 2. */
export function luminancia(hex) {
  const [r, g, b] = hexParaRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razão de contraste WCAG entre duas cores (de 1 a 21). AA pede 4.5, AAA pede 7. */
export function contraste(a, b) {
  const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Mistura a com b; proporcao = quanto de b entra (0 a 1). */
export function misturar(a, b, proporcao) {
  const ra = hexParaRgb(a);
  const rb = hexParaRgb(b);
  return rgbParaHex(ra.map((v, i) => v + (rb[i] - v) * proporcao));
}

/** Empurra a cor para o preto ou o branco até atingir o contraste mínimo contra o fundo. */
export function garantirContraste(cor, fundo, minimo) {
  if (contraste(cor, fundo) >= minimo) return cor;
  const alvo = luminancia(fundo) > 0.18 ? '#000000' : '#ffffff';
  for (let p = 0.04; p <= 1; p += 0.04) {
    const tentativa = misturar(cor, alvo, p);
    if (contraste(tentativa, fundo) >= minimo) return tentativa;
  }
  return alvo;
}

/** Escolhe, entre candidatas, a cor de texto que dá mais contraste sobre o fundo. */
function melhorTexto(fundo, candidatas) {
  return candidatas.reduce((melhor, c) => (contraste(c, fundo) > contraste(melhor, fundo) ? c : melhor));
}

/** Aceita só "#rgb" ou "#rrggbb": a cor vem do seletor ou de um backup externo. */
export function corValida(valor) {
  return typeof valor === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(valor.trim());
}

/**
 * Gera as variáveis --cor-* a partir do destaque, para o tema claro ou escuro.
 * Todo par de texto é ajustado até passar no contraste exigido.
 */
export function gerarPaleta(destaque, tema) {
  if (tema === 'escuro') {
    const fundo = garantirContraste(misturar(destaque, '#06100a', 0.84), '#eeeae0', 12);
    const papel = misturar(fundo, destaque, 0.12);
    const papel2 = misturar(fundo, '#000000', 0.3);
    const tinta = garantirContraste(misturar('#f1ede4', destaque, 0.06), papel, 9);
    const quadro1 = garantirContraste(misturar(destaque, '#ffffff', 0.72), fundo, 9);
    const quadro2 = garantirContraste(misturar(quadro1, fundo, 0.32), fundo, 4.5);
    const quadro3 = misturar(quadro1, fundo, 0.55);
    const sobre3 = melhorTexto(quadro3, [misturar(fundo, '#000000', 0.6), '#ffffff']);
    return {
      '--cor-fundo': fundo,
      '--cor-papel': papel,
      '--cor-papel-2': papel2,
      '--cor-tinta': tinta,
      '--cor-tinta-suave': garantirContraste(misturar(tinta, fundo, 0.3), papel, 4.8),
      '--cor-linha': misturar(fundo, quadro1, 0.22),
      '--cor-linha-forte': garantirContraste(misturar(quadro1, fundo, 0.35), fundo, 3.2),
      '--cor-quadro-1': quadro1,
      '--cor-sobre-quadro-1': garantirContraste(fundo, quadro1, 7),
      '--cor-quadro-2': quadro2,
      '--cor-sobre-quadro-2': garantirContraste(fundo, quadro2, 4.5),
      '--cor-quadro-3': quadro3,
      '--cor-sobre-quadro-3': garantirContraste(sobre3, quadro3, 4.5),
      '--cor-foco-anel': fundo,
      '--cor-eco-1': quadro2,
      '--cor-eco-2': quadro3,
      // Tons de cartão de frase: texto AAA
      '--cor-tom-medio': garantirContraste(quadro2, fundo, 7),
      '--cor-sobre-tom-medio': fundo,
      '--cor-tom-claro': garantirContraste(misturar(quadro1, fundo, 0.45), '#04110a', 7.2),
      '--cor-sobre-tom-claro': '#04110a',
    };
  }

  const fundo = misturar('#eae4d7', destaque, 0.07);
  const papel = misturar('#f7f3ea', destaque, 0.03);
  const papel2 = misturar('#ddd6c5', destaque, 0.08);
  const quadro1 = garantirContraste(destaque, papel, 8);
  const tinta = garantirContraste(misturar(quadro1, '#000000', 0.1), papel2, 8.5);
  const quadro2 = garantirContraste(misturar(quadro1, fundo, 0.3), papel, 4.6);
  const quadro3 = misturar(quadro1, fundo, 0.55);
  return {
    '--cor-fundo': fundo,
    '--cor-papel': papel,
    '--cor-papel-2': papel2,
    '--cor-tinta': tinta,
    '--cor-tinta-suave': garantirContraste(misturar(tinta, fundo, 0.32), fundo, 4.8),
    '--cor-linha': misturar(fundo, quadro1, 0.25),
    '--cor-linha-forte': garantirContraste(misturar(quadro1, fundo, 0.3), fundo, 3.2),
    '--cor-quadro-1': quadro1,
    '--cor-sobre-quadro-1': garantirContraste(papel, quadro1, 7),
    '--cor-quadro-2': quadro2,
    '--cor-sobre-quadro-2': garantirContraste(papel, quadro2, 4.5),
    '--cor-quadro-3': quadro3,
    '--cor-sobre-quadro-3': garantirContraste(misturar(tinta, '#000000', 0.3), quadro3, 4.5),
    '--cor-foco-anel': tinta,
    '--cor-eco-1': quadro2,
    '--cor-eco-2': quadro3,
    // Tons de cartão de frase: texto AAA
    '--cor-tom-medio': garantirContraste(quadro2, papel, 7.2),
    '--cor-sobre-tom-medio': papel,
    '--cor-tom-claro': garantirContraste(quadro3, '#08130d', 7.2),
    '--cor-sobre-tom-claro': '#08130d',
  };
}

/** Destaques prontos. null é o verde oficial do Ecoa. */
export const DESTAQUES = [
  { id: 'ecoa', nome: 'Ecoa', cor: null, amostra: '#15402a' },
  { id: 'oceano', nome: 'Oceano', cor: '#1d5566', amostra: '#1d5566' },
  { id: 'ameixa', nome: 'Ameixa', cor: '#6a2c5a', amostra: '#6a2c5a' },
  { id: 'ferrugem', nome: 'Ferrugem', cor: '#9a3f1c', amostra: '#9a3f1c' },
  { id: 'mostarda', nome: 'Mostarda', cor: '#86650a', amostra: '#86650a' },
  { id: 'grafite', nome: 'Grafite', cor: '#363b3d', amostra: '#363b3d' },
];
