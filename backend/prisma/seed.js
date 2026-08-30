const { PrismaClient } = require("../src/generated/prisma/client.ts");

const prisma = new PrismaClient();

const incomeCategories = [
  "Salário",
  "Freelance",
  "Venda",
  "Investimentos",
  "Benefícios",
  "Outros",
];

const expenseCategories = [
  "Alimentação",
  "Transporte",
  "Moradia",
  "Educação",
  "Saúde",
  "Lazer",
  "Compras",
  "Assinaturas",
  "Serviços",
  "Outros",
];

async function main() {
  for (const name of incomeCategories) {
    await prisma.category.create({ data: { name, type: "INCOME" } });
  }

  for (const name of expenseCategories) {
    await prisma.category.create({ data: { name, type: "EXPENSE" } });
  }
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
