// Carga sintética para medir performance de consulta (Sprint 15).
//
// Por que este arquivo é versionado, apesar de não fazer parte da aplicação:
// ele é a evidência por trás de cada índice criado na Sprint 15. Os planos de
// execução anotados em docs/05-decisoes-tecnicas.md só valem alguma coisa se
// alguém — inclusive o próprio autor, meses depois — conseguir reproduzi-los.
// Sem o script, a medição vira afirmação.
//
// Uso:
//   npm run perf:seed                 # ~20.000 transações
//   npm run perf:seed -- --count=50000
//
// Depois, para restaurar o banco de teste ao estado que a suíte espera:
//   npm run perf:clean
const { PrismaClient } = require('../src/generated/prisma/client.ts');
const env = require('../src/config/env');

// MESMA guarda de tests/helpers/db.js, pelo mesmo motivo. Este script escreve
// dezenas de milhares de linhas e o `--clean` trunca as tabelas: apontado sem
// querer para o banco de desenvolvimento, destruiria os dados de dev sem
// nenhum aviso. Falhar na importação é melhor do que falhar no meio, com o
// estrago já feito.
const databaseName = new URL(env.DATABASE_URL).pathname.slice(1);

if (!databaseName.endsWith('_test')) {
  throw new Error(
    `Recusando rodar: o banco "${databaseName}" não termina em "_test". ` +
      'Este script escreve dezenas de milhares de linhas — rode com ' +
      '`node --env-file=.env.test scripts/seed-perf.js`.',
  );
}

const prisma = new PrismaClient();

// Distribuição DELIBERADAMENTE desigual entre as contas.
//
// Com 5 contas de 4.000 transações cada, qualquer busca por conta já descarta
// 80% da tabela e qualquer índice por accountId parece excelente — o número
// mediria a distribuição artificial, não o índice. Concentrando ~70% numa
// conta só, o planejador enfrenta a seletividade que existe na vida real
// (uma conta principal e outras pouco usadas), e um índice que só ajuda no
// caso fácil aparece como o que é.
const ACCOUNT_SHARES = [0.7, 0.15, 0.08, 0.05, 0.02];

const BANK_NAMES = ['Nubank', 'Itaú', 'Banco do Brasil', 'Bradesco', 'Inter'];

// Hash bcrypt fixo (de 'senha-de-teste-123'), o mesmo de tests/helpers.
// Gerar um hash real aqui só gastaria os ~100ms que o bcrypt custa de propósito.
const PASSWORD_HASH = '$2b$10$dMVzM8a1rJH7306Q5df5L.7gKdEo1VXIoCRiUf9fSFTLV5eSS6/PK';

// Gerador com semente fixa (xorshift32). `Math.random()` faria cada execução
// produzir uma tabela diferente, e dois EXPLAIN ANALYZE deixariam de ser
// comparáveis entre si — que é exatamente o uso deste script.
function makeRandom(seed = 20260915) {
  let state = seed;

  return function random() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;

    return state / 0xffffffff;
  };
}

function parseCount(argv) {
  const arg = argv.find((value) => value.startsWith('--count='));
  const count = arg ? Number(arg.slice('--count='.length)) : 20000;

  if (!Number.isInteger(count) || count < 1) {
    throw new Error(`--count inválido: ${arg}`);
  }

  return count;
}

async function clean() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "Transaction", "Account", "Token", "RefreshToken", "Category", "User" RESTART IDENTITY CASCADE',
  );
  console.log(`Banco "${databaseName}" truncado.`);
}

async function seed(count) {
  await clean();

  const [incomeCategory, expenseCategory] = await Promise.all([
    prisma.category.create({ data: { name: 'Salário', type: 'INCOME' } }),
    prisma.category.create({ data: { name: 'Alimentação', type: 'EXPENSE' } }),
  ]);

  const user = await prisma.user.create({
    data: {
      name: 'Usuário de Carga',
      email: `perf-${Date.now()}@fincontrol.test`,
      emailVerified: true,
      passwordHash: PASSWORD_HASH,
    },
  });

  const accounts = [];
  for (const [index, bankName] of BANK_NAMES.entries()) {
    accounts.push(
      await prisma.account.create({
        data: {
          userId: user.id,
          bankName,
          // Não usa getBankIcon de propósito: o slug exato é irrelevante para
          // uma medição de plano de consulta, e depender da constante ligaria
          // este script a uma lista que pode mudar.
          bankImg: `perf-${index}`,
          initialBalance: '1000.00',
        },
      }),
    );
  }

  const random = makeRandom();
  const rows = [];

  // Datas espalhadas em 24 meses de passado e 3 de futuro. O futuro importa:
  // é o que faz o corte da RN09 (`date <= hoje`) descartar linhas de verdade
  // no EXPLAIN, em vez de a condição ser sempre verdadeira.
  const today = new Date();
  const PAST_DAYS = 730;
  const FUTURE_DAYS = 90;

  for (let i = 0; i < count; i += 1) {
    // Sorteia a conta respeitando ACCOUNT_SHARES (roleta acumulada).
    const draw = random();
    let cumulative = 0;
    let accountIndex = ACCOUNT_SHARES.length - 1;

    for (let s = 0; s < ACCOUNT_SHARES.length; s += 1) {
      cumulative += ACCOUNT_SHARES[s];
      if (draw <= cumulative) {
        accountIndex = s;
        break;
      }
    }

    const offsetDays = Math.floor(random() * (PAST_DAYS + FUTURE_DAYS)) - PAST_DAYS;
    const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
    date.setUTCDate(date.getUTCDate() + offsetDays);

    const isIncome = random() < 0.3;

    // 1 em cada 8 vira perna de transferência: categoryId nulo e transferId
    // preenchido (RN06, o XOR do banco). Sem elas a tabela não exercitaria o
    // filtro `transferId: null` que a agregação do dashboard usa (RN03).
    const isTransferLeg = random() < 0.125;

    rows.push({
      accountId: accounts[accountIndex].id,
      categoryId: isTransferLeg ? null : isIncome ? incomeCategory.id : expenseCategory.id,
      transferId: isTransferLeg ? crypto.randomUUID() : null,
      amount: (Math.floor(random() * 500000) / 100 + 0.01).toFixed(2),
      direction: isIncome ? 'IN' : 'OUT',
      description: `Movimentação de carga ${i}`,
      date,
      // 1 em cada 20 já nasce soft-deletada (RN11) — a coluna `deletedAt`
      // entra no WHERE de toda consulta, então ela precisa ter os dois
      // valores para o índice parcial fazer alguma diferença mensurável.
      deletedAt: random() < 0.05 ? new Date() : null,
    });
  }

  // Lotes de 5.000: um createMany único com 20 mil linhas monta um INSERT com
  // 200 mil parâmetros e estoura o limite do protocolo do Postgres (65.535).
  const BATCH = 5000;
  for (let i = 0; i < rows.length; i += BATCH) {
    await prisma.transaction.createMany({ data: rows.slice(i, i + BATCH) });
    console.log(`  ${Math.min(i + BATCH, rows.length)}/${rows.length}`);
  }

  // ANALYZE é obrigatório, não zelo: sem estatísticas atualizadas o planejador
  // ainda acha que a tabela tem ~0 linhas e escolhe Seq Scan para tudo. O
  // EXPLAIN rodado antes disto mede o planejador desinformado, não o índice.
  await prisma.$executeRawUnsafe('ANALYZE "Transaction", "Account", "Category"');

  const perAccount = await prisma.transaction.groupBy({
    by: ['accountId'],
    _count: { _all: true },
  });

  console.log(`\n${count} transações criadas para o usuário ${user.id}.`);
  console.log('Distribuição por conta:');
  for (const account of accounts) {
    const found = perAccount.find((group) => group.accountId === account.id);
    const total = found?._count._all ?? 0;
    console.log(`  ${account.bankName.padEnd(16)} ${String(total).padStart(6)}  (${account.id})`);
  }
}

async function main() {
  if (process.argv.includes('--clean')) {
    await clean();
    return;
  }

  await seed(parseCount(process.argv));
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
