const { z } = require('zod');

const listCategoriesQuerySchema = z
  .object({
    type: z.enum(['INCOME', 'EXPENSE'], { message: 'Tipo inválido' }).optional(),
  })
  .strict();

module.exports = { listCategoriesQuerySchema };
