// Service worker do Ecoa: tudo em cache no primeiro acesso, depois 100% offline.
// Estratégia: na instalação baixa a lista ARQUIVOS inteira (cache "ecoa-vN"); depois responde
// sempre do cache primeiro (navegação cai no index.html). Na ativação apaga caches de versões
// antigas. O registro acontece só depois do "load" (ver app.js), para não disputar a rede.
// REGRA: todo arquivo novo entra em ARQUIVOS, e qualquer mudança no app sobe VERSAO.
// Conferir com: node ferramentas/verificar-cache.mjs

const VERSAO = 'ecoa-v3';

const ARQUIVOS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/tokens.css',
  'css/base.css',
  'css/componentes.css',
  'css/telas.css',
  'css/animacoes.css',
  'js/tema-inicial.js',
  'js/app.js',
  'js/estado.js',
  'js/armazenamento.js',
  'js/migracoes.js',
  'js/frases-padrao.js',
  'js/voz.js',
  'js/palco.js',
  'js/ajuste-texto.js',
  'js/cor.js',
  'js/marca.js',
  'js/animacoes.js',
  'js/interface.js',
  'js/telas/frases.js',
  'js/telas/dialogos.js',
  'js/telas/escrever.js',
  'js/telas/ajustes.js',
  'js/telas/onboarding.js',
  'js/telas/perfis.js',
  'js/variaveis.js',
  'js/fotos.js',
  'js/retorno.js',
  'js/organizar.js',
  'js/lacunas.js',
  'js/destaque.js',
  'js/telas/atendente.js',
  'js/emergencia-dados.js',
  'js/telas/emergencia.js',
  'js/telas/conversa.js',
  'js/qr.js',
  'js/pacotes.js',
  'js/telas/pacotes.js',
  'assets/fontes/atkinson-hyperlegible-next.woff2',
  'assets/fontes/bricolage-grotesque.woff2',
  'assets/icones/sprite.svg',
  'assets/brand/svg/ecoa-simbolo.svg',
  'assets/brand/svg/ecoa-logo-horizontal.svg',
  'assets/brand/svg/ecoa-logo-completo.svg',
  'assets/brand/icons/favicon.svg',
  'assets/brand/icons/favicon-32.png',
  'assets/brand/icons/apple-touch-icon.png',
  'assets/brand/icons/icon-192.png',
  'assets/brand/icons/icon-512.png',
  'assets/brand/icons/icon-maskable-192.png',
  'assets/brand/icons/icon-maskable-512.png',
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches
      .open(VERSAO)
      // cache: 'reload' evita pegar cópia velha do cache HTTP do navegador
      .then((cache) => cache.addAll(ARQUIVOS.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n.startsWith('ecoa-') && n !== VERSAO).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request;
  if (pedido.method !== 'GET') return;
  const url = new URL(pedido.url);
  if (url.origin !== self.location.origin) return;

  // Navegação: sempre o index.html do cache (rotas usam #, então é uma página só)
  if (pedido.mode === 'navigate') {
    evento.respondWith(caches.match('index.html').then((resposta) => resposta || fetch(pedido)));
    return;
  }

  // Demais arquivos: cache primeiro, rede como reserva
  evento.respondWith(
    caches.match(pedido, { ignoreSearch: true }).then((resposta) => resposta || fetch(pedido)),
  );
});
