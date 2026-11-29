// Marca: injeta os SVGs de assets/brand na página sem alterar o desenho.
// As três cores oficiais viram variáveis (--logo-1, --logo-2, --logo-3), assim cada
// tema usa o mapeamento de cor do próprio pacote de marca.
// O SVG vai inline (e não numa <img>) para o CSS poder trocar as cores e animar os arcos do eco.
// Quem usa: app.js (logo do cabeçalho), telas/onboarding.js (logo completo das boas-vindas)
// e animacoes.js (desenho dos arcos para o eco).

const CORES_OFICIAIS = {
  '#15402a': 'logo-1',
  '#40684c': 'logo-2',
  '#86a28a': 'logo-3',
};

const textos = new Map();

/** Busca cada SVG uma vez só e guarda a promessa, para chamadas simultâneas não repetirem o fetch. */
async function lerSvg(caminho) {
  if (!textos.has(caminho)) {
    textos.set(
      caminho,
      fetch(caminho).then((r) => {
        if (!r.ok) throw new Error(`Não foi possível ler ${caminho}`);
        return r.text();
      }),
    );
  }
  return textos.get(caminho);
}

/** Transforma o texto do SVG em elemento do documento atual, pronto para inserir. */
function paraElemento(texto) {
  const doc = new DOMParser().parseFromString(texto, 'image/svg+xml');
  return document.importNode(doc.documentElement, true);
}

/**
 * Coloca um logo dentro do alvo, com as cores ligadas ao tema.
 * Os dois primeiros caminhos depois do balão são os arcos de onda do símbolo
 * (ordem do arquivo original); eles ganham a classe logo-onda para o eco.
 */
export async function montarLogo(alvo, caminho, rotulo = 'Ecoa') {
  const svg = paraElemento(await lerSvg(caminho));
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', rotulo);
  svg.setAttribute('focusable', 'false');
  svg.classList.add('logo-svg');
  const caminhos = [...svg.querySelectorAll('path')];
  caminhos.forEach((p) => {
    const classe = CORES_OFICIAIS[(p.getAttribute('fill') || '').toLowerCase()];
    if (classe) {
      p.removeAttribute('fill');
      p.classList.add(classe);
    }
  });
  caminhos[1]?.classList.add('logo-onda', 'logo-onda-longe');
  caminhos[2]?.classList.add('logo-onda', 'logo-onda-perto');
  alvo.replaceChildren(svg);
  return svg;
}

let ondas = null;

/** Lê os dois arcos de onda do símbolo oficial, para o eco usar o desenho real. */
export async function obterOndas() {
  if (ondas) return ondas;
  const svg = paraElemento(await lerSvg(new URL('../assets/brand/svg/ecoa-simbolo.svg', import.meta.url).href));
  const caminhos = [...svg.querySelectorAll('path')];
  ondas = {
    longe: caminhos[1].getAttribute('d'),
    perto: caminhos[2].getAttribute('d'),
    // Recorte do símbolo que contém só os dois arcos
    caixa: '1190 372 256 604',
  };
  return ondas;
}
