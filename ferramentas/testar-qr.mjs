// Testa o codificador de QR Code (js/qr.js) com um decodificador mínimo próprio.
// Uso: node ferramentas/testar-qr.mjs
//
// O decodificador abaixo NÃO reaproveita o código do codificador: reconstrói os
// módulos de função com a fórmula de alinhamento (e não com a tabela), lê e
// valida formato e versão pelo resto da divisão BCH, desfaz a máscara, lê o
// zigue-zague, desfaz a intercalação, confere que a síndrome Reed-Solomon de
// cada bloco é zero e, por fim, interpreta o modo byte como UTF-8.
import { gerarMatriz, capacidadeMaxima, versaoParaTexto, paraSvg } from '../js/qr.js';

let falhas = 0;
const conferir = (descricao, condicao, detalhe = '') => {
  if (!condicao) falhas++;
  console.log(`${condicao ? 'ok   ' : 'FALHA'} ${descricao}${condicao || !detalhe ? '' : ` -> ${detalhe}`}`);
};

// ---------------------------------------------------------------------------
// GF(256) para a síndrome
// ---------------------------------------------------------------------------
const EXP = new Array(512);
const LOG = new Array(256);
{
  let v = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = v;
    LOG[v] = i;
    v = (v << 1) ^ (v & 0x80 ? 0x11d : 0);
    v &= 0xff;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
}
const mult = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

// Avalia o polinômio do bloco (coeficiente 0 = maior grau) em α^i, i = 0..n-1.
function sindromeZero(bloco, n) {
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (const c of bloco) s = mult(s, EXP[i]) ^ c;
    if (s !== 0) return false;
  }
  return true;
}

// Resto da divisão polinomial binária (para validar BCH).
function restoBinario(valor, gerador) {
  const grauGerador = 31 - Math.clz32(gerador);
  while (valor && 31 - Math.clz32(valor) >= grauGerador) {
    valor ^= gerador << (31 - Math.clz32(valor) - grauGerador);
  }
  return valor;
}

// ---------------------------------------------------------------------------
// Tabela de blocos (cópia da norma, mesma forma compacta: correção por bloco e
// total de blocos, ordem L, M, Q, H). O total de codewords vem da contagem dos
// módulos livres do próprio decodificador.
// ---------------------------------------------------------------------------
const NIVEIS = ['L', 'M', 'Q', 'H'];
const ECC = [
  [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
];
const BLOCOS = [
  [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
];

// Centros de alinhamento pela fórmula (independente da tabela do codificador).
function centrosAlinhamento(versao) {
  if (versao === 1) return [];
  const quantos = Math.floor(versao / 7) + 2;
  const lado = versao * 4 + 17;
  const passo = versao === 32 ? 26 : Math.ceil((versao * 4 + 4) / (quantos * 2 - 2)) * 2;
  const centros = [6];
  for (let pos = lado - 7; centros.length < quantos; pos -= passo) centros.splice(1, 0, pos);
  return centros;
}

// Mapa de módulos de função (true = reservado).
function mapaDeFuncao(versao) {
  const lado = versao * 4 + 17;
  const f = Array.from({ length: lado }, () => new Array(lado).fill(false));
  const marcar = (x0, y0, w, h) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (x >= 0 && y >= 0 && x < lado && y < lado) f[y][x] = true;
  };
  marcar(0, 0, 9, 9); // localizador + separador + formato (sup. esq.)
  marcar(lado - 8, 0, 8, 9); // sup. dir. + formato
  marcar(0, lado - 8, 9, 8); // inf. esq. + formato + módulo escuro
  marcar(6, 0, 1, lado); // temporização vertical
  marcar(0, 6, lado, 1); // temporização horizontal
  const c = centrosAlinhamento(versao);
  const u = c.length - 1;
  c.forEach((cy, i) => c.forEach((cx, j) => {
    // Os três cantos colidiriam com os localizadores e não recebem alinhamento.
    if ((i === 0 && (j === 0 || j === u)) || (i === u && j === 0)) return;
    marcar(cx - 2, cy - 2, 5, 5);
  }));
  if (versao >= 7) {
    marcar(lado - 11, 0, 3, 6);
    marcar(0, lado - 11, 6, 3);
  }
  return f;
}

const MASCARAS = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

// Decodifica a matriz; lança erro com motivo se algo estiver errado.
function decodificar({ tamanho, modulos }) {
  if ((tamanho - 17) % 4 !== 0) throw new Error(`tamanho inválido ${tamanho}`);
  const versao = (tamanho - 17) / 4;
  const m = (x, y) => (modulos[y][x] ? 1 : 0);

  // 1. Formato: duas cópias, bit i nas posições da norma.
  let f1 = 0;
  let f2 = 0;
  const pos1 = [];
  for (let i = 0; i <= 5; i++) pos1.push([8, i]);
  pos1.push([8, 7], [8, 8], [7, 8]);
  for (let i = 9; i < 15; i++) pos1.push([14 - i, 8]);
  const pos2 = [];
  for (let i = 0; i < 8; i++) pos2.push([tamanho - 1 - i, 8]);
  for (let i = 8; i < 15; i++) pos2.push([8, tamanho - 15 + i]);
  pos1.forEach(([x, y], i) => (f1 |= m(x, y) << i));
  pos2.forEach(([x, y], i) => (f2 |= m(x, y) << i));
  if (f1 !== f2) throw new Error('cópias do formato diferem');
  const formato = f1 ^ 0x5412;
  if (restoBinario(formato, 0x537) !== 0) throw new Error('BCH do formato inválido');
  const nivel = { 1: 'L', 0: 'M', 3: 'Q', 2: 'H' }[formato >>> 13];
  const mascara = (formato >>> 10) & 7;
  if (m(8, tamanho - 8) !== 1) throw new Error('módulo escuro ausente');

  // Temporização e localizadores (conferência rápida de estrutura).
  for (let i = 8; i < tamanho - 8; i++) {
    if (m(i, 6) !== (i % 2 === 0 ? 1 : 0) || m(6, i) !== (i % 2 === 0 ? 1 : 0)) throw new Error('temporização errada');
  }
  for (const [ox, oy] of [[0, 0], [tamanho - 7, 0], [0, tamanho - 7]]) {
    for (let dy = 0; dy < 7; dy++) for (let dx = 0; dx < 7; dx++) {
      const d = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
      if (m(ox + dx, oy + dy) !== (d === 2 ? 0 : 1)) throw new Error('localizador errado');
    }
  }

  // 2. Versão (≥ 7): dois blocos 6x3, bit i em (tamanho-11 + i%3, floor(i/3)).
  if (versao >= 7) {
    let v1 = 0;
    let v2 = 0;
    for (let i = 0; i < 18; i++) {
      const a = tamanho - 11 + (i % 3);
      const b = Math.floor(i / 3);
      v1 |= m(a, b) << i;
      v2 |= m(b, a) << i;
    }
    if (v1 !== v2) throw new Error('cópias da versão diferem');
    if (restoBinario(v1, 0x1f25) !== 0) throw new Error('BCH da versão inválido');
    if (v1 >>> 12 !== versao) throw new Error(`versão gravada ${v1 >>> 12} ≠ ${versao}`);
  }

  // 3. Desfaz a máscara e lê o zigue-zague.
  const funcao = mapaDeFuncao(versao);
  const bits = [];
  for (let direita = tamanho - 1; direita >= 1; direita -= 2) {
    if (direita === 6) direita--;
    const subindo = ((tamanho - 1 - direita) >> 1) % 2 === 0 || false;
    for (let k = 0; k < tamanho; k++) {
      const y = subindo ? tamanho - 1 - k : k;
      for (const x of [direita, direita - 1]) {
        if (funcao[y][x]) continue;
        bits.push(m(x, y) ^ (MASCARAS[mascara](x, y) ? 1 : 0));
      }
    }
  }
  const total = Math.floor(bits.length / 8);
  const codewords = [];
  for (let i = 0; i < total; i++) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j];
    codewords.push(b);
  }

  // 4. Desfaz a intercalação e confere a síndrome de cada bloco.
  const n = NIVEIS.indexOf(nivel);
  const qtd = BLOCOS[n][versao];
  const ecc = ECC[n][versao];
  const curtos = qtd - (total % qtd);
  const dadosCurto = Math.floor(total / qtd) - ecc;
  const blocos = Array.from({ length: qtd }, (_, i) => ({ dados: [], ecc: [], tam: dadosCurto + (i < curtos ? 0 : 1) }));
  let p = 0;
  for (let i = 0; i <= dadosCurto; i++) for (const bl of blocos) if (i < bl.tam) bl.dados.push(codewords[p++]);
  for (let i = 0; i < ecc; i++) for (const bl of blocos) bl.ecc.push(codewords[p++]);
  if (p !== total) throw new Error('contagem de codewords não fecha');
  blocos.forEach((bl, i) => {
    if (!sindromeZero([...bl.dados, ...bl.ecc], ecc)) throw new Error(`síndrome não nula no bloco ${i}`);
  });

  // 5. Interpreta o modo byte.
  const dados = blocos.flatMap((bl) => bl.dados);
  let cursor = 0;
  const ler = (qtdBits) => {
    let v = 0;
    for (let i = 0; i < qtdBits; i++) {
      const idx = cursor++;
      v = (v << 1) | ((dados[idx >> 3] >> (7 - (idx & 7))) & 1);
    }
    return v;
  };
  const modo = ler(4);
  if (modo !== 0b0100) throw new Error(`modo ${modo} não é byte`);
  const qtdBytes = ler(versao <= 9 ? 8 : 16);
  const bytes = new Uint8Array(qtdBytes);
  for (let i = 0; i < qtdBytes; i++) bytes[i] = ler(8);
  // Terminador e preenchimento.
  const sobra = dados.length * 8 - cursor;
  if (ler(Math.min(4, sobra)) !== 0) throw new Error('terminador inválido');
  cursor = Math.ceil(cursor / 8) * 8;
  for (let i = cursor / 8, k = 0; i < dados.length; i++, k++) {
    if (dados[i] !== (k % 2 === 0 ? 0xec : 0x11)) throw new Error('preenchimento inválido');
  }
  const texto = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  return { texto, versao, nivel, mascara, blocos: qtd };
}

// Gera, decodifica e confere um caso.
function caso(descricao, texto, correcao = 'M', versaoEsperada = null) {
  try {
    const matriz = gerarMatriz(texto, { correcao });
    const r = decodificar(matriz);
    const problemas = [];
    if (r.texto !== texto) problemas.push('texto difere');
    if (r.nivel !== correcao) problemas.push(`nível ${r.nivel}`);
    if (versaoEsperada !== null && r.versao !== versaoEsperada) problemas.push(`versão ${r.versao} (esperada ${versaoEsperada})`);
    if (versaoParaTexto(texto, correcao) !== r.versao) problemas.push('versaoParaTexto difere da matriz');
    conferir(`${descricao} [v${r.versao}-${r.nivel}, máscara ${r.mascara}, ${r.blocos} bloco(s)]`, problemas.length === 0, problemas.join('; '));
    return matriz;
  } catch (erro) {
    conferir(descricao, false, erro.message);
    return null;
  }
}

// Texto ASCII determinístico de tamanho exato (bytes = caracteres).
const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const textoDe = (n, semente = 7) => {
  let s = '';
  let x = semente;
  for (let i = 0; i < n; i++) {
    x = (x * 1103515245 + 12345) & 0x7fffffff;
    s += ALFABETO[x & 63];
  }
  return s;
};

// --- Casos básicos ----------------------------------------------------------
caso('HELLO WORLD em M', 'HELLO WORLD', 'M', 1);
caso('acentos UTF-8', 'Olá, ação, coração, pão');
caso('URL com pacote base64url (~300 car.)', `https://ecoa.vercel.app/#pacote=${textoDe(300, 42)}`);
caso('texto de 1 byte', 'a', 'M', 1);
caso('texto vazio', '', 'M', 1);
caso('emoji e símbolos (4 bytes UTF-8)', 'Fila 3 ✓ — ok 🙂');

// --- Versões forçadas: tamanho máximo exato de cada versão em M ----------------
for (const v of [1, 2, 7, 10, 15, 20, 25, 40]) {
  const n = capacidadeMaxima('M', v);
  caso(`versão ${v} no limite (${n} bytes)`, textoDe(n, v), 'M', v);
  if (v > 1) caso(`versão ${v} logo acima do limite de v${v - 1} (${capacidadeMaxima('M', v - 1) + 1} bytes)`, textoDe(capacidadeMaxima('M', v - 1) + 1, v + 100), 'M', v);
}

// --- Os 4 níveis com texto médio --------------------------------------------
const medio = 'Oi! Eu uso o Ecoa para falar. Pode ler minha resposta na tela, por favor? Obrigada.';
for (const nivel of ['L', 'M', 'Q', 'H']) caso(`texto médio em ${nivel}`, medio, nivel);
for (const nivel of ['L', 'Q', 'H']) caso(`limite da versão 40 em ${nivel}`, textoDe(capacidadeMaxima(nivel, 40), 9), nivel, 40);

// --- Todas as versões x todos os níveis (varredura) ---------------------------
{
  let erros = 0;
  for (const nivel of ['L', 'M', 'Q', 'H']) {
    for (let v = 1; v <= 40; v++) {
      const texto = textoDe(capacidadeMaxima(nivel, v), v * 31);
      try {
        const r = decodificar(gerarMatriz(texto, { correcao: nivel }));
        if (r.texto !== texto || r.versao !== v || r.nivel !== nivel) erros++;
      } catch {
        erros++;
      }
    }
  }
  conferir('varredura: 160 combinações versão x nível decodificam com síndrome zero', erros === 0, `${erros} erro(s)`);
}

// --- Capacidades da norma (modo byte) ----------------------------------------
const capacidadesNorma = [
  ['M', 40, 2331], ['L', 40, 2953], ['Q', 40, 1663], ['H', 40, 1273],
  ['L', 1, 17], ['M', 1, 14], ['Q', 1, 11], ['H', 1, 7],
  ['M', 2, 26], ['M', 7, 122], ['M', 10, 213], ['M', 15, 412], ['M', 20, 666], ['M', 25, 997],
  ['Q', 5, 60], ['H', 7, 64], ['L', 10, 271],
];
for (const [nivel, v, esperado] of capacidadesNorma) {
  const obtido = capacidadeMaxima(nivel, v);
  conferir(`capacidadeMaxima('${nivel}', ${v}) === ${esperado}`, obtido === esperado, `obtido ${obtido}`);
}
conferir('capacidadeMaxima padrão é M até 40', capacidadeMaxima() === 2331);

// --- Erro para texto grande demais -------------------------------------------
for (const [rotulo, fn] of [
  ['gerarMatriz', () => gerarMatriz(textoDe(2332), { correcao: 'M' })],
  ['versaoParaTexto', () => versaoParaTexto(textoDe(2954), 'L')],
]) {
  let mensagem = '';
  try {
    fn();
  } catch (erro) {
    mensagem = erro.message;
  }
  conferir(`${rotulo} lança erro para texto grande demais`, mensagem === 'Texto grande demais para um QR Code.', mensagem || 'não lançou');
}
{
  // Acentos ocupam 2 bytes: 1166 "ç" = 2332 bytes, não cabe em M.
  let lancou = false;
  try {
    gerarMatriz('ç'.repeat(1166));
  } catch {
    lancou = true;
  }
  conferir('limite conta bytes UTF-8, não caracteres', lancou && versaoParaTexto('ç'.repeat(1165)) === 40);
}

// --- SVG ---------------------------------------------------------------------
{
  const matriz = gerarMatriz('HELLO WORLD');
  const svg = paraSvg(matriz, { titulo: 'Pacote <Ecoa> & "amigos"' });
  const lado = matriz.tamanho + 8;
  conferir('paraSvg começa com <svg', svg.startsWith('<svg'));
  conferir('paraSvg tem viewBox em módulos', svg.includes(`viewBox="0 0 ${lado} ${lado}"`));
  conferir('paraSvg tem crispEdges e role="img"', svg.includes('shape-rendering="crispEdges"') && svg.includes('role="img"'));
  conferir('paraSvg escapa o título', svg.includes('<title>Pacote &lt;Ecoa&gt; &amp; &quot;amigos&quot;</title>') && !svg.includes('<Ecoa>'));
  conferir('paraSvg tem um único <path> e fundo branco', (svg.match(/<path/g) || []).length === 1 && svg.includes('fill="#fff"'));
  conferir('paraSvg sem título não tem <title>', !paraSvg(matriz).includes('<title>'));
  conferir('paraSvg usa currentColor por padrão', paraSvg(matriz).includes('fill="currentColor"'));

  // Reconstrói a matriz a partir do path e compara com a original.
  const d = svg.match(/ d="([^"]*)"/)[1];
  const reconstruida = Array.from({ length: matriz.tamanho }, () => new Array(matriz.tamanho).fill(false));
  for (const [, x, y, w] of d.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
    for (let i = 0; i < Number(w); i++) reconstruida[Number(y) - 4][Number(x) - 4 + i] = true;
  }
  conferir('path do SVG reproduz exatamente os módulos', JSON.stringify(reconstruida) === JSON.stringify(matriz.modulos));
}

// --- Determinismo e forma do retorno ----------------------------------------
{
  const a = gerarMatriz('Ecoa');
  const b = gerarMatriz('Ecoa');
  conferir('saída determinística', JSON.stringify(a) === JSON.stringify(b));
  conferir('modulos é array de linhas de booleanos', a.modulos.length === a.tamanho && a.modulos.every((l) => l.length === a.tamanho && l.every((c) => typeof c === 'boolean')));
  conferir('nível em minúscula é aceito', decodificar(gerarMatriz('x', { correcao: 'h' })).nivel === 'H');
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
