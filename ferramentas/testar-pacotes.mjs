// Testa os pacotes de frases: ida e volta pelo link, privacidade e links malformados ou hostis.
// Uso: node ferramentas/testar-pacotes.mjs
import { montarPacote, codificar, decodificar, normalizarPacote, linkDoPacote, codigoDoLink, ErroDePacote } from '../js/pacotes.js';
import { dadosIniciais } from '../js/migracoes.js';

let falhas = 0;
const conferir = (descricao, condicao) => {
  if (!condicao) falhas++;
  console.log(`${condicao ? 'ok   ' : 'FALHA'} ${descricao}`);
};

// Dados com coisas que NÃO podem sair no pacote
const dados = dadosIniciais();
dados.variaveis.find((v) => v.chave === 'nome').valor = 'Ana Souza';
dados.frases.push({
  id: 'f-1',
  texto: 'Meu nome é {nome}, quero {?ru}.',
  categoria: 'ru',
  icone: 'star',
  cor: 'medio',
  foto: 'foto-abc',
  textoCurto: 'Nome',
  padrao: false,
  usos: 9,
  ultimoUso: null,
  criadaEm: '',
});
const ids = ['f-1', 'p-ru-1', 'p-social-9'];
const pacote = montarPacote(dados, { nome: 'RU e passeio', ids });
const json = JSON.stringify(pacote);

conferir('três frases no pacote', pacote.frases.length === 3);
conferir('sem foto', !json.includes('foto-abc') && !('foto' in pacote.frases[0]));
conferir('sem valor de variável (token fica)', !json.includes('Ana Souza') && json.includes('{nome}'));
conferir('sem usos nem ids internos', !json.includes('"usos"') && !json.includes('p-ru-1'));
conferir('leva as listas das lacunas usadas', pacote.listas.map((l) => l.id).sort().join() === 'lugares,ru');
conferir('contextos pelo nome', pacote.frases[0].contexto === 'RU' && pacote.categorias.some((c) => c.nome === 'Social'));

const codigo = await codificar(pacote);
const link = linkDoPacote(codigo, 'https://ecoa.vercel.app/');
conferir('código compactado começa com z', codigo.startsWith('z'));
conferir('link só com caracteres seguros', /^https:\/\/ecoa\.vercel\.app\/#pacote=[A-Za-z0-9_-]+$/.test(link));
conferir('codigoDoLink extrai o código', codigoDoLink(link) === codigo);
const volta = await decodificar(codigoDoLink(link));
conferir('ida e volta preserva tudo', JSON.stringify(volta) === JSON.stringify(normalizarPacote(pacote)));
console.log(`      tamanho do link: ${link.length} caracteres para ${pacote.frases.length} frases`);

// Pacote grande: 60 frases cabem num link razoável?
const grande = montarPacote(dados, { nome: 'Tudo', ids: dados.frases.map((f) => f.id) });
const linkGrande = linkDoPacote(await codificar(grande), 'https://ecoa.vercel.app/');
console.log(`      pacote com ${grande.frases.length} frases: link de ${linkGrande.length} caracteres`);

// Links ruins
const falhaCom = async (descricao, codigoRuim) => {
  try {
    await decodificar(codigoRuim);
    conferir(descricao, false);
  } catch (e) {
    conferir(`${descricao} (${e.message})`, e instanceof ErroDePacote);
  }
};
await falhaCom('link cortado pela metade', codigo.slice(0, Math.floor(codigo.length / 2)));
await falhaCom('prefixo desconhecido', 'x' + codigo.slice(1));
await falhaCom('JSON que não é pacote', 'j' + Buffer.from(JSON.stringify({ frases: [] })).toString('base64url'));
await falhaCom('pacote vazio', 'j' + Buffer.from(JSON.stringify({ formato: 'ecoa-pacote', versao: 1, frases: [] })).toString('base64url'));
await falhaCom('versão futura', 'j' + Buffer.from(JSON.stringify({ formato: 'ecoa-pacote', versao: 9, frases: [{ texto: 'a' }] })).toString('base64url'));

// Pacote hostil: valores perigosos são limpos
const hostil = normalizarPacote({
  formato: 'ecoa-pacote',
  versao: 1,
  nome: 'x'.repeat(500),
  categorias: [{ nome: 'Ruim', icone: '"><script>' }],
  listas: [{ id: '"><', nome: 'L', opcoes: [] }],
  frases: [{ texto: 'Oi', contexto: 'Ruim', icone: 'javascript:alert(1)', cor: 'red' }, { texto: '' }],
});
conferir('hostil: ícone e cor inválidos viram nulos', hostil.frases[0].icone === null && hostil.frases[0].cor === null);
conferir('hostil: lista com id inválido descartada', hostil.listas.length === 0);
conferir('hostil: nome cortado e frase vazia descartada', hostil.nome.length === 40 && hostil.frases.length === 1);
conferir('hostil: ícone do contexto vira padrão', hostil.categorias[0].icone === 'map-pin');

console.log(falhas ? `\n${falhas} falha(s).` : '\nPacotes ok.');
process.exit(falhas ? 1 : 0);
