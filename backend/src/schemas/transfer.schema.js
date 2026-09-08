const { z } = require('zod');
const { money, date, description } = require('./common.schema');

// RN04: conta de origem e destino devem ser diferentes.
const createTransferSchema = z
  .object({
    fromAccountId: z.uuid('Conta de origem inválida'),
    toAccountId: z.uuid('Conta de destino inválida'),
    amount: money,
    description,
    date,
  })
  .strict()
  .refine((data) => data.fromAccountId !== data.toAccountId, {
    message: 'Conta de origem e destino devem ser diferentes',
    path: ['toAccountId'],
  });

// RN04: só barra aqui o caso em que as duas contas vêm iguais no mesmo PATCH.
// Quando só uma é enviada, o cruzamento contra a conta atual (não enviada)
// é responsabilidade do service, que é quem conhece o estado salvo.
const updateTransferSchema = z
  .object({
    fromAccountId: z.uuid('Conta de origem inválida').optional(),
    toAccountId: z.uuid('Conta de destino inválida').optional(),
    amount: money.optional(),
    // Nulo é como o cliente apaga uma descrição já salva — ver a mesma nota em
    // transaction.schema.js.
    description: description.nullable(),
    date: date.optional(),
  })
  .strict()
  .refine(
    (data) => !(data.fromAccountId && data.toAccountId) || data.fromAccountId !== data.toAccountId,
    {
      message: 'Conta de origem e destino devem ser diferentes',
      path: ['toAccountId'],
    },
  );

module.exports = { createTransferSchema, updateTransferSchema };
