// Fonte única do fuso horário do sistema e do corte "programada vs. realizada"
// (RN09). Tudo que precisa decidir se uma data já chegou passa por aqui —
// account.service.js (saldo) e transaction.service.js (status derivado) — para
// que saldo e status nunca possam discordar entre si.
//
// Transaction.date é DATE puro no Postgres: o Prisma lê/grava como um Date de
// JS em meia-noite UTC. Por isso "hoje" também é representado assim.
const env = require('../config/env');

const APP_TIMEZONE = env.APP_TIMEZONE;

// 'en-CA' formata como "2026-09-05" (mesmo layout do ISO), evitando montar a
// string a partir das partes na mão.
const dayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

// O dia atual no fuso do sistema — não no fuso do servidor (produção roda em
// UTC) nem no do cliente.
function getToday() {
  return new Date(`${dayFormatter.format(new Date())}T00:00:00.000Z`);
}

// Date -> "YYYY-MM-DD". Seguro porque o valor já está em meia-noite UTC.
function toDateString(date) {
  return date.toISOString().slice(0, 10);
}

// Primeiro dia do mês corrente, no mesmo fuso e no mesmo formato de getToday().
// Mora aqui, e não no dashboard.service.js, pela mesma razão que getToday(): se
// cada consumidor calculasse a sua própria noção de "quando estamos", passariam
// a existir duas — e o total do período poderia discordar do saldo.
//
// A string formatada já vem como "YYYY-MM-DD" no fuso do app; trocar só o dia
// por "01" evita ter que lidar com virada de mês/ano na mão.
function getStartOfMonth() {
  return new Date(`${dayFormatter.format(new Date()).slice(0, 7)}-01T00:00:00.000Z`);
}

module.exports = { APP_TIMEZONE, getToday, toDateString, getStartOfMonth };
