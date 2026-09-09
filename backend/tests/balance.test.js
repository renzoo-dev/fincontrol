// Sprint 13 — testes críticos #1, #3 e #6:
//   - receita aumenta o saldo, despesa reduz (RN02 + RN07);
//   - exclusão desfaz o impacto no saldo (RN11);
//   - saldo negativo é permitido e calculado corretamente.
//
// O saldo NUNCA é uma coluna: `account.service.js#getBalancesByAccountId` o
// recalcula a cada leitura somando as movimentações. Por isso todo teste aqui
// termina em `GET /accounts/:id` — é lá que a regra é executada de verdade.
const { test, describe, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');

const { resetDatabase, seedCategories, prisma } = require('./helpers/db');
const { startServer, stopServer, api } = require('./helpers/server');
const { createUserWithAccount, today } = require('./helpers/factories');
const { assertMoney } = require('./helpers/money');

describe('Saldo da conta (RN02, RN07, RN11)', () => {
  let categories;

  before(startServer);
  after(async () => {
    await stopServer();
    await prisma.$disconnect();
  });

  // Cada teste começa com o banco limpo e monta o próprio cenário: a ordem dos
  // testes não importa, e uma falha não contamina as seguintes.
  beforeEach(async () => {
    await resetDatabase();
    categories = await seedCategories();
  });

  async function currentBalance(accountId, token) {
    const { status, body } = await api('GET', `/accounts/${accountId}`, { token });
    assert.equal(status, 200);

    return body.data.currentBalance;
  }

  test('receita aumenta o saldo', async () => {
    const { token, account } = await createUserWithAccount({ initialBalance: '100' });

    const { status } = await api('POST', '/transactions', {
      token,
      body: {
        accountId: account.id,
        categoryId: categories.income.id,
        amount: '50',
        date: today(),
      },
    });

    assert.equal(status, 201);
    assertMoney(await currentBalance(account.id, token), '150.00', 'Saldo após receita de 50');
  });

  test('despesa reduz o saldo', async () => {
    const { token, account } = await createUserWithAccount({ initialBalance: '100' });

    const { status } = await api('POST', '/transactions', {
      token,
      body: {
        accountId: account.id,
        categoryId: categories.expense.id,
        amount: '30',
        date: today(),
      },
    });

    assert.equal(status, 201);
    assertMoney(await currentBalance(account.id, token), '70.00', 'Saldo após despesa de 30');
  });

  // RN05/RN07: quem decide o sinal é a categoria, não o cliente. O `amount`
  // enviado é sempre positivo — uma despesa nunca é "amount: -30".
  test('a direção vem da categoria, e o amount enviado é sempre positivo', async () => {
    const { token, account } = await createUserWithAccount({ initialBalance: '0' });

    const { body } = await api('POST', '/transactions', {
      token,
      body: {
        accountId: account.id,
        categoryId: categories.expense.id,
        amount: '30',
        date: today(),
      },
    });

    assert.equal(body.data.direction, 'OUT');
    assertMoney(body.data.amount, '30.00', 'amount gravado');
  });

  test('exclusão desfaz o impacto no saldo (RN11)', async () => {
    const { token, account } = await createUserWithAccount({ initialBalance: '100' });

    const { status: createStatus, body: created } = await api('POST', '/transactions', {
      token,
      body: {
        accountId: account.id,
        categoryId: categories.expense.id,
        amount: '40',
        date: today(),
      },
    });

    assert.equal(createStatus, 201);
    assertMoney(await currentBalance(account.id, token), '60.00', 'Saldo com a despesa ativa');

    const { status: deleteStatus } = await api('DELETE', `/transactions/${created.data.id}`, {
      token,
    });

    assert.equal(deleteStatus, 200);
    assertMoney(await currentBalance(account.id, token), '100.00', 'Saldo após excluir a despesa');

    // Soft delete: a linha continua no banco, só deixa de contar (RN11).
    const stored = await prisma.transaction.findUnique({ where: { id: created.data.id } });
    assert.notEqual(stored, null, 'A transação excluída deve continuar armazenada');
    assert.notEqual(stored.deletedAt, null, 'A exclusão deve preencher deletedAt');

    // E some das consultas normais.
    const { body: listed } = await api('GET', '/transactions', { token });
    assert.equal(listed.data.length, 0);
  });

  test('saldo negativo é permitido e calculado corretamente', async () => {
    const { token, account } = await createUserWithAccount({ initialBalance: '100' });

    const { status } = await api('POST', '/transactions', {
      token,
      body: {
        accountId: account.id,
        categoryId: categories.expense.id,
        amount: '500',
        date: today(),
      },
    });

    // 201, não 400: gastar mais do que se tem é um estado válido do mundo real
    // (RN02). O que a API recusa é `initialBalance` negativo, não saldo negativo.
    assert.equal(status, 201);
    assertMoney(await currentBalance(account.id, token), '-400.00', 'Saldo negativo');
  });

  // NUMERIC(14,2) existe justamente para isto: em ponto flutuante,
  // 0.10 + 0.20 daria 0.30000000000000004.
  test('a soma do saldo é exata em decimal, sem erro de ponto flutuante', async () => {
    const { token, account } = await createUserWithAccount({ initialBalance: '0' });

    for (const amount of ['0.10', '0.20']) {
      const { status } = await api('POST', '/transactions', {
        token,
        body: {
          accountId: account.id,
          categoryId: categories.income.id,
          amount,
          date: today(),
        },
      });

      assert.equal(status, 201);
    }

    assertMoney(await currentBalance(account.id, token), '0.30', 'Saldo de 0.10 + 0.20');
  });
});
