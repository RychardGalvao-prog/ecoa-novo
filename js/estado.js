// Estado central do app. Toda mudança passa por atualizar(), que salva e avisa as telas.

import { carregar, salvar } from './armazenamento.js';
import { dadosIniciais } from './migracoes.js';
import { FRASES_PADRAO, AGRADECIMENTOS } from './frases-padrao.js';

const eventos = new EventTarget();
let dados = carregar();

export function obter() {
  return dados;
}

/** Aplica uma mudança (função que altera um rascunho) e salva. */
export function atualizar(mudanca, motivo = 'dados') {
  const rascunho = structuredClone(dados);
  mudanca(rascunho);
  dados = rascunho;
  const salvou = salvar(dados);
  eventos.dispatchEvent(new CustomEvent('mudou', { detail: { motivo, salvou } }));
  return salvou;
}

export function substituirTudo(novos) {
  dados = novos;
  salvar(dados);
  eventos.dispatchEvent(new CustomEvent('mudou', { detail: { motivo: 'tudo', salvou: true } }));
}

export function aoMudar(funcao) {
  const ouvinte = (e) => funcao(e.detail);
  eventos.addEventListener('mudou', ouvinte);
  return () => eventos.removeEventListener('mudou', ouvinte);
}

/* Consultas */

export function perfilAtivo() {
  return dados.perfis.find((p) => p.id === dados.perfilAtivo) ?? dados.perfis[0];
}

export function estaFixada(id) {
  return perfilAtivo().fixadas.includes(id);
}

export function frasePorId(id) {
  return dados.frases.find((f) => f.id === id);
}

export function categoriaPorId(id) {
  return dados.categorias.find((c) => c.id === id);
}

/** Troca {nome}, {curso} etc. pelos valores salvos. Variável vazia fica como está. */
export function preencherVariaveis(texto) {
  return texto.replace(/\{(\w+)\}/g, (inteiro, chave) => {
    const valor = dados.variaveis?.[chave];
    return valor ? valor : inteiro;
  });
}

export function respostasRapidas() {
  const forma = AGRADECIMENTOS[dados.ajustes.agradecimento] ?? AGRADECIMENTOS.neutro;
  return dados.respostasRapidas.map((r) => (r.id === 'obrigado' ? { ...r, rotulo: forma.rotulo, texto: forma.texto } : r));
}

/* Ações */

function novoId() {
  return `f-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function criarFrase({ texto, categoria, icone = null, fixar = false }) {
  const id = novoId();
  atualizar((d) => {
    d.frases.push({
      id,
      texto: texto.trim(),
      categoria,
      icone,
      cor: null,
      padrao: false,
      usos: 0,
      ultimoUso: null,
      criadaEm: new Date().toISOString(),
    });
    if (fixar) d.perfis.find((p) => p.id === d.perfilAtivo).fixadas.push(id);
  }, 'frases');
  return id;
}

export function editarFrase(id, { texto, categoria, icone, fixar }) {
  atualizar((d) => {
    const frase = d.frases.find((f) => f.id === id);
    if (!frase) return;
    frase.texto = texto.trim();
    frase.categoria = categoria;
    frase.icone = icone;
    const perfil = d.perfis.find((p) => p.id === d.perfilAtivo);
    const ja = perfil.fixadas.includes(id);
    if (fixar && !ja) perfil.fixadas.push(id);
    if (!fixar && ja) perfil.fixadas = perfil.fixadas.filter((x) => x !== id);
  }, 'frases');
}

export function alternarFixada(id) {
  let agora = false;
  atualizar((d) => {
    const perfil = d.perfis.find((p) => p.id === d.perfilAtivo);
    if (perfil.fixadas.includes(id)) {
      perfil.fixadas = perfil.fixadas.filter((x) => x !== id);
    } else {
      perfil.fixadas.push(id);
      agora = true;
    }
  }, 'frases');
  return agora;
}

/** Remove e devolve uma função que desfaz a remoção. */
export function removerFrase(id) {
  const indice = dados.frases.findIndex((f) => f.id === id);
  if (indice < 0) return () => {};
  const frase = structuredClone(dados.frases[indice]);
  const perfisComEla = dados.perfis.filter((p) => p.fixadas.includes(id)).map((p) => [p.id, p.fixadas.indexOf(id)]);
  atualizar((d) => {
    d.frases.splice(indice, 1);
    d.perfis.forEach((p) => (p.fixadas = p.fixadas.filter((x) => x !== id)));
  }, 'frases');
  return () =>
    atualizar((d) => {
      if (d.frases.some((f) => f.id === id)) return;
      d.frases.splice(Math.min(indice, d.frases.length), 0, frase);
      for (const [perfilId, posicao] of perfisComEla) {
        const perfil = d.perfis.find((p) => p.id === perfilId);
        if (perfil && !perfil.fixadas.includes(id)) perfil.fixadas.splice(posicao, 0, id);
      }
    }, 'frases');
}

/** Devolve as frases padrão apagadas e o texto original das editadas. As criadas ficam. */
export function restaurarPadroes() {
  let restauradas = 0;
  atualizar((d) => {
    const agora = new Date().toISOString();
    FRASES_PADRAO.forEach((original, posicao) => {
      const atual = d.frases.find((f) => f.id === original.id);
      if (!atual) {
        d.frases.splice(Math.min(posicao, d.frases.length), 0, { ...original, usos: 0, ultimoUso: null, criadaEm: agora });
        restauradas++;
      } else if (atual.texto !== original.texto || atual.categoria !== original.categoria || atual.icone !== original.icone) {
        Object.assign(atual, { texto: original.texto, categoria: original.categoria, icone: original.icone });
        restauradas++;
      }
    });
    const iniciais = dadosIniciais();
    d.categorias = iniciais.categorias;
  }, 'frases');
  return restauradas;
}

export function registrarUso(id) {
  atualizar((d) => {
    const frase = d.frases.find((f) => f.id === id);
    if (frase) {
      frase.usos += 1;
      frase.ultimoUso = new Date().toISOString();
    }
  }, 'uso');
}

export function registrarHistorico(texto) {
  const limpo = texto.trim();
  if (!limpo) return;
  atualizar((d) => {
    d.historico = [{ texto: limpo, em: new Date().toISOString() }, ...d.historico.filter((h) => h.texto !== limpo)].slice(0, 20);
  }, 'historico');
}

export function removerDoHistorico(texto) {
  atualizar((d) => {
    d.historico = d.historico.filter((h) => h.texto !== texto);
  }, 'historico');
}

export function mudarAjuste(chave, valor) {
  atualizar((d) => {
    d.ajustes[chave] = valor;
  }, 'ajustes');
}
