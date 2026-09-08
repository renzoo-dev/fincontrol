const prisma = require('../lib/prisma');
const ApiError = require('../utils/ApiError');
const { getToday, toDateString } = require('../utils/date');
const { getAccountOwned } = require('./account.service');

// Relações que toda query que alimenta sanitizeTransaction precisa carregar.
// Exportado (e usado também por transfer.service.js) para que exista um lugar
// só a mudar quando a resposta ganhar ou perder um relacionamento — esquecer o
// include num ponto de chamada faria a tela renderizar colunas vazias.
const transactionInclude = { account: true, category: true };

// RN09: `status` é derivado na leitura, nunca gravado. `today` é parâmetro (com
// padrão) para que uma listagem inteira seja avaliada contra a mesma referência
// — e para que os pontos de chamada de transfer.service.js não precisem mudar.
function sanitizeTransaction(transaction, today = getToday()) {
  // `account` é relação obrigatória: se veio undefined, a query esqueceu o
  // include. Falhar aqui é melhor do que devolver a movimentação sem a conta e
  // descobrir isso só como uma coluna em branco na tela.
  if (!transaction.account) {
    throw new Error('sanitizeTransaction: query sem `include: transactionInclude`');
  }

  return {
    id: transaction.id,
    // Os ids continuam planos: é o que os formulários de edição enviam de volta.
    accountId: transaction.accountId,
    categoryId: transaction.categoryId,
    transferId: transaction.transferId,
    account: {
      id: transaction.account.id,
      bankName: transaction.account.bankName,
      bankImg: transaction.account.bankImg,
    },
    // RN06: categoria e transferência são mutuamente exclusivas — uma perna de
    // transferência não tem categoria, e aqui isso aparece como `null`.
    category: transaction.category
      ? {
          id: transaction.category.id,
          name: transaction.category.name,
          type: transaction.category.type,
        }
      : null,
    amount: transaction.amount,
    direction: transaction.direction,
    description: transaction.description,
    date: toDateString(transaction.date),
    status: transaction.date > today ? 'SCHEDULED' : 'COMPLETED',
    createdAt: transaction.createdAt,
    updatedAt: transaction.updatedAt,
  };
}

// RN05/RN07: a categoria determina o direction (INCOME->IN, EXPENSE->OUT).
// Categoria não tem userId (taxonomia compartilhada), só valida existência/não-deletada.
async function getActiveCategory(categoryId) {
  const category = await prisma.category.findFirst({ where: { id: categoryId, deletedAt: null } });

  if (!category) {
    throw new ApiError(400, 'Categoria não encontrada');
  }

  return category;
}

// RN12: Transaction não tem userId direto — pertence a uma Account, que pertence a um User.
async function getTransactionOwned(id, userId) {
  const transaction = await prisma.transaction.findFirst({
    where: { id, deletedAt: null, account: { userId, deletedAt: null } },
    include: transactionInclude,
  });

  if (!transaction) {
    throw new ApiError(404, 'Transação não encontrada');
  }

  return transaction;
}

// RN09: o filtro `status` vira uma condição sobre `date` — não existe coluna
// `status` para consultar. Programadas saem em ordem ascendente (a mais próxima
// primeiro), que é o que "próximas movimentações" significa.
async function listTransactions(userId, { status } = {}) {
  const today = getToday();

  const dateFilter = {
    SCHEDULED: { gt: today },
    COMPLETED: { lte: today },
  }[status];

  const transactions = await prisma.transaction.findMany({
    where: {
      deletedAt: null,
      account: { userId, deletedAt: null },
      ...(dateFilter && { date: dateFilter }),
    },
    include: transactionInclude,
    orderBy: { date: status === 'SCHEDULED' ? 'asc' : 'desc' },
  });

  return transactions.map((transaction) => sanitizeTransaction(transaction, today));
}

async function getTransaction(id, userId) {
  const transaction = await getTransactionOwned(id, userId);
  return sanitizeTransaction(transaction);
}

async function createTransaction(userId, data) {
  const account = await getAccountOwned(data.accountId, userId);
  const category = await getActiveCategory(data.categoryId);
  const direction = category.type === 'INCOME' ? 'IN' : 'OUT';

  const transaction = await prisma.transaction.create({
    data: {
      accountId: account.id,
      categoryId: category.id,
      amount: data.amount,
      direction,
      description: data.description ?? null,
      date: data.date,
    },
    include: transactionInclude,
  });

  return sanitizeTransaction(transaction);
}

async function updateTransaction(id, userId, data) {
  await getTransactionOwned(id, userId);

  const updateData = { ...data };

  if (updateData.categoryId) {
    const category = await getActiveCategory(updateData.categoryId);
    updateData.direction = category.type === 'INCOME' ? 'IN' : 'OUT';
  }

  const transaction = await prisma.transaction.update({
    where: { id },
    data: updateData,
    include: transactionInclude,
  });

  return sanitizeTransaction(transaction);
}

// RN11: soft delete. Nenhum recálculo manual necessário — o saldo é sempre
// computado on-the-fly em account.service.js#getBalancesByAccountId, que já
// filtra deletedAt: null.
async function deleteTransaction(id, userId) {
  await getTransactionOwned(id, userId);
  await prisma.transaction.update({ where: { id }, data: { deletedAt: new Date() } });
}

module.exports = {
  listTransactions,
  getTransaction,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  sanitizeTransaction,
  transactionInclude,
};
