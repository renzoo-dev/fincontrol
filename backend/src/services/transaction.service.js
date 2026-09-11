const prisma = require('../lib/prisma');
const ApiError = require('../utils/ApiError');
const { getToday, toDateString } = require('../utils/date');
const { getAccountOwned } = require('./account.service');

// Relações que toda query que alimenta sanitizeTransaction precisa carregar.
// Exportado (e usado também por transfer.service.js) para que exista um lugar
// só a mudar quando a resposta ganhar ou perder um relacionamento — esquecer o
// select num ponto de chamada faria a tela renderizar colunas vazias.
//
// `select` aninhado, e não `include: { account: true }` (Sprint 15): o include
// traz a linha INTEIRA de Account e Category, e sanitizeTransaction usa três
// campos de cada. Pedir o que não se usa custa duas coisas — bytes trafegados
// do Postgres e, em Account, os campos `userId`/`deletedAt`, que a disciplina
// de sanitize* deste projeto existe justamente para nunca deixar escapar numa
// resposta. Com `select`, esses campos não chegam nem a ser lidos.
//
// O que o `select` NÃO muda: o Prisma resolve relação em consulta SEPARADA
// (verificado com PRISMA_LOG_QUERIES=1 — um SELECT em Account e outro em
// Category, com `id IN (...)`, e não um JOIN). A contagem de consultas
// continua a mesma; o que muda é o tamanho de cada uma.
const transactionSelect = {
  id: true,
  accountId: true,
  categoryId: true,
  transferId: true,
  amount: true,
  direction: true,
  description: true,
  date: true,
  createdAt: true,
  updatedAt: true,
  account: { select: { id: true, bankName: true, bankImg: true } },
  category: { select: { id: true, name: true, type: true } },
};

// RN09: `status` é derivado na leitura, nunca gravado. `today` é parâmetro (com
// padrão) para que uma listagem inteira seja avaliada contra a mesma referência
// — e para que os pontos de chamada de transfer.service.js não precisem mudar.
function sanitizeTransaction(transaction, today = getToday()) {
  // `account` é relação obrigatória: se veio undefined, a query esqueceu o
  // select. Falhar aqui é melhor do que devolver a movimentação sem a conta e
  // descobrir isso só como uma coluna em branco na tela.
  if (!transaction.account) {
    throw new Error('sanitizeTransaction: query sem `select: transactionSelect`');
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
    select: transactionSelect,
  });

  if (!transaction) {
    throw new ApiError(404, 'Transação não encontrada');
  }

  return transaction;
}

// RN08: uma perna de transferência não pode ser editada nem excluída por esta
// rota. As duas pernas só fazem sentido como par — mexer numa só deixa um IN
// sem OUT correspondente, exatamente o que o critério da Sprint 07 proíbe, e o
// saldo das duas contas passa a discordar da realidade sem nenhum sinal na tela.
//
// A leitura (GET /transactions/:id) continua liberada: ler uma perna não quebra
// invariante nenhum, e o histórico já as lista normalmente.
function assertNotTransferLeg(transaction) {
  if (transaction.transferId) {
    throw new ApiError(
      400,
      'Esta movimentação faz parte de uma transferência. Use /transfers/:transferId para editá-la ou excluí-la.',
    );
  }
}

// RN03/RN06: "tipo" é derivado, não uma coluna. `direction` sozinho não separa
// uma receita de uma transferência recebida (as duas são 'IN') — quem separa é
// o XOR categoryId/transferId, e é por isso que TRANSFER olha o transferId.
const TYPE_FILTERS = {
  INCOME: { transferId: null, direction: 'IN' },
  EXPENSE: { transferId: null, direction: 'OUT' },
  TRANSFER: { transferId: { not: null } },
};

// `status` (RN09) e `from`/`to` restringem a MESMA coluna. Montar um único
// objeto `{ date: {...} }` faria um sobrescrever o outro em silêncio; empilhar
// as condições num `AND` resolve sem precisar calcular mínimos/máximos à mão.
//
// `accountId`/`categoryId` não precisam de checagem de posse: o where já é
// escopado por `account: { userId }` (RN12), então um id de outro usuário
// devolve lista vazia — nunca dado alheio.
function buildListWhere(userId, { status, type, accountId, categoryId, from, to }, today) {
  const dateConditions = [];

  if (from) dateConditions.push({ date: { gte: from } });
  if (to) dateConditions.push({ date: { lte: to } });
  if (status === 'SCHEDULED') dateConditions.push({ date: { gt: today } });
  if (status === 'COMPLETED') dateConditions.push({ date: { lte: today } });

  return {
    deletedAt: null, // RN11
    account: { userId, deletedAt: null }, // RN12
    ...(type && TYPE_FILTERS[type]),
    ...(accountId && { accountId }),
    ...(categoryId && { categoryId }),
    ...(dateConditions.length > 0 && { AND: dateConditions }),
  };
}

async function listTransactions(userId, filters = {}) {
  const today = getToday();
  const { status, sort = 'date', order, page = 1, limit = 20 } = filters;
  const where = buildListWhere(userId, filters, today);

  // `order` não tem default no schema justamente para este ponto: sem escolha
  // explícita do cliente, programadas saem em ordem ascendente (a mais próxima
  // primeiro, que é o que "próximas movimentações" significa — Sprint 08) e o
  // resto em descendente.
  const effectiveOrder = order ?? (status === 'SCHEDULED' ? 'asc' : 'desc');

  const [transactions, total] = await Promise.all([
    prisma.transaction.findMany({
      where,
      select: transactionSelect,
      // O desempate não é enfeite: `date` é coluna DATE pura (Sprint 08), então
      // tudo do mesmo dia empata. Sem um critério final determinístico, a mesma
      // linha pode aparecer em duas páginas — ou em nenhuma.
      orderBy: [{ [sort]: effectiveOrder }, { createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.transaction.count({ where }),
  ]);

  return {
    transactions: transactions.map((transaction) => sanitizeTransaction(transaction, today)),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

async function getTransaction(id, userId) {
  const transaction = await getTransactionOwned(id, userId);
  return sanitizeTransaction(transaction);
}

async function createTransaction(userId, data) {
  // As duas buscas são independentes (posse da conta e existência da
  // categoria), então vão juntas — sequenciais, era uma ida ao banco esperando
  // a outra sem precisar. A ordem das mensagens de erro não muda de forma
  // observável: com as duas inválidas, o Promise.all rejeita com a primeira a
  // falhar, e cada uma continua devolvendo o próprio 400/404.
  const [account, category] = await Promise.all([
    getAccountOwned(data.accountId, userId),
    getActiveCategory(data.categoryId),
  ]);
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
    select: transactionSelect,
  });

  return sanitizeTransaction(transaction);
}

async function updateTransaction(id, userId, data) {
  const existing = await getTransactionOwned(id, userId);
  assertNotTransferLeg(existing);

  const updateData = { ...data };

  // RN12: a conta de destino da edição também precisa ser do usuário autenticado.
  if (updateData.accountId) {
    await getAccountOwned(updateData.accountId, userId);
  }

  // RN05/RN07: `direction` é sempre recalculado a partir do Category.type da
  // categoria NOVA — nunca preservado do valor antigo. Trocar uma despesa para
  // uma categoria INCOME tem que virar direction 'IN' e inverter o efeito no
  // saldo; manter o direction antigo criaria duas fontes de verdade divergentes
  // e o saldo ficaria errado sem nenhum sinal na tela.
  if (updateData.categoryId) {
    const category = await getActiveCategory(updateData.categoryId);
    updateData.direction = category.type === 'INCOME' ? 'IN' : 'OUT';
  }

  const transaction = await prisma.transaction.update({
    where: { id },
    data: updateData,
    select: transactionSelect,
  });

  return sanitizeTransaction(transaction);
}

// RN11: soft delete. Nenhum recálculo manual necessário — o saldo é sempre
// computado on-the-fly em account.service.js#getBalancesByAccountId, que já
// filtra deletedAt: null.
async function deleteTransaction(id, userId) {
  const existing = await getTransactionOwned(id, userId);
  assertNotTransferLeg(existing);

  await prisma.transaction.update({ where: { id }, data: { deletedAt: new Date() } });
}

module.exports = {
  listTransactions,
  getTransaction,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  sanitizeTransaction,
  transactionSelect,
};
