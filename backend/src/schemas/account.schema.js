const { z } = require('zod');
const { BANK_NAMES } = require('../constants/banks');

const bankName = z.enum(BANK_NAMES, { message: 'Banco inválido' });

const money = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, 'Saldo inicial deve ser um valor monetário válido (ex: 100 ou 100.50)');

const createAccountSchema = z.object({
  bankName,
  initialBalance: money,
});

const updateAccountSchema = z
  .object({
    bankName: bankName.optional(),
  })
  .strict();

module.exports = { createAccountSchema, updateAccountSchema };
