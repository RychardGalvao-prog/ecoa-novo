// Organizar: arrastar pela alça para reordenar, com animação FLIP (só transform).
// A alternativa acessível (botões Mover para cima e para baixo) fica na tela de frases.

import { semMovimento } from './animacoes.js';

const CURVA = 'cubic-bezier(0.16, 0.84, 0.3, 1)';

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
    alca.setPointerCapture(e.pointerId);

    const inicioY = e.clientY;
    const inicioRolagem = rolagem.scrollTop;
    const topoOriginal = item.offsetTop;
    const ordemOriginal = [...lista.children].map((li) => li.dataset.id).join();
    let ultimoY = e.clientY;
    let quadro = 0;
    item.classList.add('arrastando');

    const posicionar = () => {
      const dy = ultimoY - inicioY + (rolagem.scrollTop - inicioRolagem);
      item.style.transform = `translateY(${dy - (item.offsetTop - topoOriginal)}px)`;
    };

    const reordenarSePreciso = () => {
      const irmaos = [...lista.children].filter((li) => li !== item);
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
      const antes = new Map(irmaos.map((li) => [li, li.getBoundingClientRect().top]));
      if (antesDele) lista.insertBefore(item, alvo);
      else lista.insertBefore(item, alvo.nextElementSibling);
      flip(irmaos, antes);
    };

    const aoMover = (ev) => {
      ultimoY = ev.clientY;
      // Rola a lista quando o dedo chega perto das bordas
      const area = rolagem.getBoundingClientRect();
      if (ultimoY < area.top + 56) rolagem.scrollTop -= 10;
      else if (ultimoY > area.bottom - 56) rolagem.scrollTop += 10;
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        reordenarSePreciso();
        posicionar();
      });
    };

    const aoSoltarDedo = () => {
      alca.removeEventListener('pointermove', aoMover);
      alca.removeEventListener('pointerup', aoSoltarDedo);
      alca.removeEventListener('pointercancel', aoSoltarDedo);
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

    alca.addEventListener('pointermove', aoMover);
    alca.addEventListener('pointerup', aoSoltarDedo);
    alca.addEventListener('pointercancel', aoSoltarDedo);
  });
}
