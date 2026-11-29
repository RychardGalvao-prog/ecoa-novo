// Codificador de QR Code escrito do zero, sem dependências (navegador e Node).
//
// Segue a norma ISO/IEC 18004 no modo byte (UTF-8), com os quatro níveis de
// correção de erro (L, M, Q, H) e todas as versões de 1 a 40.
//
// Etapas, na ordem em que acontecem:
//   1. Dados: o texto vira bytes UTF-8; monta-se o fluxo de bits com o
//      indicador de modo (0100), a contagem de bytes (8 ou 16 bits), os bytes,
//      o terminador, o preenchimento até o byte e os bytes 0xEC/0x11.
//   2. Blocos RS: os codewords de dados são divididos em blocos (curtos e
//      longos) e cada bloco ganha seus codewords de correção Reed-Solomon,
//      calculados em GF(256) com o polinômio 0x11D.
//   3. Intercalação: os blocos são entrelaçados codeword a codeword (primeiro
//      os dados de todos os blocos, depois a correção de todos os blocos).
//   4. Posicionamento: desenham-se os padrões de função (localizadores,
//      separadores, temporização, alinhamento, módulo escuro, áreas reservadas)
//      e os bits entram no zigue-zague de duas colunas, de baixo para cima.
//   5. Máscara: as 8 máscaras são testadas e fica a de menor penalidade
//      segundo as 4 regras da norma.
//   6. Formato e versão: grava-se a informação de formato (BCH 15,5 com
//      máscara 0x5412) e, da versão 7 em diante, a de versão (BCH 18,6).
//
// Convenção interna: modulos[y][x], com y = linha e x = coluna.
//
// Quem usa: telas/pacotes.js (QR do link de pacote, desenhado como SVG) e ferramentas/testar-qr.mjs.

// Ordem dos níveis nas tabelas abaixo e bits do nível na informação de formato.
const INDICE_NIVEL = { L: 0, M: 1, Q: 2, H: 3 };
const BITS_NIVEL = { L: 1, M: 0, Q: 3, H: 2 };

// Tabela de blocos da norma (ISO/IEC 18004, tabela 9), em forma compacta.
// Para cada versão (índice 1 a 40) e nível, guarda:
//   - CORRECAO_POR_BLOCO: quantos codewords de correção cada bloco tem;
//   - TOTAL_BLOCOS: quantos blocos existem no total.
// Junto com o total de codewords da versão (calculado em totalCodewords), isso
// determina exatamente a divisão da norma: os blocos curtos têm
// floor(total / blocos) codewords e os últimos (total % blocos) blocos têm um
// codeword de dados a mais. Ex.: 5-Q = 2 blocos de (33,15) + 2 de (34,16).
const CORRECAO_POR_BLOCO = [
  // L
  [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  // M
  [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  // Q
  [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  // H
  [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
];
const TOTAL_BLOCOS = [
  // L
  [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  // M
  [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  // Q
  [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  // H
  [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
];

// Centros dos padrões de alinhamento por versão (norma, anexo E).
// A versão 1 não tem alinhamento.
const POSICOES_ALINHAMENTO = [
  null, [],
  [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
  [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62],
  [6, 26, 46, 66], [6, 26, 48, 70], [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82], [6, 30, 58, 86], [6, 34, 62, 90],
  [6, 28, 50, 72, 94], [6, 26, 50, 74, 98], [6, 30, 54, 78, 102], [6, 28, 54, 80, 106], [6, 32, 58, 84, 110], [6, 30, 58, 86, 114], [6, 34, 62, 90, 118],
  [6, 26, 50, 74, 98, 122], [6, 30, 54, 78, 102, 126], [6, 26, 52, 78, 104, 130], [6, 30, 56, 82, 108, 134], [6, 34, 60, 86, 112, 138], [6, 30, 58, 86, 114, 142], [6, 34, 62, 90, 118, 146],
  [6, 30, 54, 78, 102, 126, 150], [6, 24, 50, 76, 102, 128, 154], [6, 28, 54, 80, 106, 132, 158], [6, 32, 58, 84, 110, 136, 162], [6, 26, 54, 82, 110, 138, 166], [6, 30, 58, 86, 114, 142, 170],
];

// ---------------------------------------------------------------------------
// Aritmética em GF(256) e Reed-Solomon
// ---------------------------------------------------------------------------

// Tabelas de exponencial e logaritmo de GF(256) com polinômio primitivo 0x11D.
// EXP é duplicada (512 posições) para evitar o "mod 255" na multiplicação.
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
(function montarTabelasGalois() {
  let valor = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = valor;
    LOG[valor] = i;
    valor <<= 1;
    if (valor & 0x100) valor ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
})();

// Multiplica dois elementos de GF(256).
function multiplicarGalois(a, b) {
  if (a === 0 || b === 0) return 0;
  return EXP[LOG[a] + LOG[b]];
}

// Polinômio gerador de grau n: produto de (x - α^i) para i = 0..n-1.
// Devolve os coeficientes do maior para o menor grau, sem o 1 líder.
const cacheGeradores = new Map();
function polinomioGerador(grau) {
  if (cacheGeradores.has(grau)) return cacheGeradores.get(grau);
  let coeficientes = [1];
  for (let i = 0; i < grau; i++) {
    const proximo = new Array(coeficientes.length + 1).fill(0);
    for (let j = 0; j < coeficientes.length; j++) {
      proximo[j] ^= coeficientes[j];
      proximo[j + 1] ^= multiplicarGalois(coeficientes[j], EXP[i]);
    }
    coeficientes = proximo;
  }
  const gerador = coeficientes.slice(1);
  cacheGeradores.set(grau, gerador);
  return gerador;
}

// Calcula os codewords de correção: resto da divisão de dados·x^n pelo gerador.
function calcularCorrecao(dados, grau) {
  const gerador = polinomioGerador(grau);
  const resto = new Array(grau).fill(0);
  for (const byte of dados) {
    const fator = byte ^ resto.shift();
    resto.push(0);
    for (let i = 0; i < grau; i++) resto[i] ^= multiplicarGalois(gerador[i], fator);
  }
  return resto;
}

// ---------------------------------------------------------------------------
// Capacidade por versão
// ---------------------------------------------------------------------------

// Tamanho do lado da matriz, em módulos.
const ladoDaVersao = (versao) => versao * 4 + 17;

// Quantos módulos sobram para dados e correção depois dos padrões de função.
function modulosDeDados(versao) {
  const lado = ladoDaVersao(versao);
  let total = lado * lado;
  total -= 3 * 64; // três localizadores 7x7 com separadores (8x8 cada)
  total -= 2 * (lado - 16); // linha e coluna de temporização fora dos localizadores
  total -= 31; // informação de formato (2 x 15) + módulo escuro
  const centros = POSICOES_ALINHAMENTO[versao].length;
  if (centros > 0) {
    // centros² alinhamentos, menos os 3 que colidiriam com os localizadores;
    // os que cruzam a temporização devolvem os módulos já descontados nela.
    const quantos = centros * centros - 3;
    total -= quantos * 25;
    total += 2 * (centros - 2) * 5;
  }
  if (versao >= 7) total -= 36; // dois blocos 6x3 de informação de versão
  return total;
}

// Total de codewords (8 bits) da versão; os bits que sobram são de "resto".
const totalCodewords = (versao) => Math.floor(modulosDeDados(versao) / 8);

// Codewords de dados (sem correção) para uma versão e nível.
function codewordsDeDados(versao, correcao) {
  const n = INDICE_NIVEL[correcao];
  return totalCodewords(versao) - CORRECAO_POR_BLOCO[n][versao] * TOTAL_BLOCOS[n][versao];
}

// Bits do indicador de contagem no modo byte.
const bitsDeContagem = (versao) => (versao <= 9 ? 8 : 16);

// Confere o nível pedido e devolve a letra maiúscula.
function validarNivel(correcao) {
  const nivel = String(correcao).toUpperCase();
  if (!(nivel in INDICE_NIVEL)) throw new Error(`Nível de correção inválido: ${correcao}`);
  return nivel;
}

// Converte texto em bytes UTF-8.
const paraBytes = (texto) => new TextEncoder().encode(String(texto));

// Menor versão em que cabem `quantidade` bytes; 0 se não couber em nenhuma.
function menorVersao(quantidade, nivel) {
  for (let versao = 1; versao <= 40; versao++) {
    const bitsNecessarios = 4 + bitsDeContagem(versao) + quantidade * 8;
    if (bitsNecessarios <= codewordsDeDados(versao, nivel) * 8) return versao;
  }
  return 0;
}

/** Número máximo de bytes que cabem no modo byte até a versão indicada. */
export function capacidadeMaxima(correcao = 'M', versaoMaxima = 40) {
  const nivel = validarNivel(correcao);
  const versao = Math.max(1, Math.min(40, Math.floor(versaoMaxima)));
  const bitsLivres = codewordsDeDados(versao, nivel) * 8 - 4 - bitsDeContagem(versao);
  return Math.floor(bitsLivres / 8);
}

/** Versão (1 a 40) que seria usada para o texto; lança erro se não couber. */
export function versaoParaTexto(texto, correcao = 'M') {
  const nivel = validarNivel(correcao);
  const versao = menorVersao(paraBytes(texto).length, nivel);
  if (!versao) throw new Error('Texto grande demais para um QR Code.');
  return versao;
}

// ---------------------------------------------------------------------------
// Etapa 1: fluxo de dados
// ---------------------------------------------------------------------------

// Monta os codewords de dados (modo byte) já com terminador e preenchimento.
function montarCodewordsDeDados(bytes, versao, nivel) {
  const capacidadeBits = codewordsDeDados(versao, nivel) * 8;
  const bits = [];
  const anexar = (valor, quantidade) => {
    for (let i = quantidade - 1; i >= 0; i--) bits.push((valor >>> i) & 1);
  };
  anexar(0b0100, 4); // indicador do modo byte
  anexar(bytes.length, bitsDeContagem(versao));
  for (const byte of bytes) anexar(byte, 8);
  anexar(0, Math.min(4, capacidadeBits - bits.length)); // terminador
  anexar(0, (8 - (bits.length % 8)) % 8); // completa o último byte
  for (let preenchimento = 0xec; bits.length < capacidadeBits; preenchimento ^= 0xec ^ 0x11) {
    anexar(preenchimento, 8); // alterna 0xEC e 0x11
  }
  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    codewords.push(byte);
  }
  return codewords;
}

// ---------------------------------------------------------------------------
// Etapas 2 e 3: blocos Reed-Solomon e intercalação
// ---------------------------------------------------------------------------

// Divide os dados em blocos, calcula a correção de cada um e entrelaça tudo.
function montarSequenciaFinal(dados, versao, nivel) {
  const n = INDICE_NIVEL[nivel];
  const quantosBlocos = TOTAL_BLOCOS[n][versao];
  const correcaoPorBloco = CORRECAO_POR_BLOCO[n][versao];
  const total = totalCodewords(versao);
  const blocosCurtos = quantosBlocos - (total % quantosBlocos);
  const dadosNoCurto = Math.floor(total / quantosBlocos) - correcaoPorBloco;

  const blocos = [];
  let inicio = 0;
  for (let i = 0; i < quantosBlocos; i++) {
    const tamanho = dadosNoCurto + (i < blocosCurtos ? 0 : 1);
    const parte = dados.slice(inicio, inicio + tamanho);
    inicio += tamanho;
    blocos.push({ dados: parte, correcao: calcularCorrecao(parte, correcaoPorBloco) });
  }

  const sequencia = [];
  for (let i = 0; i <= dadosNoCurto; i++) {
    for (const bloco of blocos) if (i < bloco.dados.length) sequencia.push(bloco.dados[i]);
  }
  for (let i = 0; i < correcaoPorBloco; i++) {
    for (const bloco of blocos) sequencia.push(bloco.correcao[i]);
  }
  return sequencia;
}

// ---------------------------------------------------------------------------
// Etapa 4: padrões de função e posicionamento
// ---------------------------------------------------------------------------

// Cria a matriz com os padrões de função e marca quais módulos são reservados.
function desenharPadroesDeFuncao(versao) {
  const lado = ladoDaVersao(versao);
  const modulos = Array.from({ length: lado }, () => new Array(lado).fill(false));
  const funcao = Array.from({ length: lado }, () => new Array(lado).fill(false));
  const pintar = (x, y, escuro) => {
    modulos[y][x] = escuro;
    funcao[y][x] = true;
  };

  // Temporização: linha 6 e coluna 6 alternando escuro/claro.
  for (let i = 0; i < lado; i++) {
    pintar(6, i, i % 2 === 0);
    pintar(i, 6, i % 2 === 0);
  }

  // Localizadores com separador branco em volta (9x9 recortado na borda).
  const localizador = (cx, cy) => {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= lado || y >= lado) continue;
        const distancia = Math.max(Math.abs(dx), Math.abs(dy));
        pintar(x, y, distancia !== 2 && distancia !== 4);
      }
    }
  };
  localizador(3, 3);
  localizador(lado - 4, 3);
  localizador(3, lado - 4);

  // Alinhamentos 5x5, exceto nos três cantos ocupados pelos localizadores.
  const centros = POSICOES_ALINHAMENTO[versao];
  const ultimo = centros.length - 1;
  centros.forEach((cy, i) => {
    centros.forEach((cx, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === ultimo) || (i === ultimo && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          pintar(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    });
  });

  // Reserva as áreas de formato (valores gravados depois) e o módulo escuro.
  for (let i = 0; i < 9; i++) {
    if (!funcao[8][i]) pintar(i, 8, false);
    if (!funcao[i][8]) pintar(8, i, false);
  }
  for (let i = 0; i < 8; i++) {
    pintar(lado - 1 - i, 8, false);
    pintar(8, lado - 1 - i, false);
  }
  pintar(8, lado - 8, true); // módulo escuro fixo

  // Reserva as áreas de versão (6x3 em dois cantos) a partir da versão 7.
  if (versao >= 7) {
    for (let i = 0; i < 18; i++) {
      const a = lado - 11 + (i % 3);
      const b = Math.floor(i / 3);
      pintar(a, b, false);
      pintar(b, a, false);
    }
  }
  return { lado, modulos, funcao };
}

// Coloca os bits no zigue-zague: pares de colunas da direita para a esquerda,
// subindo e descendo alternadamente, pulando a coluna 6 (temporização).
function posicionarDados(modulos, funcao, sequencia) {
  const lado = modulos.length;
  const totalBits = sequencia.length * 8;
  let indice = 0;
  for (let direita = lado - 1; direita >= 1; direita -= 2) {
    if (direita === 6) direita = 5;
    const subindo = ((direita + 1) & 2) === 0;
    for (let passo = 0; passo < lado; passo++) {
      const y = subindo ? lado - 1 - passo : passo;
      for (let j = 0; j < 2; j++) {
        const x = direita - j;
        if (funcao[y][x]) continue;
        // Bits de resto (além da sequência) ficam claros antes da máscara.
        if (indice < totalBits) {
          modulos[y][x] = ((sequencia[indice >>> 3] >>> (7 - (indice & 7))) & 1) === 1;
        }
        indice++;
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Etapa 5: máscaras e penalidade
// ---------------------------------------------------------------------------

// As 8 condições de máscara da norma (x = coluna, y = linha).
const CONDICOES_MASCARA = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

// Inverte os módulos de dados onde a condição da máscara é verdadeira.
// Aplicar duas vezes desfaz a máscara.
function aplicarMascara(modulos, funcao, mascara) {
  const condicao = CONDICOES_MASCARA[mascara];
  for (let y = 0; y < modulos.length; y++) {
    for (let x = 0; x < modulos.length; x++) {
      if (!funcao[y][x] && condicao(x, y)) modulos[y][x] = !modulos[y][x];
    }
  }
}

// Soma as 4 regras de penalidade da norma para a matriz já mascarada.
function calcularPenalidade(modulos) {
  const lado = modulos.length;
  let penalidade = 0;
  const em = (x, y) => modulos[y][x];

  // Regras 1 e 3 olham linhas e colunas; percorre os dois sentidos.
  for (let sentido = 0; sentido < 2; sentido++) {
    const ler = sentido === 0 ? (i, j) => em(j, i) : (i, j) => em(i, j);
    for (let i = 0; i < lado; i++) {
      // Regra 1: sequências de 5 ou mais módulos da mesma cor (3 + excesso).
      let corrida = 1;
      for (let j = 1; j < lado; j++) {
        if (ler(i, j) === ler(i, j - 1)) {
          corrida++;
        } else {
          if (corrida >= 5) penalidade += 3 + (corrida - 5);
          corrida = 1;
        }
      }
      if (corrida >= 5) penalidade += 3 + (corrida - 5);

      // Regra 3: padrão 1:1:3:1:1 com 4 claros de um dos lados (40 cada).
      // Fora da matriz conta como claro (zona de silêncio).
      const lerOuClaro = (j) => (j >= 0 && j < lado ? ler(i, j) : false);
      for (let j = -4; j < lado; j++) {
        const nucleo =
          lerOuClaro(j) && !lerOuClaro(j + 1) && lerOuClaro(j + 2) && lerOuClaro(j + 3) &&
          lerOuClaro(j + 4) && !lerOuClaro(j + 5) && lerOuClaro(j + 6);
        if (!nucleo) continue;
        const clarosAntes = !lerOuClaro(j - 1) && !lerOuClaro(j - 2) && !lerOuClaro(j - 3) && !lerOuClaro(j - 4);
        const clarosDepois = !lerOuClaro(j + 7) && !lerOuClaro(j + 8) && !lerOuClaro(j + 9) && !lerOuClaro(j + 10);
        if (clarosAntes || clarosDepois) penalidade += 40;
      }
    }
  }

  // Regra 2: cada bloco 2x2 da mesma cor vale 3.
  for (let y = 0; y < lado - 1; y++) {
    for (let x = 0; x < lado - 1; x++) {
      const cor = em(x, y);
      if (cor === em(x + 1, y) && cor === em(x, y + 1) && cor === em(x + 1, y + 1)) penalidade += 3;
    }
  }

  // Regra 4: proporção de escuros; 10 pontos a cada 5% de desvio de 50%.
  let escuros = 0;
  for (const linha of modulos) for (const modulo of linha) if (modulo) escuros++;
  const total = lado * lado;
  penalidade += Math.floor(Math.abs(escuros * 100 - total * 50) / (total * 5)) * 10;
  return penalidade;
}

// ---------------------------------------------------------------------------
// Etapa 6: informação de formato e de versão
// ---------------------------------------------------------------------------

// 15 bits de formato: nível (2) + máscara (3) + BCH(15,5), com máscara 0x5412.
function bitsDeFormato(nivel, mascara) {
  const dados = (BITS_NIVEL[nivel] << 3) | mascara;
  let resto = dados;
  for (let i = 0; i < 10; i++) resto = (resto << 1) ^ ((resto >>> 9) * 0x537);
  return ((dados << 10) | resto) ^ 0x5412;
}

// Grava as duas cópias da informação de formato (bit 0 = menos significativo).
function gravarFormato(modulos, nivel, mascara) {
  const lado = modulos.length;
  const bits = bitsDeFormato(nivel, mascara);
  const bit = (i) => ((bits >>> i) & 1) === 1;
  // Cópia 1: em volta do localizador superior esquerdo.
  for (let i = 0; i <= 5; i++) modulos[i][8] = bit(i);
  modulos[7][8] = bit(6);
  modulos[8][8] = bit(7);
  modulos[8][7] = bit(8);
  for (let i = 9; i < 15; i++) modulos[8][14 - i] = bit(i);
  // Cópia 2: dividida entre o canto superior direito e o inferior esquerdo.
  for (let i = 0; i < 8; i++) modulos[8][lado - 1 - i] = bit(i);
  for (let i = 8; i < 15; i++) modulos[lado - 15 + i][8] = bit(i);
  modulos[lado - 8][8] = true; // módulo escuro
}

// 18 bits de versão: versão (6) + BCH(18,6) com gerador 0x1F25.
function bitsDeVersao(versao) {
  let resto = versao;
  for (let i = 0; i < 12; i++) resto = (resto << 1) ^ ((resto >>> 11) * 0x1f25);
  return (versao << 12) | resto;
}

// Grava os dois blocos 6x3 de versão (acima do inferior esquerdo e à esquerda
// do superior direito), espelhados entre si.
function gravarVersao(modulos, versao) {
  if (versao < 7) return;
  const lado = modulos.length;
  const bits = bitsDeVersao(versao);
  for (let i = 0; i < 18; i++) {
    const escuro = ((bits >>> i) & 1) === 1;
    const a = lado - 11 + (i % 3);
    const b = Math.floor(i / 3);
    modulos[b][a] = escuro; // canto superior direito
    modulos[a][b] = escuro; // canto inferior esquerdo
  }
}

// ---------------------------------------------------------------------------
// API pública
// ---------------------------------------------------------------------------

/**
 * Gera a matriz do QR Code para o texto (modo byte, UTF-8).
 * Devolve { tamanho, modulos }, com modulos[linha][coluna] = true se escuro.
 */
export function gerarMatriz(texto, { correcao = 'M' } = {}) {
  const nivel = validarNivel(correcao);
  const bytes = paraBytes(texto);
  const versao = menorVersao(bytes.length, nivel);
  if (!versao) throw new Error('Texto grande demais para um QR Code.');

  const dados = montarCodewordsDeDados(bytes, versao, nivel);
  const sequencia = montarSequenciaFinal(dados, versao, nivel);
  const { lado, modulos, funcao } = desenharPadroesDeFuncao(versao);
  posicionarDados(modulos, funcao, sequencia);

  // Testa cada máscara (com formato gravado, como manda a norma) e fica com a
  // de menor penalidade; empate fica com a de número menor.
  let melhorMascara = 0;
  let menorPenalidade = Infinity;
  for (let mascara = 0; mascara < 8; mascara++) {
    aplicarMascara(modulos, funcao, mascara);
    gravarFormato(modulos, nivel, mascara);
    gravarVersao(modulos, versao);
    const penalidade = calcularPenalidade(modulos);
    if (penalidade < menorPenalidade) {
      menorPenalidade = penalidade;
      melhorMascara = mascara;
    }
    aplicarMascara(modulos, funcao, mascara); // desfaz para testar a próxima
  }
  aplicarMascara(modulos, funcao, melhorMascara);
  gravarFormato(modulos, nivel, melhorMascara);
  gravarVersao(modulos, versao);

  return { tamanho: lado, modulos };
}

// Escapa texto para uso dentro de XML.
function escaparXml(texto) {
  return String(texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Desenha a matriz como SVG leve: fundo branco e um único <path> com os
 * módulos escuros agrupados em retângulos horizontais por linha.
 */
export function paraSvg(matriz, { margem = 4, corEscura = 'currentColor', titulo = '' } = {}) {
  const { tamanho, modulos } = matriz;
  const total = tamanho + margem * 2;
  let caminho = '';
  for (let y = 0; y < tamanho; y++) {
    let x = 0;
    while (x < tamanho) {
      if (!modulos[y][x]) {
        x++;
        continue;
      }
      const inicio = x;
      while (x < tamanho && modulos[y][x]) x++;
      caminho += `M${inicio + margem} ${y + margem}h${x - inicio}v1h-${x - inicio}z`;
    }
  }
  const rotulo = titulo ? `<title>${escaparXml(titulo)}</title>` : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" ` +
    `shape-rendering="crispEdges" role="img">${rotulo}` +
    `<rect width="${total}" height="${total}" fill="#fff"/>` +
    `<path fill="${escaparXml(corEscura)}" d="${caminho}"/></svg>`
  );
}
