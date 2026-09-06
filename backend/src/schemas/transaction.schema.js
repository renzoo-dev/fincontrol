const { z } = require('zod');
const { money, date, description } = require('./common.schema');

const categoryId = z.uuid('Categoria inválida');

const createTransactionSchema = z
  .object({
    accountId: z.uuid('Conta inválida'),
    categoryId,
    amount: money,
    description,
    date,
  })
  .strict();

const updateTransactionSchema = z
  .object({
    amount: money.optional(),
    categoryId: categoryId.optional(),
    description,
    date: date.optional(),
  })
  .strict();

// RN09: `status` não é uma coluna — o service traduz esse filtro para uma
// condição sobre `date`. Enum sem coerção de propósito: a limitação conhecida
// do Express 5 (`req.query` não é sobrescrevível — ver docs/05-decisoes-tecnicas.md)
// só quebra quando o schema transforma o valor.
const listTransactionsQuerySchema = z
  .object({
    status: z.enum(['SCHEDULED', 'COMPLETED'], { message: 'Status inválido' }).optional(),
  })
  .strict();

module.exports = { createTransactionSchema, updateTransactionSchema, listTransactionsQuerySchema };
