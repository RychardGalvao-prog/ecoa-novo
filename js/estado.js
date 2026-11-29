// Estado central do app. Toda mudança passa por atualizar(), que salva e avisa as telas.
// As telas escutam aoMudar() e redesenham conforme o "motivo" da mudança (ver app.js).
// Este módulo concentra as regras de negócio: frases, fixadas, contextos, variáveis,
// listas de lacuna, perfis, respostas e ajustes. As telas nunca alteram dados direto.
// Quem usa: app.js e todas as telas em js/telas/. Os dados já chegam migrados (armazenamento.js).
//
// Motivos usados em atualizar(): 'frases', 'ordem', 'uso', 'historico', 'variaveis', 'listas',
// 'estilo', 'perfis', 'ajustes', 'abertura', 'textos', 'dados' e 'tudo' (backup restaurado).

import { carregar, salvar } from './armazenamento.js';
import { dadosIniciais, perfilNovo } from './migracoes.js';
import { FRASES_PADRAO, AGRADECIMENTOS } from './frases-padrao.js';
import * as variaveis from './variaveis.js';
import * as lacunas from './lacunas.js';

const eventos = new EventTarget();
let dados = carregar();

/** Dados atuais. Só para leitura: mudar algo aqui sem atualizar() não salva nem redesenha. */
export function obter() {
  return dados;
}

/**
 * Aplica uma mudança (função que altera um rascunho) e salva.
 * O rascunho é uma cópia: se a função lançar erro no meio, os dados atuais ficam intactos.
 * Devolve false se o navegador não conseguiu salvar (o app.js avisa a pessoa).
 */
export function atualizar(mudanca, motivo = 'dados') {
  const rascunho = structuredClone(dados);
  mudanca(rascunho);
  dados = rascunho;
  const salvou = salvar(dados);
  eventos.dispatchEvent(new CustomEvent('mudou', { detail: { motivo, salvou } }));
  return salvou;
}

/** Troca todos os dados de uma vez (restaurar backup). Avisa com o motivo 'tudo'. */
export function substituirTudo(novos) {
  dados = novos;
  salvar(dados);
  eventos.dispatchEvent(new CustomEvent('mudou', { detail: { motivo: 'tudo', salvou: true } }));
}

/** Escuta as mudanças. Devolve a função que para de escutar. */
export function aoMudar(funcao) {
  const ouvinte = (e) => funcao(e.detail);
  eventos.addEventListener('mudou', ouvinte);
  return () => eventos.removeEventListener('mudou', ouvinte);
}

/** Id único e curto: prefixo, data em base 36 e um pedaço aleatório. */
function novoId(prefixo = 'f') {
  return `${prefixo}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Perfil ativo dentro de um rascunho; cai no primeiro se o ativo sumiu. */
function perfilDo(d) {
  return d.perfis.find((p) => p.id === d.perfilAtivo) ?? d.perfis[0];
}

/* Consultas */

export function perfilAtivo() {
  return perfilDo(dados);
}

/** Fixadas são por perfil: a mesma frase pode estar em destaque num perfil e não em outro. */
export function estaFixada(id) {
  return perfilAtivo().fixadas.includes(id);
}

export function frasePorId(id) {
  return dados.frases.find((f) => f.id === id);
}

export function categoriaPorId(id) {
  return dados.categorias.find((c) => c.id === id);
}

export function valorVariavel(chave) {
  return dados.variaveis.find((v) => v.chave === chave)?.valor?.trim() ?? '';
}

/** Troca {nome}, {curso} etc. pelos valores. Vazias ficam como estão, para a tela decidir. */
export function preencherVariaveis(texto, opcoes) {
  return variaveis.preencher(texto, dados.variaveis, opcoes);
}

/** Chaves de variável usadas no texto que ainda não têm valor. */
export function variaveisFaltando(texto) {
  return variaveis.faltando(texto, dados.variaveis);
}

/** Partes para desenhar: texto, variáveis (preenchidas ou vazias) e lacunas. */
export function partesDoTexto(texto) {
  return lacunas
    .partesComLacuna(texto, dados.listas)
    .flatMap((p) => (p.tipo === 'texto' ? variaveis.partes(p.valor, dados.variaveis) : [p]));
}

/** Texto para mostrar (títulos, Palco, rótulos): variáveis vazias saem e lacunas viram traço. */
export function textoVisivel(texto) {
  return lacunas.comTraco(variaveis.preencher(texto, dados.variaveis, { omitirFaltantes: true }));
}

export function listaPorId(id) {
  return dados.listas.find((l) => l.id === id);
}

/** Resposta do banco com o agradecimento na forma escolhida. */
function comAgradecimento(r) {
  if (r.id !== 'obrigado') return r;
  const forma = AGRADECIMENTOS[dados.ajustes.agradecimento] ?? AGRADECIMENTOS.obrigado;
  return { ...r, rotulo: forma.rotulo, texto: forma.texto };
}

/** Todas as respostas rápidas que podem ir para a doca (para o editor de perfil). */
export function bancoDeRespostas() {
  return dados.respostas.map(comAgradecimento);
}

/** As quatro respostas da doca, conforme o perfil ativo. */
export function respostasDaDoca() {
  return perfilAtivo()
    .respostas.map((id) => dados.respostas.find((r) => r.id === id))
    .filter(Boolean)
    .map(comAgradecimento);
}

/** Voz do perfil ativo ou, se ele não tiver uma, a voz padrão dos Ajustes. */
export function vozEfetiva() {
  const { vozURI, velocidade, tom } = dados.ajustes;
  return perfilAtivo().voz ?? { vozURI, velocidade, tom };
}

/** Estilo de exibição de um contexto: o próprio ou o global. */
export function estiloDe(categoriaId) {
  return categoriaPorId(categoriaId)?.estilo ?? dados.ajustes.estiloExibicao;
}

/* Frases */

/** Cria uma frase da pessoa e devolve o id. fixar: já entra nos destaques do perfil ativo. */
export function criarFrase({ texto, categoria, icone = null, cor = null, foto = null, textoCurto = null, fixar = false }) {
  const id = novoId();
  atualizar((d) => {
    d.frases.push({
      id,
      texto: texto.trim(),
      categoria,
      icone,
      cor,
      foto,
      textoCurto: textoCurto?.trim() || null,
      padrao: false,
      usos: 0,
      ultimoUso: null,
      criadaEm: new Date().toISOString(),
    });
    if (fixar) perfilDo(d).fixadas.push(id);
  }, 'frases');
  return id;
}

/**
 * Muda só os campos informados. Texto vazio vira null; texto da frase nunca fica vazio.
 * fixar liga ou desliga a frase nos destaques do perfil ativo.
 */
export function editarFrase(id, campos) {
  atualizar((d) => {
    const frase = d.frases.find((f) => f.id === id);
    if (!frase) return;
    for (const chave of ['texto', 'categoria', 'icone', 'cor', 'foto', 'textoCurto']) {
      if (chave in campos) frase[chave] = typeof campos[chave] === 'string' ? campos[chave].trim() || null : campos[chave];
    }
    if (!frase.texto) frase.texto = '…';
    if ('fixar' in campos) {
      const perfil = perfilDo(d);
      const ja = perfil.fixadas.includes(id);
      if (campos.fixar && !ja) perfil.fixadas.push(id);
      if (!campos.fixar && ja) perfil.fixadas = perfil.fixadas.filter((x) => x !== id);
    }
  }, 'frases');
}

/** Fixa ou desafixa no perfil ativo. Devolve true se a frase ficou fixada. */
export function alternarFixada(id) {
  let agora = false;
  atualizar((d) => {
    const perfil = perfilDo(d);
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

/**
 * Nova ordem para um grupo de frases. Em 'destaques' muda a ordem das fixadas do perfil;
 * num contexto, as frases do grupo trocam de lugar entre si e as outras ficam onde estão.
 */
export function reordenar(escopo, idsEmOrdem) {
  atualizar((d) => {
    if (escopo === 'destaques') {
      const perfil = perfilDo(d);
      const resto = perfil.fixadas.filter((id) => !idsEmOrdem.includes(id));
      perfil.fixadas = [...idsEmOrdem.filter((id) => perfil.fixadas.includes(id)), ...resto];
      return;
    }
    const posicoes = [];
    d.frases.forEach((f, i) => idsEmOrdem.includes(f.id) && posicoes.push(i));
    const porId = new Map(d.frases.map((f) => [f.id, f]));
    idsEmOrdem.forEach((id, i) => {
      if (posicoes[i] !== undefined) d.frases[posicoes[i]] = porId.get(id);
    });
  }, 'ordem');
}

/** Devolve as frases padrão apagadas e o texto original das editadas. As criadas ficam. */
export function restaurarPadroes() {
  let restauradas = 0;
  atualizar((d) => {
    const agora = new Date().toISOString();
    FRASES_PADRAO.forEach((original, posicao) => {
      const atual = d.frases.find((f) => f.id === original.id);
      if (!atual) {
        d.frases.splice(Math.min(posicao, d.frases.length), 0, {
          ...original,
          foto: null,
          textoCurto: null,
          usos: 0,
          ultimoUso: null,
          criadaEm: agora,
        });
        restauradas++;
      } else if (atual.texto !== original.texto || atual.categoria !== original.categoria || atual.icone !== original.icone) {
        Object.assign(atual, { texto: original.texto, categoria: original.categoria, icone: original.icone });
        restauradas++;
      }
    });
    // Contextos padrão apagados ou renomeados voltam; os criados pela pessoa ficam
    for (const c of dadosIniciais().categorias) {
      const atual = d.categorias.find((x) => x.id === c.id);
      if (!atual) d.categorias.push(c);
      else Object.assign(atual, { nome: c.nome, icone: c.icone });
    }
  }, 'frases');
  return restauradas;
}

/** Conta o uso da frase (ordem de "mais usadas"). Motivo 'uso': não redesenha, para o eco seguir no cartão. */
export function registrarUso(id) {
  atualizar((d) => {
    const frase = d.frases.find((f) => f.id === id);
    if (frase) {
      frase.usos += 1;
      frase.ultimoUso = new Date().toISOString();
    }
  }, 'uso');
}

/** Guarda o texto no topo do histórico do Escrever, sem repetir, com no máximo 20 itens. */
export function registrarHistorico(texto) {
  const limpo = texto.trim();
  if (!limpo) return;
  atualizar((d) => {
    d.historico = [{ texto: limpo, em: new Date().toISOString() }, ...d.historico.filter((h) => h.texto !== limpo)].slice(0, 20);
  }, 'historico');
}

/* Contextos */

/** Cria um contexto (categoria de frases) e devolve o id. */
export function criarCategoria(nome, icone = 'map-pin') {
  const id = novoId('c');
  atualizar((d) => d.categorias.push({ id, nome: nome.trim(), icone, estilo: null }), 'frases');
  return id;
}

/** Estilo de exibição de um contexto. Sem contexto, muda o estilo global e limpa os próprios. */
export function definirEstilo(categoriaId, estilo) {
  atualizar((d) => {
    if (categoriaId) {
      const c = d.categorias.find((x) => x.id === categoriaId);
      if (c) c.estilo = estilo;
    } else {
      d.ajustes.estiloExibicao = estilo;
      d.categorias.forEach((c) => (c.estilo = null));
    }
  }, 'estilo');
}

/* Variáveis */

/** Grava o valor de uma variável existente ({nome}, {curso} ou criada pela pessoa). */
export function definirVariavel(chave, valor) {
  atualizar((d) => {
    const v = d.variaveis.find((x) => x.chave === chave);
    if (v) v.valor = valor.trim();
  }, 'variaveis');
}

/** Cria uma variável a partir do rótulo e devolve a chave gerada (ex.: "matricula_ufma"). */
export function criarVariavel(rotulo, valor = '') {
  const chave = variaveis.chaveDoRotulo(rotulo, dados.variaveis.map((v) => v.chave));
  atualizar((d) => d.variaveis.push({ chave, rotulo: rotulo.trim(), valor: valor.trim() }), 'variaveis');
  return chave;
}

export function renomearVariavel(chave, rotulo) {
  atualizar((d) => {
    const v = d.variaveis.find((x) => x.chave === chave);
    if (v && rotulo.trim()) v.rotulo = rotulo.trim();
  }, 'variaveis');
}

/** Apaga a variável. Frases que a usavam passam a ter o trecho omitido na fala. */
export function apagarVariavel(chave) {
  if (chave === 'nome' || chave === 'curso') return;
  atualizar((d) => (d.variaveis = d.variaveis.filter((v) => v.chave !== chave)), 'variaveis');
}

/* Listas de lacuna */

/** Cria uma lista de opções para lacunas. O id sai do nome e é o que vai no texto ({?id}). */
export function criarLista(nome) {
  const id = variaveis.chaveDoRotulo(nome, dados.listas.map((l) => l.id));
  atualizar((d) => d.listas.push({ id, nome: nome.trim(), icone: 'list', opcoes: [] }), 'listas');
  return id;
}

export function renomearLista(id, nome) {
  atualizar((d) => {
    const l = d.listas.find((x) => x.id === id);
    if (l && nome.trim()) l.nome = nome.trim();
  }, 'listas');
}

/** Quantas frases usam a lista (para avisar antes de apagar). */
export function frasesComLista(id) {
  return dados.frases.filter((f) => lacunas.lacunasDoTexto(f.texto).includes(id));
}

export function apagarLista(id) {
  atualizar((d) => (d.listas = d.listas.filter((l) => l.id !== id)), 'listas');
}

/** Acrescenta uma opção à lista, ignorando repetida (sem diferença de maiúsculas). */
export function adicionarOpcao(listaId, texto) {
  const limpo = texto.trim();
  if (!limpo) return;
  atualizar((d) => {
    const l = d.listas.find((x) => x.id === listaId);
    if (l && !l.opcoes.some((o) => o.texto.toLowerCase() === limpo.toLowerCase())) {
      l.opcoes.push({ id: novoId('o'), texto: limpo });
    }
  }, 'listas');
}

export function editarOpcao(listaId, opcaoId, texto) {
  atualizar((d) => {
    const o = d.listas.find((x) => x.id === listaId)?.opcoes.find((x) => x.id === opcaoId);
    if (o && texto.trim()) o.texto = texto.trim();
  }, 'listas');
}

export function removerOpcao(listaId, opcaoId) {
  atualizar((d) => {
    const l = d.listas.find((x) => x.id === listaId);
    if (l) l.opcoes = l.opcoes.filter((o) => o.id !== opcaoId);
  }, 'listas');
}

/* Textos editáveis da Fase 3: respostas do atendente e frases de emergência */

/** campo: 'respostasAtendente' | 'frasesEmergencia'. textos: lista final, na ordem. */
export function definirTextos(campo, textos) {
  atualizar((d) => {
    d[campo] = textos
      .map((t) => t.trim())
      .filter(Boolean)
      .map((texto, i) => ({ id: `${campo === 'frasesEmergencia' ? 'fe' : 'ra'}-${Date.now().toString(36)}-${i}`, texto }));
  }, 'textos');
}

/* Pacotes de frases */

const mesmoNome = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Contextos do app que o pacote vai usar (pelo nome) e quantas frases sairiam ao substituir. */
export function previaDeSubstituicao(pacote) {
  const nomes = [...new Set(pacote.frases.map((f) => f.contexto))];
  const ids = dados.categorias.filter((c) => nomes.some((n) => mesmoNome(n, c.nome))).map((c) => c.id);
  return { contextos: nomes, saem: dados.frases.filter((f) => ids.includes(f.categoria)).length };
}

/**
 * Aplica um pacote já validado (pacotes.normalizarPacote).
 *   modo 'adicionar': junta as frases; uma frase igual no mesmo contexto não se repete.
 *   modo 'substituir': antes, tira as frases dos contextos que vêm no pacote (os outros ficam).
 * Contextos e listas são casados pelo nome; o que não existe é criado. As lacunas do pacote
 * apontam para ids de lista do outro aparelho, então são remapeadas para os ids daqui.
 * @returns {{ adicionadas: number, removidas: number }}
 */
export function importarPacote(pacote, modo = 'adicionar') {
  let adicionadas = 0;
  let removidas = 0;
  atualizar((d) => {
    // Listas: casa pelo nome (junta opções novas) ou cria com id livre
    const mapaListas = new Map();
    for (const l of pacote.listas) {
      let local = d.listas.find((x) => mesmoNome(x.nome, l.nome));
      if (!local) {
        local = { id: variaveis.chaveDoRotulo(l.nome, d.listas.map((x) => x.id)), nome: l.nome, icone: l.icone, opcoes: [] };
        d.listas.push(local);
      }
      for (const opcao of l.opcoes) {
        if (!local.opcoes.some((o) => mesmoNome(o.texto, opcao))) local.opcoes.push({ id: novoId('o'), texto: opcao });
      }
      mapaListas.set(l.id, local.id);
    }
    // Contextos: casa pelo nome ou cria
    const idDoContexto = (nome) => {
      let c = d.categorias.find((x) => mesmoNome(x.nome, nome));
      if (!c) {
        const icone = pacote.categorias.find((x) => mesmoNome(x.nome, nome))?.icone ?? 'map-pin';
        c = { id: novoId('c'), nome, icone, estilo: null };
        d.categorias.push(c);
      }
      return c.id;
    };
    const contextos = new Set(pacote.frases.map((f) => idDoContexto(f.contexto)));
    if (modo === 'substituir') {
      const antes = d.frases.length;
      const saem = new Set(d.frases.filter((f) => contextos.has(f.categoria)).map((f) => f.id));
      d.frases = d.frases.filter((f) => !saem.has(f.id));
      d.perfis.forEach((p) => (p.fixadas = p.fixadas.filter((id) => !saem.has(id))));
      removidas = antes - d.frases.length;
    }
    const agora = new Date().toISOString();
    for (const f of pacote.frases) {
      const categoria = idDoContexto(f.contexto);
      // Lacunas do pacote apontam para as listas daqui; uma lacuna sem lista fica e pede digitação
      const textoLocal = f.texto.replace(/\{\?([a-z0-9_-]+)\}/gi, (inteiro, id) => (mapaListas.has(id) ? `{?${mapaListas.get(id)}}` : inteiro));
      if (d.frases.some((x) => x.categoria === categoria && mesmoNome(x.texto, textoLocal))) continue;
      d.frases.push({
        id: novoId(),
        texto: textoLocal,
        categoria,
        icone: f.icone,
        cor: f.cor,
        foto: null,
        textoCurto: f.textoCurto,
        padrao: false,
        usos: 0,
        ultimoUso: null,
        criadaEm: agora,
      });
      adicionadas++;
    }
  }, 'frases');
  return { adicionadas, removidas };
}

/* Perfis */

/** Cria um perfil de contexto e devolve o id. Fixadas que não existem mais são descartadas. */
export function criarPerfil({ nome, icone, fixadas = [], respostas, voz = null }) {
  const id = novoId('p');
  atualizar((d) => {
    const existentes = new Set(d.frases.map((f) => f.id));
    d.perfis.push(perfilNovo({ id, nome: nome.trim() || 'Perfil', icone, fixadas: fixadas.filter((x) => existentes.has(x)), respostas, voz }));
  }, 'perfis');
  return id;
}

/** Muda nome, ícone, respostas da doca (sempre 4) e voz do perfil. voz null: usa a voz geral. */
export function editarPerfil(id, campos) {
  atualizar((d) => {
    const p = d.perfis.find((x) => x.id === id);
    if (!p) return;
    if (typeof campos.nome === 'string' && campos.nome.trim()) p.nome = campos.nome.trim();
    if (campos.icone) p.icone = campos.icone;
    if (Array.isArray(campos.respostas) && campos.respostas.length === 4) p.respostas = campos.respostas;
    if ('voz' in campos) p.voz = campos.voz;
  }, 'perfis');
}

/** O perfil "geral" e o último perfil nunca são apagados. */
export function apagarPerfil(id) {
  if (id === 'geral' || dados.perfis.length < 2) return;
  atualizar((d) => {
    d.perfis = d.perfis.filter((p) => p.id !== id);
    if (d.perfilAtivo === id) d.perfilAtivo = d.perfis[0].id;
  }, 'perfis');
}

/** Troca o perfil ativo: muda destaques, respostas da doca e voz. */
export function trocarPerfil(id) {
  if (!dados.perfis.some((p) => p.id === id)) return;
  atualizar((d) => (d.perfilAtivo = id), 'perfis');
}

/** Cria uma resposta rápida nova no banco de respostas e devolve o id. */
export function criarResposta({ rotulo, texto, icone = 'chat-text' }) {
  const id = novoId('r');
  atualizar((d) => d.respostas.push({ id, rotulo: rotulo.trim(), texto: texto.trim(), icone }), 'perfis');
  return id;
}

/* Ajustes */

/** Muda um ajuste. Motivo 'ajustes': o app.js reaplica aparência e voz. */
export function mudarAjuste(chave, valor) {
  atualizar((d) => {
    d.ajustes[chave] = valor;
  }, 'ajustes');
}
