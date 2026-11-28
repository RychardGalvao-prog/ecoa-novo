// Retorno ao toque: vibração leve e som discreto no início da fala.
// O som é gerado com Web Audio (sem arquivo): dois toques curtos que descem de tom, como um eco.

let contexto = null;

export function vibracaoDisponivel() {
  return typeof navigator.vibrate === 'function';
}

export function vibrar(ligada) {
  if (!ligada || !vibracaoDisponivel()) return;
  try {
    navigator.vibrate(12);
  } catch {}
}

function obterContexto() {
  if (contexto) return contexto;
  const Classe = window.AudioContext || window.webkitAudioContext;
  if (!Classe) return null;
  // No iPhone, "ambient" faz o som respeitar a chave de silencioso
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'ambient';
  } catch {}
  contexto = new Classe();
  return contexto;
}

function toque(ctx, inicio, frequencia, volume) {
  const oscilador = ctx.createOscillator();
  const ganho = ctx.createGain();
  oscilador.type = 'sine';
  oscilador.frequency.setValueAtTime(frequencia, inicio);
  oscilador.frequency.exponentialRampToValueAtTime(frequencia * 0.92, inicio + 0.12);
  ganho.gain.setValueAtTime(0.0001, inicio);
  ganho.gain.exponentialRampToValueAtTime(volume, inicio + 0.012);
  ganho.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.14);
  oscilador.connect(ganho).connect(ctx.destination);
  oscilador.start(inicio);
  oscilador.stop(inicio + 0.16);
}

/** Som de início da fala. Chamar dentro do toque, para o navegador liberar o áudio. */
export function somDeFala(ligado) {
  if (!ligado) return;
  const ctx = obterContexto();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume();
  const agora = ctx.currentTime + 0.01;
  toque(ctx, agora, 880, 0.05);
  // O eco: mais grave e mais baixo, logo depois
  toque(ctx, agora + 0.1, 660, 0.025);
}
