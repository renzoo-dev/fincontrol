const prisma = require('../lib/prisma');
const { Prisma } = require('../generated/prisma/client.ts');
const ApiError = require('../utils/ApiError');
const { getToday } = require('../utils/date');
const { getBankIcon } = require('../constants/banks');

function sanitizeAccount(account, currentBalance) {
  return {
    id: account.id,
    bankName: account.bankName,
    bankImg: account.bankImg,
    initialBalance: account.initialBalance,
    currentBalance,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  };
}

// RN02 + RN09: soma receitas/despesas/transferências já realizadas (date <= hoje,
// deletedAt nulo) por conta, numa única query independente da quantidade de contas.
// O corte vem de utils/date.js — a mesma função que deriva o `status` exposto em
// transaction.service.js, para que saldo e status nunca discordem.
async function getBalancesByAccountId(accountIds) {
  const groups = await prisma.transaction.groupBy({
    by: ['accountId', 'direction'],
    where: {
      accountId: { in: accountIds },
      deletedAt: null,
      date: { lte: getToday() },
    },
    _sum: { amount: true },
  });

  const deltas = new Map(accountIds.map((id) => [id, new Prisma.Decimal(0)]));

  for (const group of groups) {
    const sum = group._sum.amount ?? new Prisma.Decimal(0);
    const signed = group.direction === 'IN' ? sum : sum.negated();
    deltas.set(group.accountId, deltas.get(group.accountId).plus(signed));
  }

  return deltas;
}

async function getAccountOwned(id, userId) {
  const account = await prisma.account.findFirst({ where: { id, userId, deletedAt: null } });

  if (!account) {
    throw new ApiError(404, 'Conta não encontrada');
  }

  return account;
}

async function listAccounts(userId) {
  const accounts = await prisma.account.findMany({
    where: { userId, deletedAt: null },
    orderBy: { createdAt: 'asc' },
  });

  const deltas = await getBalancesByAccountId(accounts.map((account) => account.id));

  return accounts.map((account) => sanitizeAccount(account, account.initialBalance.plus(deltas.get(account.id))));
}

async function getAccount(id, userId) {
  const account = await getAccountOwned(id, userId);
  const deltas = await getBalancesByAccountId([account.id]);

  return sanitizeAccount(account, account.initialBalance.plus(deltas.get(account.id)));
}

async function createAccount(userId, { bankName, initialBalance }) {
  const account = await prisma.account.create({
    data: { userId, bankName, bankImg: getBankIcon(bankName), initialBalance },
  });

  return sanitizeAccount(account, account.initialBalance);
}

async function updateAccount(id, userId, data) {
  await getAccountOwned(id, userId);

  const updateData = { ...data };
  if (updateData.bankName) {
    updateData.bankImg = getBankIcon(updateData.bankName);
  }

  const account = await prisma.account.update({ where: { id }, data: updateData });
  const deltas = await getBalancesByAccountId([account.id]);

  return sanitizeAccount(account, account.initialBalance.plus(deltas.get(account.id)));
}

async function deactivateAccount(id, userId) {
  await getAccountOwned(id, userId);
  await prisma.account.update({ where: { id }, data: { deletedAt: new Date() } });
}

module.exports = {
  listAccounts,
  getAccount,
  createAccount,
  updateAccount,
  deactivateAccount,
  getAccountOwned,
};
