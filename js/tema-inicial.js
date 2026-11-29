// Aplica tema e tamanhos antes da primeira pintura, para a tela não piscar no tema errado.
// Script clássico (não módulo), carregado de forma síncrona no <head>, antes do CSS.
// Fica num arquivo próprio (e não inline no HTML) para o cabeçalho de segurança CSP
// poder proibir scripts inline. Lê o localStorage direto, sem migrar: por isso valida tudo.
// Quem usa: index.html, numa tag <script> comum. Depois disso, app.js assume o tema e a cor de destaque.
(function () {
  var ajustes = {};
  try {
    ajustes = (JSON.parse(localStorage.getItem('ecoa:dados')) || {}).ajustes || {};
  } catch (e) {}

  var tema = ['sistema', 'claro', 'escuro', 'contraste'].indexOf(ajustes.tema) >= 0 ? ajustes.tema : 'sistema';
  if (tema === 'sistema') {
    tema = matchMedia('(prefers-contrast: more)').matches
      ? 'contraste'
      : matchMedia('(prefers-color-scheme: dark)').matches
        ? 'escuro'
        : 'claro';
  }
  var raiz = document.documentElement;
  raiz.dataset.tema = tema;
  // Só escalas conhecidas: um valor estranho quebraria todo o layout
  if ([1, 1.2, 1.4].indexOf(Number(ajustes.tamanhoTexto)) >= 0) raiz.style.setProperty('--escala-texto', ajustes.tamanhoTexto);
  if ([1, 1.2].indexOf(Number(ajustes.tamanhoBotoes)) >= 0) raiz.style.setProperty('--escala-toque', ajustes.tamanhoBotoes);
})();
