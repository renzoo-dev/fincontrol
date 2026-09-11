const prisma = require('../lib/prisma');
const { Prisma } = require('../generated/prisma/client.ts');
const { getToday, getStartOfMonth, toDateString } = require('../utils/date');
const { listAccounts } = require('./account.service');

const ZERO = () => new Prisma.Decimal(0);

// RN03: transferência não é receita nem despesa — as duas pernas ficam de fora
// da agregação do período. `transferId: null` diz isso literalmente; o CHECK XOR
// do banco (RN06) garante que isso é o mesmo conjunto de "tem categoria".
//
// O corte superior é `hoje`, não o fim do mês (RN09): só movimentações já
// realizadas entram, exatamente como no cálculo de saldo. É o que faz
// "Resultado do período" reconciliar com "Saldo total" na mesma tela.
async function getPeriodTotals(userId, { from, to }) {
  const groups = await prisma.transaction.groupBy({
    by: ['direction'],
    where: {
      account: { userId, deletedAt: null }, // RN12
      deletedAt: null, // RN11
      transferId: null, // RN03
      date: { gte: from, lte: to },
    },
    _sum: { amount: true },
  });

  const byDirection = (direction) =>
    groups.find((group) => group.direction === direction)?._sum.amount ?? ZERO();

  const income = byDirection('IN');
  const expense = byDirection('OUT');

  return { income, expense, result: income.minus(expense) };
}

// RN02: o saldo total é a soma dos saldos já calculados por conta — a mesma
// função que a tela de Contas usa, sem uma segunda regra de cálculo.
// A soma é feita em Prisma.Decimal, nunca com o `+` de JS: NUMERIC(14,2) existe
// justamente para não representar dinheiro em ponto flutuante.
async function getSummary(userId) {
  const from = getStartOfMonth();
  const to = getToday();

  const [accounts, totals] = await Promise.all([
    listAccounts(userId),
    getPeriodTotals(userId, { from, to }),
  ]);

  const totalBalance = accounts.reduce(
    (total, account) => total.plus(account.currentBalance),
    ZERO(),
  );

  return {
    totalBalance,
    // Sprint 15: as contas já estavam calculadas aqui e eram descartadas — o
    // dashboard pedia `GET /accounts` logo depois para obter exatamente esta
    // lista, repetindo as duas consultas que `listAccounts` acabara de fazer.
    // Devolvê-las remove uma ida à rede e duas consultas SQL por carga da tela,
    // sem nenhuma camada de cache: a duplicação some por construção.
    //
    // É o MESMO objeto que `GET /accounts` devolve (mesma função, mesmo
    // `sanitizeAccount`), não uma segunda forma de "conta" na API. `GET
    // /accounts` continua existindo e inalterado — a tela de Contas depende
    // dele, e ele é o recurso; isto aqui é conveniência de uma tela só.
    accounts,
    // O intervalo que de fato foi somado — `to` é hoje, não o fim do mês.
    period: { from: toDateString(from), to: toDateString(to) },
    income: totals.income,
    expense: totals.expense,
    result: totals.result,
  };
}

module.exports = { getSummary };
