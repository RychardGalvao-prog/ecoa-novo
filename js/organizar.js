// Organizar: arrastar pela alça para reordenar, com animação FLIP (só transform).
// A alternativa acessível (botões Mover para cima e para baixo) fica na tela de frases.
//
// Detalhes que importam no celular:
//   - Os eventos de mover e soltar são ouvidos na JANELA, filtrados pelo pointerId. Reordenar
//     move o item no DOM, e isso faz o navegador soltar a captura do ponteiro; ouvindo só na
//     alça, o "soltar" se perdia e o arrasto ficava preso.
//   - Um laço por quadro (requestAnimationFrame) rola a lista enquanto o dedo fica parado perto
//     da borda, e reposiciona o item a cada quadro, então dá para levar uma frase do fim ao topo.
//
// Quem usa: telas/frases.js, no modo Organizar da lista de frases (destaques ou um contexto).

import { semMovimento } from './animacoes.js';

const CURVA = 'cubic-bezier(0.16, 0.84, 0.3, 1)';
const BORDA_ROLAGEM = 56; // px perto da borda que fazem a lista rolar
const VELOCIDADE_ROLAGEM = 9; // px por quadro

/** Anima de onde cada item estava para onde está agora. */
function flip(itens, antes) {
  if (semMovimento()) return;
  for (const item of itens) {
    const de = antes.get(item);
    if (de === undefined) continue;
    const delta = de - item.getBoundingClientRect().top;
    if (Math.abs(delta) < 1) continue;
    item.animate([{ transform: `translateY(${delta}px)` }, { transform: 'none' }], { duration: 200, easing: CURVA });
  }
}

/**
 * Liga o arrastar pela alça. aoSoltar recebe os ids na nova ordem, só se a ordem mudou.
 * O item já fica no lugar novo no DOM; quem chama só grava (estado.reordenar, motivo 'ordem').
 *
 * @param {HTMLElement} lista  <ul> com <li data-id> e uma .alca em cada item
 * @param {{ aoSoltar: (ids: string[]) => void, rolagem: HTMLElement }} opcoes
 */
export function ligarArrastar(lista, { aoSoltar, rolagem }) {
  lista.addEventListener('pointerdown', (e) => {
    const alca = e.target.closest('.alca');
    if (!alca || e.button > 0) return;
    const item = alca.closest('li[data-id]');
    if (!item) return;
    e.preventDefault();
    const ponteiro = e.pointerId;

    const inicioY = e.clientY;
    const inicioRolagem = rolagem.scrollTop;
    const topoOriginal = item.offsetTop;
    const ordemOriginal = [...lista.children].map((li) => li.dataset.id).join();
    let ultimoY = e.clientY;
    let quadro = 0;
    let ativo = true;
    item.classList.add('arrastando');

    const posicionar = () => {
      const dy = ultimoY - inicioY + (rolagem.scrollTop - inicioRolagem);
      item.style.transform = `translateY(${dy - (item.offsetTop - topoOriginal)}px)`;
    };

    const reordenarSePreciso = () => {
      // Pode precisar de várias trocas num quadro (dedo rápido ou lista rolando)
      for (let i = 0; i < lista.children.length; i++) {
        const anterior = item.previousElementSibling;
        const seguinte = item.nextElementSibling;
        let alvo = null;
        let antesDele = true;
        if (anterior) {
          const r = anterior.getBoundingClientRect();
          if (ultimoY < r.top + r.height / 2) alvo = anterior;
        }
        if (!alvo && seguinte) {
          const r = seguinte.getBoundingClientRect();
          if (ultimoY > r.top + r.height / 2) {
            alvo = seguinte;
            antesDele = false;
          }
        }
        if (!alvo) return;
        const irmaos = [...lista.children].filter((li) => li !== item);
        const antes = new Map(irmaos.map((li) => [li, li.getBoundingClientRect().top]));
        lista.insertBefore(item, antesDele ? alvo : alvo.nextElementSibling);
        flip(irmaos, antes);
        posicionar();
      }
    };

    // Laço por quadro: rola perto das bordas e reposiciona, mesmo com o dedo parado
    const laco = () => {
      if (!ativo) return;
      const area = rolagem.getBoundingClientRect();
      if (ultimoY < area.top + BORDA_ROLAGEM) rolagem.scrollTop -= VELOCIDADE_ROLAGEM;
      else if (ultimoY > area.bottom - BORDA_ROLAGEM) rolagem.scrollTop += VELOCIDADE_ROLAGEM;
      reordenarSePreciso();
      posicionar();
      quadro = requestAnimationFrame(laco);
    };
    quadro = requestAnimationFrame(laco);

    const aoMover = (ev) => {
      if (ev.pointerId !== ponteiro) return;
      ev.preventDefault();
      ultimoY = ev.clientY;
    };

    const aoSoltarDedo = (ev) => {
      if (ev.pointerId !== ponteiro) return;
      ativo = false;
      window.removeEventListener('pointermove', aoMover);
      window.removeEventListener('pointerup', aoSoltarDedo);
      window.removeEventListener('pointercancel', aoSoltarDedo);
      cancelAnimationFrame(quadro);
      const deslocamento = item.style.transform;
      item.style.transform = '';
      item.classList.remove('arrastando');
      if (!semMovimento() && deslocamento) {
        item.animate([{ transform: deslocamento }, { transform: 'none' }], { duration: 180, easing: CURVA });
      }
      const ids = [...lista.children].map((li) => li.dataset.id);
      if (ids.join() !== ordemOriginal) aoSoltar(ids);
    };

    window.addEventListener('pointermove', aoMover, { passive: false });
    window.addEventListener('pointerup', aoSoltarDedo);
    window.addEventListener('pointercancel', aoSoltarDedo);
  });
}
