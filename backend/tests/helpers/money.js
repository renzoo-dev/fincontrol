// Comparação de valores monetários nos testes.
//
// Valores `NUMERIC(14,2)` chegam ao JSON como string, e a formatação exata não
// é estável: "150.00" no banco vira "150" depois do Decimal do Prisma. Comparar
// as strings cruas tornaria o teste sensível a algo que não é a regra de
// negócio.
//
// A comparação também NÃO pode ser feita convertendo para Number: seria testar
// precisão monetária com a mesma aritmética de ponto flutuante que o projeto
// evita de propósito (o teste de 0.10 + 0.20 passaria a comparar
// 0.30000000000000004 com 0.3). Comparar em Decimal é a única forma coerente
// com a decisão de nunca representar dinheiro em float.
const assert = require('node:assert/strict');
const { Prisma } = require('../../src/generated/prisma/client.ts');

function assertMoney(actual, expected, message) {
  const actualDecimal = new Prisma.Decimal(actual);
  const expectedDecimal = new Prisma.Decimal(expected);

  assert.ok(
    actualDecimal.equals(expectedDecimal),
    `${message ?? 'Valor monetário inesperado'}: esperado ${expectedDecimal.toFixed(2)}, recebido ${actualDecimal.toFixed(2)}`,
  );
}

module.exports = { assertMoney };
