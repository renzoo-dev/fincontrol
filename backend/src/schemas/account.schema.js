const { z } = require('zod');
const { BANK_NAMES } = require('../constants/banks');

const bankName = z.enum(BANK_NAMES, { message: 'Banco inválido' });

const money = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, 'Saldo inicial deve ser um valor monetário válido (ex: 100 ou 100.50)');

// `.strict()` nos dois schemas, não só no de atualização.
//
// A Sprint 05 decidiu que `bankImg` "deixa de ser recebido do cliente — é
// sempre derivado automaticamente pelo backend a partir do `bankName`". Sem
// `.strict()`, um `bankImg` no corpo não era recusado: o Zod o descartava em
// silêncio. O valor gravado continuava correto (o service sempre deriva), mas
// quem enviasse o campo receberia 201 e sairia acreditando que ele foi aceito.
// Recusar em voz alta é o mesmo princípio já aplicado à normalização de valor
// monetário (Sprint 09) e ao `sanitizeTransaction` sem `include` (Sprint 10).
const createAccountSchema = z
  .object({
    bankName,
    initialBalance: money,
  })
  .strict();

const updateAccountSchema = z
  .object({
    bankName: bankName.optional(),
  })
  .strict();

module.exports = { createAccountSchema, updateAccountSchema };
