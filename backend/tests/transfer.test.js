// Sprint 13 — teste crítico #2: transferência move valor entre contas próprias
// e NÃO gera receita nem despesa (RN03), além da RN08 (as duas pernas são uma
// operação única) e da RN11 aplicada à transferência.
//
// Não existe entidade `Transfer`: uma transferência são duas `Transaction`s
// ligadas pelo mesmo `transferId`, uma OUT e uma IN, sem categoria (RN06/RN08).
const { test, describe, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');

const { resetDatabase, seedCategories, prisma } = require('./helpers/db');
const { startServer, stopServer, api } = require('./helpers/server');
const { createUser, tokenFor, createAccount, today } = require('./helpers/factories');
const { assertMoney } = require('./helpers/money');

describe('Transferência entre contas próprias (RN03, RN08, RN11)', () => {
  let categories;
  let token;
  let origin;
  let destination;

  before(startServer);
  after(async () => {
    await stopServer();
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await resetDatabase();
    categories = await seedCategories();

    const user = await createUser();
    token = tokenFor(user);
    origin = await createAccount(user, { initialBalance: '500', bankName: 'Nubank' });
    destination = await createAccount(user, { initialBalance: '100', bankName: 'Itaú' });
  });

  async function balances() {
    const { status, body } = await api('GET', '/accounts', { token });
    assert.equal(status, 200);

    return Object.fromEntries(body.data.map((account) => [account.id, account.currentBalance]));
  }

  async function createTransfer(amount = '100') {
    const { status, body } = await api('POST', '/transfers', {
      token,
      body: {
        fromAccountId: origin.id,
        toAccountId: destination.id,
        amount,
        date: today(),
      },
    });

    assert.equal(status, 201);

    return body.data;
  }

  test('move o valor de uma conta para a outra sem alterar o total', async () => {
    await createTransfer('100');

    const after = await balances();
    assertMoney(after[origin.id], '400.00', 'Saldo da conta de origem');
    assertMoney(after[destination.id], '200.00', 'Saldo da conta de destino');

    // O ponto da RN03: o dinheiro continua sendo do usuário, só mudou de lugar.
    const { body } = await api('GET', '/dashboard/summary', { token });
    assertMoney(body.data.totalBalance, '600.00', 'Saldo total após a transferência');
  });

  test('não entra no resultado do período como receita nem como despesa', async () => {
    // Uma receita e uma despesa de verdade, para o teste comparar contra algo
    // diferente de zero — se tudo fosse zero, um bug que ignorasse todas as
    // movimentações passaria despercebido.
    for (const [categoryId, amount] of [
      [categories.income.id, '200'],
      [categories.expense.id, '50'],
    ]) {
      await api('POST', '/transactions', {
        token,
        body: { accountId: origin.id, categoryId, amount, date: today() },
      });
    }

    const { body: before } = await api('GET', '/dashboard/summary', { token });
    assertMoney(before.data.income, '200.00', 'Receita antes da transferência');
    assertMoney(before.data.expense, '50.00', 'Despesa antes da transferência');
    assertMoney(before.data.result, '150.00', 'Resultado antes da transferência');

    await createTransfer('100');

    const { body: after } = await api('GET', '/dashboard/summary', { token });
    assertMoney(after.data.income, '200.00', 'Receita depois da transferência (RN03)');
    assertMoney(after.data.expense, '50.00', 'Despesa depois da transferência (RN03)');
    assertMoney(after.data.result, '150.00', 'Resultado depois da transferência (RN03)');
  });

  test('grava duas pernas ligadas pelo mesmo transferId, sem categoria', async () => {
    const [outLeg, inLeg] = await createTransfer('100');

    assert.equal(outLeg.direction, 'OUT');
    assert.equal(inLeg.direction, 'IN');
    assert.equal(outLeg.transferId, inLeg.transferId);
    // RN06: categoryId XOR transferId — perna de transferência nunca tem categoria.
    assert.equal(outLeg.category, null);
    assert.equal(inLeg.category, null);
    assert.equal(outLeg.categoryId, null);
    assert.equal(inLeg.categoryId, null);
    assertMoney(outLeg.amount, inLeg.amount, 'As duas pernas têm o mesmo valor');
    assert.equal(outLeg.date, inLeg.date);

    const { body } = await api('GET', '/transactions?type=TRANSFER', { token });
    assert.equal(body.data.length, 2);
  });

  test('excluir a transferência desfaz o impacto nas duas contas (RN11)', async () => {
    const [outLeg] = await createTransfer('100');

    const { status } = await api('DELETE', `/transfers/${outLeg.transferId}`, { token });
    assert.equal(status, 200);

    const after = await balances();
    assertMoney(after[origin.id], '500.00', 'Saldo da origem após excluir a transferência');
    assertMoney(after[destination.id], '100.00', 'Saldo do destino após excluir a transferência');

    // As DUAS pernas saem juntas: uma sobrevivente deixaria um IN sem OUT.
    const remaining = await prisma.transaction.count({
      where: { transferId: outLeg.transferId, deletedAt: null },
    });
    assert.equal(remaining, 0);
  });

  // Teste de regressão da guarda `assertNotTransferLeg` (transaction.service.js).
  // Sem ela, /transactions/:id conseguiria editar ou excluir UMA das pernas: o
  // par ficaria com um IN sem OUT correspondente — exatamente o que a RN08
  // proíbe — e o saldo das duas contas passaria a discordar da realidade sem
  // nenhum sinal na tela.
  test('uma perna não pode ser editada nem excluída por /transactions/:id (RN08)', async () => {
    const [outLeg] = await createTransfer('100');

    const { status: deleteStatus } = await api('DELETE', `/transactions/${outLeg.id}`, { token });
    assert.equal(deleteStatus, 400);

    const { status: patchStatus } = await api('PATCH', `/transactions/${outLeg.id}`, {
      token,
      body: { amount: '999' },
    });
    assert.equal(patchStatus, 400);

    // E nada mudou: as duas pernas continuam ativas e com o valor original.
    const legs = await prisma.transaction.findMany({
      where: { transferId: outLeg.transferId, deletedAt: null },
    });
    assert.equal(legs.length, 2);
    for (const leg of legs) {
      assertMoney(leg.amount, '100.00', 'Valor da perna após a tentativa recusada');
    }
  });
});
