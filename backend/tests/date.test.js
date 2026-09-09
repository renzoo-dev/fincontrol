// Sprint 13 — teste unitário do corte de datas (RN09).
//
// Este é o ÚNICO arquivo da suíte que congela o relógio. O mock de `Date` do
// node:test é global: dentro do mesmo processo ele também atingiria o driver do
// Postgres, o `expiresIn` do JWT e o bcrypt, com falhas difíceis de diagnosticar.
// Por isso aqui não se importa nem o Prisma nem o app — só `utils/date.js`, que
// é uma função pura de "que dia é hoje no fuso do sistema".
//
// Os testes de integração, esses, usam datas relativas ao hoje real
// (ontem/hoje/amanhã) e não mexem no relógio.
const { test, describe, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');

const { getToday, getStartOfMonth, toDateString, APP_TIMEZONE } = require('../src/utils/date');

describe('utils/date.js — o corte "programada vs. realizada" (RN09)', () => {
  afterEach(() => {
    mock.timers.reset();
  });

  function freezeAt(isoInstant) {
    mock.timers.enable({ apis: ['Date'], now: new Date(isoInstant).getTime() });
  }

  test('o fuso do sistema é o declarado na configuração', () => {
    assert.equal(APP_TIMEZONE, 'America/Sao_Paulo');
  });

  test('getToday() devolve o dia atual à meia-noite UTC', () => {
    freezeAt('2026-09-09T12:00:00.000Z'); // 09:00 em São Paulo

    assert.equal(toDateString(getToday()), '2026-09-09');
    assert.equal(getToday().toISOString(), '2026-09-09T00:00:00.000Z');
  });

  // O caso que justifica o APP_TIMEZONE existir. Produção roda com o relógio em
  // UTC: às 22h de 31/12 em São Paulo, o servidor já está em 01/01. Se o corte
  // usasse o fuso do servidor, uma despesa lançada para "hoje" pelo usuário
  // viraria uma transação futura — deixando de contar no saldo dele — só porque
  // passou das 21h.
  test('usa o fuso do app, não o do servidor, na virada do dia', () => {
    freezeAt('2027-01-01T01:00:00.000Z'); // ainda 31/12, 22:00, em São Paulo

    assert.equal(toDateString(getToday()), '2026-12-31');
    assert.equal(toDateString(getStartOfMonth()), '2026-12-01');
  });

  test('getStartOfMonth() devolve o primeiro dia do mês corrente', () => {
    freezeAt('2026-09-09T12:00:00.000Z');

    assert.equal(toDateString(getStartOfMonth()), '2026-09-01');
  });

  // Vira ano sem aritmética manual de mês: a data é remontada a partir da
  // string já formatada no fuso do app.
  test('getStartOfMonth() funciona em janeiro', () => {
    freezeAt('2027-01-15T12:00:00.000Z');

    assert.equal(toDateString(getStartOfMonth()), '2027-01-01');
  });

  test('toDateString() devolve YYYY-MM-DD', () => {
    assert.equal(toDateString(new Date('2026-02-28T00:00:00.000Z')), '2026-02-28');
  });
});
