// Servidor estático sem dependências para desenvolvimento do Ecoa.
// Uso: node servidor.mjs 8000
//
// Aplica os mesmos cabeçalhos do vercel.json (CSP, Permissions-Policy, cache do service worker...),
// para que os testes locais rodem nas mesmas regras de produção. A pasta testes/ (que não vai
// para o ar) fica sem CSP, porque a página de teste do eco usa script inline.
// Também comprime texto com gzip, como a Vercel, e recusa caminhos fora da pasta do projeto.
// Só para desenvolvimento e testes: em produção quem serve é a Vercel.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const raiz = resolve(fileURLToPath(new URL('.', import.meta.url)));
const porta = Number(process.argv[2]) || 8000;

const tipos = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
};

/** Regras de cabeçalho do vercel.json, com o "source" convertido em expressão regular. */
function lerRegras() {
  try {
    const config = JSON.parse(readFileSync(join(raiz, 'vercel.json'), 'utf8'));
    return (config.headers ?? []).map((r) => ({
      padrao: new RegExp(`^${r.source.replace(/\./g, '\\.')}$`),
      cabecalhos: r.headers,
    }));
  } catch {
    return [];
  }
}
const regras = lerRegras();

/** Junta os cabeçalhos de todas as regras que casam com o caminho (a última vence, como na Vercel). */
function cabecalhosPara(caminho) {
  const saida = {};
  for (const regra of regras) {
    if (!regra.padrao.test(caminho)) continue;
    for (const { key, value } of regra.cabecalhos) saida[key] = value;
  }
  if (caminho.startsWith('/testes/')) delete saida['Content-Security-Policy'];
  return saida;
}

const servidor = createServer(async (pedido, resposta) => {
  try {
    const caminhoUrl = decodeURIComponent(new URL(pedido.url, 'http://local').pathname);
    let arquivo = normalize(join(raiz, caminhoUrl));
    if (arquivo !== raiz && !arquivo.startsWith(raiz + sep)) {
      resposta.writeHead(403).end('Proibido');
      return;
    }
    const info = await stat(arquivo).catch(() => null);
    if (info?.isDirectory()) arquivo = join(arquivo, 'index.html');
    let conteudo = await readFile(arquivo);
    const tipo = tipos[extname(arquivo).toLowerCase()] ?? 'application/octet-stream';
    // Comprime texto com gzip quando o navegador aceita, como a Vercel faz em produção
    const comprimir = /text|javascript|json|svg|manifest/.test(tipo) && /gzip/.test(pedido.headers['accept-encoding'] ?? '');
    if (comprimir) conteudo = gzipSync(conteudo);
    resposta.writeHead(200, {
      'Content-Type': tipo,
      // Em desenvolvimento o navegador sempre revalida; o cache offline é do service worker.
      'Cache-Control': 'no-cache',
      ...(comprimir ? { 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' } : {}),
      ...cabecalhosPara(caminhoUrl),
    });
    resposta.end(conteudo);
  } catch {
    resposta.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Não encontrado');
  }
});

servidor.on('error', (erro) => {
  if (erro.code === 'EADDRINUSE') {
    console.error(`A porta ${porta} já está em uso. Feche o outro servidor ou rode: node servidor.mjs ${porta + 1}`);
    process.exit(1);
  }
  throw erro;
});

servidor.listen(porta, () => {
  console.log(`Ecoa em http://localhost:${porta}${regras.length ? ' (com os cabeçalhos do vercel.json)' : ''}`);
});
