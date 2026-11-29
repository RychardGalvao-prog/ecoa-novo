// Destaque da palavra falada no Palco e no "mostrar ao atendente".
//
// Como funciona: cada palavra vira um <span class="palavra"> com a posição (data-ini, data-fim)
// no texto falado. A Web Speech API manda o evento "boundary" com charIndex a cada palavra;
// a palavra daquela posição acende (classe .palavra--atual, fundo lima, sem animação).
//
// O evento falha em vários navegadores e vozes (principalmente no iPhone). Então:
//   - na primeira fala com uma voz, observamos se chegou algum boundary de palavra;
//   - se a fala começou e terminou sem nenhum, o destaque é desligado para essa voz e isso fica
//     lembrado no aparelho (localStorage "ecoa:boundary");
//   - nunca estimamos tempo por palavra: um destaque errado confunde mais do que ajuda.
//
// Quem usa: palco.js e telas/atendente.js (prepararPalavras ao abrir, aoFalarPalavras ao falar).

import { vozEmUso } from './voz.js';

const CHAVE = 'ecoa:boundary';

/** Mapa voz -> true/false guardado no aparelho. Leitura tolerante: dado estragado vira mapa vazio. */
function lerSuporte() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE)) ?? {};
  } catch {
    return {};
  }
}

function gravarSuporte(voz, funciona) {
  const mapa = lerSuporte();
  mapa[voz] = funciona;
  try {
    localStorage.setItem(CHAVE, JSON.stringify(mapa));
  } catch {}
}

/** true: funciona; false: já sabemos que não funciona; undefined: ainda não testado. */
export function destaqueFunciona() {
  return lerSuporte()[vozEmUso() ?? 'padrao'];
}

/**
 * Escreve a frase no elemento, uma palavra por <span>, guardando a posição de cada uma.
 * Palavras com hífen (sexta-feira) não quebram no hífen.
 */
export function prepararPalavras(elemento, frase) {
  const nos = [];
  let ultimo = 0;
  for (const m of frase.matchAll(/\S+/g)) {
    if (m.index > ultimo) nos.push(document.createTextNode(frase.slice(ultimo, m.index)));
    const span = document.createElement('span');
    span.className = m[0].includes('-') ? 'palavra palco-inteira' : 'palavra';
    span.dataset.ini = String(m.index);
    span.dataset.fim = String(m.index + m[0].length);
    span.textContent = m[0];
    nos.push(span);
    ultimo = m.index + m[0].length;
  }
  if (ultimo < frase.length) nos.push(document.createTextNode(frase.slice(ultimo)));
  elemento.replaceChildren(...nos);
}

/**
 * Callbacks para passar ao voz.falar(): acendem a palavra e aprendem se a voz manda boundary.
 * Se já se sabe que a voz não manda, devolve {} e nada acende.
 */
export function aoFalarPalavras(elemento) {
  const chaveVoz = vozEmUso() ?? 'padrao';
  if (lerSuporte()[chaveVoz] === false) return {};
  let atual = null;
  return {
    aoPalavra(indice) {
      const alvo = [...elemento.querySelectorAll('.palavra')].find((p) => indice >= Number(p.dataset.ini) && indice < Number(p.dataset.fim));
      if (!alvo || alvo === atual) return;
      atual?.classList.remove('palavra--atual');
      alvo.classList.add('palavra--atual');
      atual = alvo;
    },
    aoFim({ comecou, recebeuPalavra, natural }) {
      atual?.classList.remove('palavra--atual');
      atual = null;
      // Aprende "funciona" na primeira palavra recebida. Aprende "não funciona" só se a fala
      // tocou e terminou sozinha: interromper antes da primeira palavra não conta.
      if (recebeuPalavra) gravarSuporte(chaveVoz, true);
      else if (comecou && natural) gravarSuporte(chaveVoz, false);
    },
  };
}
