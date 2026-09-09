// Sprint 13 — testes críticos #4 e #5 (RN09):
//   - uma transação futura não altera o saldo antes da data;
//   - quando a data chega, ela passa a afetar o saldo.
//
// `status` não é coluna: "programada" ou "realizada" é derivado comparando
// `date` com o hoje de utils/date.js, na leitura. Não existe job de virada — o
// que muda é o resultado da consulta. Estes testes exercitam a fronteira pelos
// dois lados: `date <= hoje` conta, `date > hoje` não.
const { test, describe, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');

const { resetDatabase, seedCategories, prisma } = require('./helpers/db');
const { startServer, stopServer, api } = require('./helpers/server');
const { createUserWithAccount, today, tomorrow } = require('./helpers/factories');
const { assertMoney } = require('./helpers/money');

describe('Transações programadas (RN09)', () => {
  let categories;
  let token;
  let account;

  before(startServer);
  after(async () => {
    await stopServer();
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await resetDatabase();
    categories = await seedCategories();

    const scenario = await createUserWithAccount({ initialBalance: '100' });
    token = scenario.token;
    account = scenario.account;
  });

  async function createIncome(date, amount = '50') {
    const { status, body } = await api('POST', '/transactions', {
      token,
      body: { accountId: account.id, categoryId: categories.income.id, amount, date },
    });

    assert.equal(status, 201);

    return body.data;
  }

  async function currentBalance() {
    const { body } = await api('GET', `/accounts/${account.id}`, { token });
    return body.data.currentBalance;
  }

  test('transação com data futura não altera o saldo', async () => {
    const scheduled = await createIncome(tomorrow());

    assert.equal(scheduled.status, 'SCHEDULED');
    assertMoney(await currentBalance(), '100.00', 'Saldo com uma receita futura pendente');

    // Também não entra no resultado do período — o corte superior do dashboard
    // é hoje, não o fim do mês, para que o resultado reconcilie com o saldo.
    const { body } = await api('GET', '/dashboard/summary', { token });
    assertMoney(body.data.income, '0', 'Receita do período com a futura pendente');
  });

  test('transação com data de hoje já entra no saldo', async () => {
    const completed = await createIncome(today());

    assert.equal(completed.status, 'COMPLETED');
    assertMoney(await currentBalance(), '150.00', 'Saldo com a receita de hoje');
  });

  // A "virada" da RN09 sem job: nada é gravado quando a data chega, o cálculo
  // simplesmente passa a considerar a movimentação. Aqui a fronteira é
  // atravessada movendo a data para hoje, que é o equivalente observável — o
  // saldo é recalculado a cada leitura, então é a mesma consulta que roda
  // amanhã sobre a transação de hoje.
  test('a transação passa a afetar o saldo quando a data chega', async () => {
    const scheduled = await createIncome(tomorrow());
    assertMoney(await currentBalance(), '100.00', 'Saldo antes da data chegar');

    const { status, body } = await api('PATCH', `/transactions/${scheduled.id}`, {
      token,
      body: { date: today() },
    });

    assert.equal(status, 200);
    assert.equal(body.data.status, 'COMPLETED');
    assertMoney(await currentBalance(), '150.00', 'Saldo depois da data chegar');
  });

  test('o filtro por status separa programadas de realizadas', async () => {
    const scheduled = await createIncome(tomorrow(), '50');
    const completed = await createIncome(today(), '20');

    const { body: scheduledList } = await api('GET', '/transactions?status=SCHEDULED', { token });
    assert.deepEqual(
      scheduledList.data.map((transaction) => transaction.id),
      [scheduled.id],
    );

    const { body: completedList } = await api('GET', '/transactions?status=COMPLETED', { token });
    assert.deepEqual(
      completedList.data.map((transaction) => transaction.id),
      [completed.id],
    );

    // Só a realizada entrou no saldo: 100 + 20.
    assertMoney(await currentBalance(), '120.00', 'Saldo com uma realizada e uma programada');
  });
});
