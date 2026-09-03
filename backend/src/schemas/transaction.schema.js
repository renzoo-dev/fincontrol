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

module.exports = { createTransactionSchema, updateTransactionSchema };
