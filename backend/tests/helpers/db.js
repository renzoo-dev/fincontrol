// Banco de dados da suíte de testes.
//
// Os testes rodam contra um Postgres de VERDADE (`fincontrol_test`), não contra
// um mock do Prisma. Não é preciosismo: quase toda a regra financeira do
// FinControl mora dentro de uma consulta — o `groupBy`/`_sum` do saldo (RN02), o
// `NUMERIC(14,2)` que impede dinheiro em ponto flutuante, os CHECK constraints
// (`amount > 0`, XOR categoryId/transferId) e o `$transaction` que dá
// atomicidade à transferência (RN08). Com o Prisma mockado, o saldo passaria a
// ser conferido contra um mock escrito por nós, e nada disso teria cobertura.
const prisma = require('../../src/lib/prisma');
const env = require('../../src/config/env');

// Guarda de segurança. `resetDatabase()` apaga TODAS as tabelas; um
// DATABASE_URL apontado para o banco errado apagaria os dados de
// desenvolvimento sem nenhum aviso. Exigir o sufixo `_test` no nome do banco
// torna esse acidente impossível, e falhar já na importação do módulo é melhor
// do que falhar no meio da suíte (com o estrago já feito).
const databaseName = new URL(env.DATABASE_URL).pathname.slice(1);

if (!databaseName.endsWith('_test')) {
  throw new Error(
    `Recusando rodar os testes: o banco "${databaseName}" não termina em "_test". ` +
      'A suíte trunca todas as tabelas — verifique o DATABASE_URL do backend/.env.test.',
  );
}

// TRUNCATE, e não DELETE: além de mais rápido, o CASCADE resolve a ordem das
// foreign keys sozinho (Transaction → Account → User) sem precisar manter uma
// lista ordenada que envelhece a cada tabela nova.
//
// TRUNCATE toma um lock ACCESS EXCLUSIVE na tabela. É por isso que o script de
// teste passa `--test-concurrency=1`: dois arquivos de teste em paralelo contra
// o mesmo banco se atropelariam aqui.
async function resetDatabase() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "Transaction", "Account", "Token", "RefreshToken", "Category", "User" RESTART IDENTITY CASCADE',
  );
}

// Categorias mínimas para exercitar RN05 (uma INCOME e uma EXPENSE). Não
// reaproveita `prisma/seed.js` de propósito: o teste precisa dos ids em mãos, e
// um par fixo é mais legível do que procurar categoria por nome dentro de uma
// lista de dezesseis.
async function seedCategories() {
  const [income, expense] = await Promise.all([
    prisma.category.create({ data: { name: 'Salário', type: 'INCOME' } }),
    prisma.category.create({ data: { name: 'Alimentação', type: 'EXPENSE' } }),
  ]);

  return { income, expense };
}

module.exports = { prisma, resetDatabase, seedCategories };
