const { PrismaClient } = require('../src/generated/prisma/client.ts');

const prisma = new PrismaClient();

const incomeCategories = ['Salário', 'Freelance', 'Venda', 'Investimentos', 'Benefícios', 'Outros'];

const expenseCategories = [
  'Alimentação',
  'Transporte',
  'Moradia',
  'Educação',
  'Saúde',
  'Lazer',
  'Compras',
  'Assinaturas',
  'Serviços',
  'Outros',
];

// Guarda de idempotência (Sprint 16).
//
// `Category` não tem unique constraint em (name, type), então um segundo
// `npm run seed` duplicaria as dezesseis categorias globais — e, diferente de
// um erro, isso não avisa: a duplicação só aparece como opção repetida no
// select do modal de movimentação.
//
// Isso importa porque em produção este seed é rodado À MÃO, uma vez, da máquina
// local — o plano free do Render não tem shell nem one-off jobs:
//
//   env -u DATABASE_URL node --env-file=.env.production.local prisma/seed.js
//
// O `env -u` não é enfeite: se DATABASE_URL já estiver exportada no terminal,
// ela VENCE o --env-file (regra do Node) e o seed iria para o banco errado sem
// avisar. E chamar este arquivo direto pelo Node, em vez de `prisma db seed`,
// mantém o .env de desenvolvimento fora da cadeia — quem o carrega é o
// prisma.config.ts, que só o CLI do Prisma lê. Ver docs/05, Sprint 16.
//
// Ele ficou deliberadamente FORA do pipeline de deploy justamente para não
// rodar a cada publicação; a contrapartida é que o disparo é manual, e disparo
// manual se repete por engano.
//
// A checagem é "existe alguma categoria?", não "existe esta categoria?": o
// conjunto é carregado inteiro ou nenhum, e um upsert por nome esconderia o
// caso em que alguém rodou o seed contra um banco já em uso.
async function main() {
  const existentes = await prisma.category.count();

  if (existentes > 0) {
    console.log(
      `Seed ignorado: já existem ${existentes} categorias. ` +
        'Para recriá-las, apague as categorias antes de rodar de novo.',
    );
    return;
  }

  for (const name of incomeCategories) {
    await prisma.category.create({ data: { name, type: 'INCOME' } });
  }

  for (const name of expenseCategories) {
    await prisma.category.create({ data: { name, type: 'EXPENSE' } });
  }

  console.log(
    `Seed concluído: ${incomeCategories.length} categorias INCOME e ` +
      `${expenseCategories.length} EXPENSE.`,
  );
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
