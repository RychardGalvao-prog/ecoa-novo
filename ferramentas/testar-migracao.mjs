// Testa se dados da Fase 1 (localStorage e backup exportado) abrem sem perda no esquema atual.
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

for (const arquivo of ['fase-1-localstorage.json', 'fase-1-backup.json']) {
  console.log(`\n${arquivo}`);
  const original = JSON.parse(await readFile(pasta + arquivo, 'utf8'));
  const d = migrar(original);
  const frase = (id) => d.frases.find((f) => f.id === id);
  const criada = d.frases.find((f) => f.texto === 'Minha matrícula é 2024001234.');
  const geral = d.perfis.find((p) => p.id === 'geral');

  conferir(`esquema na versão ${VERSAO_ESQUEMA}`, d.versaoEsquema === VERSAO_ESQUEMA);
  conferir('mesmo número de frases', d.frases.length === original.frases.length);
  conferir('frase criada preservada, com ícone e contexto', criada?.icone === 'star' && criada?.categoria === 'secretaria');
  conferir('frase padrão removida continua fora', !frase('p-ru-2'));
  conferir('frase padrão editada mantém o texto novo', frase('p-social-1')?.texto === 'Oi, tudo certo?');
  conferir('contagem de usos preservada', frase('p-ru-1')?.usos === 3);
  conferir('fixadas preservadas e na mesma ordem', JSON.stringify(geral.fixadas) === JSON.stringify(original.perfis[0].fixadas));
  conferir('perfil ganhou as quatro respostas da doca', geral.respostas.length === 4);
  conferir('histórico preservado', d.historico.length === 2 && d.historico[0].texto === original.historico[0].texto);
  conferir('tema, cor, texto e velocidade preservados',
    d.ajustes.tema === 'escuro' && d.ajustes.corDestaque === '#6a2c5a' && d.ajustes.tamanhoTexto === 1.2 && d.ajustes.velocidade === 0.9);
  conferir('agradecimento "obrigada" preservado', d.ajustes.agradecimento === 'obrigada');
  conferir('abertura editada preservada', d.abertura.texto === original.abertura.texto);
  conferir('variável nome virou lista com o valor', d.variaveis.find((v) => v.chave === 'nome')?.valor === 'Ana');
  conferir('onboarding marcado como feito', d.onboardingFeito === true);
  conferir('frases ganharam foto e texto curto vazios', d.frases.every((f) => f.foto === null && 'textoCurto' in f));
  conferir('migrar de novo não muda nada', JSON.stringify(migrar(d)) === JSON.stringify(d));
}

// Agradecimento neutro da Fase 1 continua falando "Obrigado"
const neutro = migrar({ versaoEsquema: 1, frases: [], ajustes: { agradecimento: 'neutro' } });
console.log('\ncasos extremos');
conferir('neutro da Fase 1 vira "obrigado"', neutro.ajustes.agradecimento === 'obrigado');
let recusou = false;
try {
  migrar({ versaoEsquema: 99, frases: [] });
} catch {
  recusou = true;
}
conferir('backup de versão futura é recusado', recusou);

console.log(falhas ? `\n${falhas} falha(s).` : '\nMigração sem perdas.');
process.exit(falhas ? 1 : 0);
