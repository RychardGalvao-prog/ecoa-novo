// Telas dos pacotes de frases (a lógica está em js/pacotes.js).
//
//   abrirCompartilhar()     escolher o que compartilhar (um contexto, as fixadas de um perfil ou
//                           uma seleção), gerar e mostrar QR + Copiar link + Compartilhar + Arquivo.
//                           Pacote grande demais para QR cai para arquivo.
//   abrirPacoteDoLink()     quando o app abre com #pacote=..., mostra a prévia e pergunta:
//                           Adicionar, Substituir (troca as frases dos contextos do pacote) ou Cancelar.
//   abrirArquivoDePacote()  o mesmo, a partir de um arquivo .json de pacote.
//   lerQrComCamera()        só onde existe BarcodeDetector (Chrome do Android). No iPhone,
//                           a câmera do sistema lê o QR e abre o link sozinha.
// Todas usam o #dialogo-extra. Quem usa: app.js (link #pacote= ao abrir e ganchos para as telas),
// telas/frases.js (Compartilhar este contexto) e telas/ajustes.js (compartilhar, abrir arquivo, ler QR).

import * as estado from '../estado.js';
import { el, icone, abrirDialogo, confirmar, avisar } from '../interface.js';
import { montarPacote, codificar, decodificar, normalizarPacote, linkDoPacote, codigoDoLink, ErroDePacote, FORMATO } from '../pacotes.js';
import { gerarMatriz, paraSvg } from '../qr.js';
import { comTraco } from '../lacunas.js';

// Acima disto o QR fica denso demais para ler da tela de outro celular: vai como arquivo
const LIMITE_LINK_QR = 1200;

let dialogo;

/** Guarda o diálogo usado pelas folhas de pacote. Chamado uma vez pelo app.js. */
export function iniciarPacotes() {
  dialogo = document.querySelector('#dialogo-extra');
}

/** Ler QR pela câmera precisa de BarcodeDetector e de acesso à câmera. */
export function leitorDeQrDisponivel() {
  return 'BarcodeDetector' in window && Boolean(navigator.mediaDevices?.getUserMedia);
}

/* Compartilhar */

/**
 * Folha de compartilhar: escolher a origem (contexto, fixadas de um perfil ou seleção livre)
 * e o nome; "Gerar pacote" monta e mostra o resultado na mesma folha.
 * contexto: já vem escolhido quando aberto pela folha Exibição de um contexto.
 */
export function abrirCompartilhar({ contexto } = {}) {
  const dados = estado.obter();
  const seletorContexto = el(
    'select',
    { class: 'campo', id: 'pacote-contexto' },
    dados.categorias.map((c) => el('option', { value: c.id, selected: c.id === contexto }, c.nome)),
  );
  const seletorPerfil = el(
    'select',
    { class: 'campo', id: 'pacote-perfil' },
    dados.perfis.map((p) => el('option', { value: p.id, selected: p.id === dados.perfilAtivo }, `${p.nome} (${p.fixadas.length})`)),
  );
  // Seleção livre: caixas agrupadas por contexto
  const selecao = el(
    'div',
    { class: 'pacote-selecao', hidden: true },
    dados.categorias.map((c) => {
      const frases = dados.frases.filter((f) => f.categoria === c.id);
      if (!frases.length) return null;
      return el(
        'fieldset',
        { class: 'campo-ajuste' },
        el('legend', { class: 'rotulo' }, c.nome),
        frases.map((f) =>
          el('label', { class: 'pacote-item' }, el('input', { type: 'checkbox', value: f.id, name: 'pacote-frase' }), estado.textoVisivel(f.texto)),
        ),
      );
    }),
  );
  const nome = el('input', { class: 'campo', id: 'pacote-nome', type: 'text', maxlength: '40', placeholder: 'Ex.: Frases do RU' });
  const origem = el(
    'fieldset',
    { class: 'campo-ajuste' },
    el('legend', { class: 'rotulo' }, 'O que compartilhar'),
    el(
      'div',
      { class: 'segmentado' },
      el('label', {}, el('input', { type: 'radio', name: 'pacote-origem', value: 'contexto', checked: true }), 'Um contexto'),
      el('label', {}, el('input', { type: 'radio', name: 'pacote-origem', value: 'perfil' }), 'Fixadas'),
      el('label', {}, el('input', { type: 'radio', name: 'pacote-origem', value: 'selecao' }), 'Escolher'),
    ),
  );
  const blocoContexto = el('div', {}, el('label', { class: 'rotulo', for: 'pacote-contexto' }, 'Contexto'), seletorContexto);
  const blocoPerfil = el('div', { hidden: true }, el('label', { class: 'rotulo', for: 'pacote-perfil' }, 'Fixadas do perfil'), seletorPerfil);
  origem.addEventListener('change', () => {
    const valor = origem.querySelector('input:checked').value;
    blocoContexto.hidden = valor !== 'contexto';
    blocoPerfil.hidden = valor !== 'perfil';
    selecao.hidden = valor !== 'selecao';
  });

  const escolhidas = () => {
    const valor = origem.querySelector('input:checked').value;
    if (valor === 'contexto') return { ids: dados.frases.filter((f) => f.categoria === seletorContexto.value).map((f) => f.id), padrao: seletorContexto.selectedOptions[0]?.textContent };
    if (valor === 'perfil') {
      const perfil = dados.perfis.find((p) => p.id === seletorPerfil.value);
      return { ids: perfil?.fixadas ?? [], padrao: `Fixadas: ${perfil?.nome ?? ''}` };
    }
    return { ids: [...selecao.querySelectorAll('input:checked')].map((c) => c.value), padrao: 'Minhas frases' };
  };

  dialogo.replaceChildren(
    el(
      'div',
      { class: 'editor' },
      el('h2', { class: 'folha-titulo', id: 'pacote-titulo', style: 'margin:0' }, 'Compartilhar frases'),
      el('p', { class: 'dica' }, 'O pacote leva só as frases. Fotos, seus dados (nome, matrícula), a ficha de emergência e o histórico nunca vão junto.'),
      origem,
      blocoContexto,
      blocoPerfil,
      selecao,
      el('div', {}, el('label', { class: 'rotulo', for: 'pacote-nome' }, 'Nome do pacote (opcional)'), nome),
      el(
        'div',
        { class: 'folha-rodape editor-rodape' },
        el('button', { class: 'botao botao--secundario', type: 'button', onclick: () => dialogo.close() }, 'Cancelar'),
        el(
          'button',
          {
            class: 'botao botao--principal',
            type: 'button',
            onclick: async () => {
              const { ids, padrao } = escolhidas();
              if (!ids.length) {
                avisar('Nenhuma frase escolhida.', { duracao: 2500 });
                return;
              }
              const pacote = montarPacote(estado.obter(), { nome: nome.value || padrao || '', ids });
              await mostrarResultado(pacote);
            },
          },
          'Gerar pacote',
        ),
      ),
    ),
  );
  dialogo.setAttribute('aria-labelledby', 'pacote-titulo');
  abrirDialogo(dialogo);
}

/** Arquivo .json do pacote, com nome sem acento nem espaço (ex.: ecoa-pacote-frases-do-ru.json). */
function baixarArquivo(pacote) {
  const blob = new Blob([JSON.stringify(pacote, null, 2)], { type: 'application/json' });
  const nomeArquivo = `ecoa-pacote-${pacote.nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'frases'}.json`;
  return { blob, nomeArquivo };
}

/**
 * Resultado: QR e link (se o link couber no limite), compartilhar pelo sistema (Web Share,
 * quando existe) e baixar o arquivo, que sempre funciona.
 */
async function mostrarResultado(pacote) {
  const link = linkDoPacote(await codificar(pacote));
  const cabeQr = link.length <= LIMITE_LINK_QR;
  const { blob, nomeArquivo } = baixarArquivo(pacote);
  const arquivo = new File([blob], nomeArquivo, { type: 'application/json' });
  const podeCompartilharArquivo = Boolean(navigator.canShare?.({ files: [arquivo] }));

  const acoes = [];
  if (cabeQr) {
    acoes.push(
      el(
        'button',
        {
          class: 'botao botao--secundario',
          type: 'button',
          onclick: async () => {
            try {
              await navigator.clipboard.writeText(link);
              avisar('Link copiado.', { duracao: 2500 });
            } catch {
              avisar('Não deu para copiar. Use Compartilhar.', { duracao: 3500 });
            }
          },
        },
        icone('download-simple'),
        'Copiar link',
      ),
    );
    if (navigator.share) {
      acoes.push(
        el(
          'button',
          { class: 'botao botao--secundario', type: 'button', onclick: () => navigator.share({ title: `Ecoa: ${pacote.nome}`, url: link }).catch(() => {}) },
          icone('upload-simple'),
          'Compartilhar link',
        ),
      );
    }
  }
  if (podeCompartilharArquivo) {
    acoes.push(
      el(
        'button',
        { class: 'botao botao--secundario', type: 'button', onclick: () => navigator.share({ files: [arquivo], title: `Ecoa: ${pacote.nome}` }).catch(() => {}) },
        icone('upload-simple'),
        'Compartilhar arquivo',
      ),
    );
  }
  acoes.push(
    el(
      'button',
      {
        class: 'botao botao--secundario',
        type: 'button',
        onclick: () => {
          const url = URL.createObjectURL(blob);
          const a = el('a', { href: url, download: nomeArquivo, hidden: true });
          document.body.append(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          avisar('Arquivo salvo na pasta de downloads.', { duracao: 3000 });
        },
      },
      icone('download-simple'),
      'Baixar arquivo',
    ),
  );

  const qr = el('div', { class: 'pacote-qr' });
  if (cabeQr) {
    // O SVG vem do nosso próprio gerador (sem dado externo dentro): seguro para pôr no DOM
    qr.innerHTML = paraSvg(gerarMatriz(link, { correcao: 'M' }), { corEscura: '#000', titulo: `QR do pacote ${pacote.nome}` });
  }

  dialogo.replaceChildren(
    el(
      'div',
      { class: 'editor' },
      el('h2', { class: 'folha-titulo', id: 'pacote-pronto', style: 'margin:0' }, pacote.nome),
      el('p', { class: 'dica' }, `${pacote.frases.length} ${pacote.frases.length === 1 ? 'frase' : 'frases'}.`),
      cabeQr
        ? el('p', {}, 'Mostre o QR para a outra pessoa apontar a câmera, ou mande o link. O pacote vai dentro do link e não passa por nenhum servidor.')
        : el('p', {}, 'Este pacote é grande demais para caber num QR. Mande como arquivo: a outra pessoa abre pelo Ecoa, em Ajustes, Abrir pacote.'),
      cabeQr ? qr : null,
      el('div', { class: 'botoes-linha' }, acoes),
      el('form', { method: 'dialog', class: 'folha-rodape' }, el('button', { class: 'botao botao--principal', value: 'ok' }, 'Pronto')),
    ),
  );
  dialogo.setAttribute('aria-labelledby', 'pacote-pronto');
  if (!dialogo.open) abrirDialogo(dialogo);
}

/* Importar */

/**
 * Prévia de um pacote recebido, com Adicionar, Substituir (pede confirmação e diz quantas
 * frases saem) ou Cancelar. aoTerminar é chamado em qualquer saída.
 */
async function previa(pacote, { aoTerminar } = {}) {
  const { contextos, saem } = estado.previaDeSubstituicao(pacote);
  const lista = el(
    'ul',
    { class: 'pacote-previa' },
    // O contexto de cada frase só aparece quando o pacote mistura contextos
    pacote.frases.slice(0, 8).map((f) => el('li', {}, comTraco(f.texto), contextos.length > 1 ? el('span', { class: 'dica' }, ` (${f.contexto})`) : null)),
    pacote.frases.length > 8 ? el('li', { class: 'dica' }, `e mais ${pacote.frases.length - 8}…`) : null,
  );
  const concluir = (resultado) => {
    dialogo.close();
    aoTerminar?.();
    if (!resultado) return;
    const { adicionadas, removidas } = resultado;
    avisar(
      adicionadas || removidas
        ? `${adicionadas} ${adicionadas === 1 ? 'frase adicionada' : 'frases adicionadas'}${removidas ? `, ${removidas} trocadas` : ''}.`
        : 'Você já tinha todas estas frases.',
      { duracao: 4000 },
    );
  };
  dialogo.replaceChildren(
    el(
      'div',
      { class: 'editor' },
      el('h2', { class: 'folha-titulo', id: 'pacote-previa-titulo', style: 'margin:0' }, `Pacote: ${pacote.nome}`),
      el('p', {}, `${pacote.frases.length} ${pacote.frases.length === 1 ? 'frase' : 'frases'} em ${contextos.join(', ')}.`),
      lista,
      el(
        'div',
        { class: 'folha-acoes' },
        el('button', { class: 'botao botao--principal botao--largo', type: 'button', onclick: () => concluir(estado.importarPacote(pacote, 'adicionar')) }, icone('plus'), 'Adicionar às minhas frases'),
        el(
          'button',
          {
            class: 'botao botao--secundario botao--largo',
            type: 'button',
            onclick: async () => {
              dialogo.close();
              const sim = await confirmar({
                titulo: 'Substituir as frases destes contextos?',
                texto: `Saem ${saem} ${saem === 1 ? 'frase' : 'frases'} de ${contextos.join(', ')} e entram as do pacote. Os outros contextos ficam como estão.`,
                confirmar: 'Substituir',
                perigo: true,
              });
              if (sim) concluir(estado.importarPacote(pacote, 'substituir'));
              else aoTerminar?.();
            },
          },
          'Substituir',
        ),
      ),
      el('div', { class: 'folha-rodape' }, el('button', { class: 'botao botao--secundario', type: 'button', onclick: () => concluir(null) }, 'Cancelar')),
    ),
  );
  dialogo.setAttribute('aria-labelledby', 'pacote-previa-titulo');
  if (!dialogo.open) abrirDialogo(dialogo);
}

/** Mostra a prévia do pacote de um link (#pacote=...). Devolve true se havia pacote. */
export async function abrirPacoteDoLink({ codigo = codigoDoLink(location.hash), aoTerminar } = {}) {
  if (!codigo) return false;
  try {
    await previa(await decodificar(codigo), { aoTerminar });
  } catch (erro) {
    avisar(erro instanceof ErroDePacote ? erro.message : 'Não deu para abrir este pacote.', { duracao: 6000 });
    aoTerminar?.();
  }
  return true;
}

/** Abre um pacote a partir de um arquivo. Um backup completo é recusado com a dica certa. */
export async function abrirArquivoDePacote(arquivo) {
  try {
    const json = JSON.parse(await arquivo.text());
    if (json?.formato !== FORMATO) throw new ErroDePacote('Este arquivo não é um pacote de frases. Para trocar tudo, use Importar backup.');
    await previa(normalizarPacote(json));
  } catch (erro) {
    avisar(erro instanceof ErroDePacote ? erro.message : 'Não deu para ler este arquivo.', { duracao: 6000 });
  }
}

/* Câmera (só onde há BarcodeDetector) */

/** Lê o QR pela câmera traseira, a cada 300 ms, até achar um link de pacote ou a folha fechar. */
export async function lerQrComCamera() {
  if (!leitorDeQrDisponivel()) return;
  const video = el('video', { class: 'pacote-video', playsinline: true, muted: true, 'aria-label': 'Imagem da câmera' });
  let fluxo = null;
  let ativo = true;
  const parar = () => {
    ativo = false;
    fluxo?.getTracks().forEach((t) => t.stop());
  };
  dialogo.replaceChildren(
    el(
      'div',
      { class: 'editor' },
      el('h2', { class: 'folha-titulo', id: 'qr-titulo', style: 'margin:0' }, 'Ler QR de um pacote'),
      el('p', { class: 'dica', 'aria-live': 'polite', id: 'qr-situacao' }, 'Aponte a câmera para o QR.'),
      video,
      el('form', { method: 'dialog', class: 'folha-rodape' }, el('button', { class: 'botao botao--secundario', value: 'cancelar' }, 'Cancelar')),
    ),
  );
  dialogo.setAttribute('aria-labelledby', 'qr-titulo');
  dialogo.addEventListener('close', parar, { once: true });
  abrirDialogo(dialogo);
  try {
    fluxo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    video.srcObject = fluxo;
    await video.play();
    const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
    while (ativo) {
      const lidos = await detector.detect(video).catch(() => []);
      const codigo = lidos.map((l) => codigoDoLink(l.rawValue)).find(Boolean);
      if (codigo) {
        parar();
        try {
          await previa(await decodificar(codigo));
        } catch (erro) {
          avisar(erro.message, { duracao: 5000 });
          dialogo.close();
        }
        return;
      }
      await new Promise((r) => setTimeout(r, 300));
    }
  } catch {
    parar();
    const situacao = dialogo.querySelector('#qr-situacao');
    if (situacao) situacao.textContent = 'Não deu para usar a câmera. Libere a câmera para este site ou use a câmera do celular para ler o QR.';
  }
}
