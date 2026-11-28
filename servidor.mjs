// Servidor estático sem dependências para desenvolvimento do Ecoa.
// Uso: node servidor.mjs 8000
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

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
    const conteudo = await readFile(arquivo);
    resposta.writeHead(200, {
      'Content-Type': tipos[extname(arquivo).toLowerCase()] ?? 'application/octet-stream',
      // Em desenvolvimento o navegador sempre revalida; o cache offline é do service worker.
      'Cache-Control': 'no-cache',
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
  console.log(`Ecoa em http://localhost:${porta}`);
});
