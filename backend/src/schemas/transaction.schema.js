const { z } = require('zod');

// RN07: amount é sempre positivo (> 0) — diferente de initialBalance, que aceita 0.
const money = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, 'Valor deve ser um valor monetário válido (ex: 100 ou 100.50)')
  .refine((val) => Number(val) > 0, 'Valor deve ser maior que zero');

const categoryId = z.uuid('Categoria inválida');

// RN09: aceita datas futuras livremente, sem restrição adicional.
const date = z.coerce.date({ error: 'Data inválida' });

const description = z
  .string()
  .trim()
  .max(255, 'Descrição deve ter no máximo 255 caracteres')
  .optional();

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
