const crypto = require('crypto');
const prisma = require('../lib/prisma');
const ApiError = require('../utils/ApiError');
const { getAccountOwned } = require('./account.service');
const { sanitizeTransaction, transactionSelect } = require('./transaction.service');

// RN12: cada perna pertence a uma Account, que pertence a um User.
// Exige exatamente as duas pernas (OUT e IN) — não só >= 1 — para não
// mascarar uma eventual inconsistência de dados como "não encontrada".
async function getTransferLegsOwned(transferId, userId) {
  const legs = await prisma.transaction.findMany({
    where: { transferId, deletedAt: null, account: { userId, deletedAt: null } },
    select: transactionSelect,
  });

  const outLeg = legs.find((leg) => leg.direction === 'OUT');
  const inLeg = legs.find((leg) => leg.direction === 'IN');

  if (!outLeg || !inLeg) {
    throw new ApiError(404, 'Transferência não encontrada');
  }

  return { outLeg, inLeg };
}

// RN08: as duas pernas são salvas dentro de uma única transação de banco de
// dados — se uma falhar, a outra sofre rollback (mesmo padrão já usado em
// auth.service.js para verifyEmail/resetPassword).
async function createTransfer(userId, data) {
  const [fromAccount, toAccount] = await Promise.all([
    getAccountOwned(data.fromAccountId, userId),
    getAccountOwned(data.toAccountId, userId),
  ]);

  const transferId = crypto.randomUUID();

  const [outLeg, inLeg] = await prisma.$transaction([
    prisma.transaction.create({
      data: {
        accountId: fromAccount.id,
        transferId,
        categoryId: null,
        amount: data.amount,
        direction: 'OUT',
        description: data.description ?? null,
        date: data.date,
      },
      select: transactionSelect,
    }),
    prisma.transaction.create({
      data: {
        accountId: toAccount.id,
        transferId,
        categoryId: null,
        amount: data.amount,
        direction: 'IN',
        description: data.description ?? null,
        date: data.date,
      },
      select: transactionSelect,
    }),
  ]);

  return [sanitizeTransaction(outLeg), sanitizeTransaction(inLeg)];
}

async function getTransfer(transferId, userId) {
  const { outLeg, inLeg } = await getTransferLegsOwned(transferId, userId);
  return [sanitizeTransaction(outLeg), sanitizeTransaction(inLeg)];
}

// RN04/RN10: a transferência é tratada como operação única — mesmo trocando
// só uma das contas, as duas pernas são recalculadas e reescritas juntas.
async function updateTransfer(transferId, userId, data) {
  const { outLeg, inLeg } = await getTransferLegsOwned(transferId, userId);

  const fromAccountId = data.fromAccountId ?? outLeg.accountId;
  const toAccountId = data.toAccountId ?? inLeg.accountId;

  if (fromAccountId === toAccountId) {
    throw new ApiError(400, 'Conta de origem e destino devem ser diferentes');
  }

  // RN12: as contas novas informadas precisam ser do usuário autenticado. As
  // duas verificações são independentes entre si — em sequência, uma esperava
  // a outra à toa. `filter(Boolean)` deixa o array vazio quando o payload não
  // troca conta nenhuma, e aí o Promise.all resolve sem tocar no banco.
  await Promise.all(
    [data.fromAccountId, data.toAccountId]
      .filter(Boolean)
      .map((accountId) => getAccountOwned(accountId, userId)),
  );

  const shared = { amount: data.amount, description: data.description, date: data.date };

  const [updatedOutLeg, updatedInLeg] = await prisma.$transaction([
    prisma.transaction.update({
      where: { id: outLeg.id },
      data: { ...shared, accountId: fromAccountId },
      select: transactionSelect,
    }),
    prisma.transaction.update({
      where: { id: inLeg.id },
      data: { ...shared, accountId: toAccountId },
      select: transactionSelect,
    }),
  ]);

  return [sanitizeTransaction(updatedOutLeg), sanitizeTransaction(updatedInLeg)];
}

// RN11: soft delete das duas pernas dentro de uma única transação.
async function deleteTransfer(transferId, userId) {
  const { outLeg, inLeg } = await getTransferLegsOwned(transferId, userId);

  await prisma.$transaction([
    prisma.transaction.update({ where: { id: outLeg.id }, data: { deletedAt: new Date() } }),
    prisma.transaction.update({ where: { id: inLeg.id }, data: { deletedAt: new Date() } }),
  ]);
}

module.exports = { createTransfer, getTransfer, updateTransfer, deleteTransfer };
