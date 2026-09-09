// Sprint 13 — teste crítico #7: o usuário A não acessa dados do usuário B (RN12).
//
// A regra vale independentemente de o id ser adivinhável ou não: como todo id é
// UUID v7, um atacante dificilmente adivinharia um — mas ids vazam por print,
// URL, log e histórico do navegador. Por isso a validação de posse é do
// backend, sempre (docs/06-seguranca.md).
//
// Todas as respostas esperadas aqui são 404, não 403: responder "existe, mas
// não é seu" já entregaria a informação de que aquele recurso existe.
const { test, describe, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');

const { resetDatabase, seedCategories, prisma } = require('./helpers/db');
const { startServer, stopServer, api } = require('./helpers/server');
const { createUser, tokenFor, createAccount, today } = require('./helpers/factories');

describe('Isolamento entre usuários (RN12)', () => {
  let categories;
  // "alice" é a dona dos dados; "mallory" é a usuária autenticada que tenta
  // alcançá-los.
  let alice;
  let aliceToken;
  let aliceAccount;
  let aliceSecondAccount;
  let aliceTransaction;
  let aliceTransferId;
  let mallory;
  let malloryToken;

  before(startServer);
  after(async () => {
    await stopServer();
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await resetDatabase();
    categories = await seedCategories();

    alice = await createUser({ name: 'Alice' });
    aliceToken = tokenFor(alice);
    aliceAccount = await createAccount(alice, { initialBalance: '1000', bankName: 'Nubank' });
    aliceSecondAccount = await createAccount(alice, { initialBalance: '500', bankName: 'Itaú' });

    const { body: transaction } = await api('POST', '/transactions', {
      token: aliceToken,
      body: {
        accountId: aliceAccount.id,
        categoryId: categories.expense.id,
        amount: '80',
        date: today(),
      },
    });
    aliceTransaction = transaction.data;

    const { body: transfer } = await api('POST', '/transfers', {
      token: aliceToken,
      body: {
        fromAccountId: aliceAccount.id,
        toAccountId: aliceSecondAccount.id,
        amount: '100',
        date: today(),
      },
    });
    aliceTransferId = transfer.data[0].transferId;

    mallory = await createUser({ name: 'Mallory' });
    malloryToken = tokenFor(mallory);
  });

  test('não lê, edita nem exclui a conta de outro usuário', async () => {
    const requests = [
      ['GET', `/accounts/${aliceAccount.id}`, undefined],
      ['PATCH', `/accounts/${aliceAccount.id}`, { bankName: 'Bradesco' }],
      ['DELETE', `/accounts/${aliceAccount.id}`, undefined],
    ];

    for (const [method, path, body] of requests) {
      const { status } = await api(method, path, { token: malloryToken, body });
      assert.equal(status, 404, `${method} ${path} deveria responder 404`);
    }

    // E a conta continua intacta, sem soft delete acidental.
    const stored = await prisma.account.findUnique({ where: { id: aliceAccount.id } });
    assert.equal(stored.deletedAt, null);
    assert.equal(stored.bankName, 'Nubank');
  });

  test('não lê, edita nem exclui a transação de outro usuário', async () => {
    const requests = [
      ['GET', `/transactions/${aliceTransaction.id}`, undefined],
      ['PATCH', `/transactions/${aliceTransaction.id}`, { amount: '1' }],
      ['DELETE', `/transactions/${aliceTransaction.id}`, undefined],
    ];

    for (const [method, path, body] of requests) {
      const { status } = await api(method, path, { token: malloryToken, body });
      assert.equal(status, 404, `${method} ${path} deveria responder 404`);
    }

    const stored = await prisma.transaction.findUnique({ where: { id: aliceTransaction.id } });
    assert.equal(stored.deletedAt, null);
    assert.equal(stored.amount.toFixed(2), '80.00');
  });

  test('não alcança a transferência de outro usuário', async () => {
    const requests = [
      ['GET', `/transfers/${aliceTransferId}`, undefined],
      ['PATCH', `/transfers/${aliceTransferId}`, { amount: '1' }],
      ['DELETE', `/transfers/${aliceTransferId}`, undefined],
    ];

    for (const [method, path, body] of requests) {
      const { status } = await api(method, path, { token: malloryToken, body });
      assert.equal(status, 404, `${method} ${path} deveria responder 404`);
    }

    const legs = await prisma.transaction.count({
      where: { transferId: aliceTransferId, deletedAt: null },
    });
    assert.equal(legs, 2);
  });

  test('as listagens só devolvem os próprios dados', async () => {
    const { body: accounts } = await api('GET', '/accounts', { token: malloryToken });
    assert.deepEqual(accounts.data, []);

    const { body: transactions } = await api('GET', '/transactions', { token: malloryToken });
    assert.deepEqual(transactions.data, []);
    assert.equal(transactions.meta.total, 0);

    // O dashboard também: sem contas próprias, o total é zero — não o de Alice.
    const { body: summary } = await api('GET', '/dashboard/summary', { token: malloryToken });
    assert.equal(Number(summary.data.totalBalance), 0);

    // Contraprova: com o token de Alice, os mesmos endpoints devolvem os dados.
    // Sem isto, uma quebra que zerasse TODAS as listagens passaria como sucesso.
    const { body: aliceAccounts } = await api('GET', '/accounts', { token: aliceToken });
    assert.equal(aliceAccounts.data.length, 2);
  });

  // Filtrar por um id alheio não é um caminho alternativo para o dado: o `where`
  // já é escopado pelo usuário, então o filtro devolve lista vazia.
  test('filtrar por um accountId alheio não devolve dado do outro usuário', async () => {
    const { status, body } = await api('GET', `/transactions?accountId=${aliceAccount.id}`, {
      token: malloryToken,
    });

    assert.equal(status, 200);
    assert.deepEqual(body.data, []);
  });

  test('sem token, os endpoints protegidos respondem 401', async () => {
    for (const path of ['/accounts', '/transactions', '/dashboard/summary']) {
      const { status } = await api('GET', path);
      assert.equal(status, 401, `GET ${path} sem token deveria responder 401`);
    }
  });
});
