// Testa se dados reais das Fases 1 e 2 (localStorage e backup exportado) abrem sem perda no esquema atual.
// Os arquivos em testes/dados foram gerados pelo próprio app em cada fase, antes da mudança de esquema.
// Uso: node ferramentas/testar-migracao.mjs
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { migrar, VERSAO_ESQUEMA } from '../js/migracoes.js';

const pasta = fileURLToPath(new URL('../testes/dados/', import.meta.url));
let falhas = 0;

function conferir(descricao, condicao) {
  if (!condicao) falhas++;
  console.log(`  ${condicao ? 'ok   ' : 'FALHA'} ${descricao}`);
}

async function ler(arquivo) {
  return JSON.parse(await readFile(pasta + arquivo, 'utf8'));
}

/** Conferências que valem para qualquer origem: o que a Fase 3 acrescenta. */
function conferirFase3(d, original) {
  conferir(`esquema na versão ${VERSAO_ESQUEMA}`, d.versaoEsquema === VERSAO_ESQUEMA);
  conferir('listas de lacuna criadas', d.listas.length === 3 && d.listas.every((l) => l.opcoes.length > 0));
  conferir('frases com lacuna acrescentadas', ['p-secretaria-9', 'p-ru-8', 'p-social-9'].every((id) => d.frases.some((f) => f.id === id)));
  conferir('nenhuma frase antiga perdida', original.frases.every((f) => d.frases.some((x) => x.id === f.id)));
  conferir('respostas do atendente e frases de emergência', d.respostasAtendente.length === 8 && d.frasesEmergencia.length === 6);
  conferir('linha de apoio padrão', d.ajustes.linhaApoio.startsWith('Pode falar normalmente'));
  conferir('migrar de novo não muda nada', JSON.stringify(migrar(d)) === JSON.stringify(d));
}

for (const arquivo of ['fase-1-localstorage.json', 'fase-1-backup.json']) {
  console.log(`\n${arquivo}`);
  const original = await ler(arquivo);
  const d = migrar(original);
  const frase = (id) => d.frases.find((f) => f.id === id);
  const criada = d.frases.find((f) => f.texto === 'Minha matrícula é 2024001234.');
  const geral = d.perfis.find((p) => p.id === 'geral');

  conferirFase3(d, original);
  conferir('frase criada preservada, com ícone e contexto', criada?.icone === 'star' && criada?.categoria === 'secretaria');
  conferir('frase padrão removida continua fora', !frase('p-ru-2'));
  conferir('frase padrão editada mantém o texto novo', frase('p-social-1')?.texto === 'Oi, tudo certo?');
  conferir('contagem de usos preservada', frase('p-ru-1')?.usos === 3);
  conferir('fixadas preservadas e na mesma ordem', JSON.stringify(geral.fixadas) === JSON.stringify(original.perfis[0].fixadas));
  conferir('perfil ganhou as quatro respostas da doca', geral.respostas.length === 4);
  conferir('histórico preservado', d.historico.length === 2 && d.historico[0].texto === original.historico[0].texto);
  conferir(
    'tema, cor, texto e velocidade preservados',
    d.ajustes.tema === 'escuro' && d.ajustes.corDestaque === '#6a2c5a' && d.ajustes.tamanhoTexto === 1.2 && d.ajustes.velocidade === 0.9,
  );
  conferir('agradecimento "obrigada" preservado', d.ajustes.agradecimento === 'obrigada');
  conferir('abertura editada preservada', d.abertura.texto === original.abertura.texto);
  conferir('variável nome virou lista com o valor', d.variaveis.find((v) => v.chave === 'nome')?.valor === 'Ana');
  conferir('onboarding marcado como feito', d.onboardingFeito === true);
}

for (const arquivo of ['fase-2-localstorage.json', 'fase-2-backup.json']) {
  console.log(`\n${arquivo}`);
  const original = await ler(arquivo);
  const d = migrar(original);
  const prova = d.perfis.find((p) => p.nome === 'Dia de prova');
  const comFoto = d.frases.find((f) => f.texto === 'Quero este prato.');

  conferirFase3(d, original);
  conferir('dois perfis, o de prova em uso', d.perfis.length === 2 && d.perfilAtivo === prova?.id);
  conferir('perfil com respostas e voz própria', prova?.respostas.join() === 'sim,nao,espera,repetir' && prova?.voz?.velocidade === 0.8);
  conferir('resposta criada preservada', d.respostas.some((r) => r.rotulo === 'Pode sim'));
  conferir(
    'variáveis com valores',
    d.variaveis.find((v) => v.chave === 'nome')?.valor === 'Bia' && d.variaveis.find((v) => v.chave === 'matricula')?.valor === '2023009876',
  );
  conferir('apresentação ativa', d.apresentacao.ativa === true);
  conferir('frase com cor preservada', d.frases.find((f) => f.texto.startsWith('Minha matrícula'))?.cor === 'medio');
  conferir('frase aponta para a foto', typeof comFoto?.foto === 'string' && comFoto.foto.startsWith('foto-'));
  conferir('estilo do contexto RU', d.categorias.find((c) => c.id === 'ru')?.estilo === 'lista');
  conferir(
    'ajustes da Fase 2',
    d.ajustes.mao === 'canhoto' && d.ajustes.agradecimento === 'obrigada' && d.ajustes.modoComunicacao === 'ambos' && d.ajustes.som === true,
  );
  conferir('histórico preservado', d.historico[0]?.texto === 'Preciso de mais tempo na prova.');
  if (arquivo.includes('backup')) conferir('backup traz a foto em base64', Object.values(original.fotos ?? {}).some((v) => v.startsWith('data:image/')));
}

console.log('\ncasos extremos');
const neutro = migrar({ versaoEsquema: 1, frases: [], ajustes: { agradecimento: 'neutro' } });
conferir('neutro da Fase 1 vira "obrigado"', neutro.ajustes.agradecimento === 'obrigado');
let recusou = false;
try {
  migrar({ versaoEsquema: 99, frases: [] });
} catch {
  recusou = true;
}
conferir('backup de versão futura é recusado', recusou);
const hostil = migrar({
  versaoEsquema: 3,
  frases: [{ id: 'a', texto: 'x', icone: '"><img src=x>' }],
  listas: [{ id: 'x"><', nome: 'Ruim', opcoes: [] }],
  ajustes: { tamanhoTexto: '999', corDestaque: 'red;background:url(x)', tema: 'roxo' },
});
conferir(
  'valores hostis são descartados',
  hostil.frases[0].icone === null && hostil.listas.length === 0 && hostil.ajustes.tamanhoTexto === 1 && hostil.ajustes.corDestaque === null,
);

console.log(falhas ? `\n${falhas} falha(s).` : '\nMigração sem perdas.');
process.exit(falhas ? 1 : 0);
