// Ficha de emergência: nome, contato de confiança e informações que a pessoa quer mostrar
// (condições de saúde, alergias, "sou autista"...). Tudo opcional.
//
// Privacidade: a ficha fica numa chave própria do localStorage ("ecoa:emergencia"), FORA dos dados
// principais. Por isso:
//   - nunca entra num pacote de frases;
//   - só entra no backup se a pessoa marcar "Incluir minha ficha de emergência" ao exportar.

const CHAVE = 'ecoa:emergencia';

export function fichaVazia() {
  return { nome: '', contatoNome: '', contatoTelefone: '', informacoes: '' };
}

function texto(valor, maximo) {
  return typeof valor === 'string' ? valor.slice(0, maximo).trim() : '';
}

/** Telefone só com dígitos, espaço, +, parênteses e hífen (vai num link tel:). */
export function telefoneLimpo(valor) {
  return texto(valor, 30).replace(/[^\d+()\s-]/g, '');
}

/** Valida uma ficha vinda de qualquer lugar (localStorage ou backup). */
export function normalizarFicha(f) {
  if (!f || typeof f !== 'object') return fichaVazia();
  return {
    nome: texto(f.nome, 80),
    contatoNome: texto(f.contatoNome, 80),
    contatoTelefone: telefoneLimpo(f.contatoTelefone),
    informacoes: texto(f.informacoes, 600),
  };
}

export function lerFicha() {
  try {
    return normalizarFicha(JSON.parse(localStorage.getItem(CHAVE)));
  } catch {
    return fichaVazia();
  }
}

export function salvarFicha(ficha) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(normalizarFicha(ficha)));
    return true;
  } catch {
    return false;
  }
}

export function fichaPreenchida(ficha = lerFicha()) {
  return Object.values(ficha).some(Boolean);
}

/** Número para o link tel: (só dígitos e +). */
export function numeroParaLigar(telefone) {
  return telefone.replace(/[^\d+]/g, '');
}
