const { z } = require('zod');
const { money, date, description } = require('./common.schema');

const categoryId = z.uuid('Categoria inválida');
const accountId = z.uuid('Conta inválida');

const createTransactionSchema = z
  .object({
    accountId,
    categoryId,
    amount: money,
    description,
    date,
  })
  .strict();

// `accountId` é editável (RN10 + simetria com PATCH /transfers, que aceita trocar
// as contas desde a Sprint 07): corrigir um lançamento feito na conta errada não
// deve exigir excluir e recriar. A posse da conta nova é validada no service (RN12).
const updateTransactionSchema = z
  .object({
    accountId: accountId.optional(),
    amount: money.optional(),
    categoryId: categoryId.optional(),
    // `.nullable()` só na edição: é como o cliente apaga uma descrição já
    // salva. `undefined` não serve — o Prisma ignora campos undefined num
    // update, então a descrição antiga continuaria no banco e voltaria na
    // próxima leitura, como se o campo não tivesse sido limpo.
    description: description.nullable(),
    date: date.optional(),
  })
  .strict();

// Filtros do histórico (Sprint 11).
//
// Ao contrário das sprints anteriores, este schema COAGE tipos (`page`/`limit`
// para número, `from`/`to` para Date) — o que só funciona porque `validate.js`
// passou a gravar o resultado em `req.validatedQuery`. Ver docs/05-decisoes-tecnicas.md.
const listTransactionsQuerySchema = z
  .object({
    // RN09: `status` não é uma coluna — o service traduz para uma condição sobre `date`.
    status: z.enum(['SCHEDULED', 'COMPLETED'], { message: 'Status inválido' }).optional(),
    // RN03/RN06: "tipo" também é derivado. Transferência não é receita nem
    // despesa, e quem separa não é `direction` (a perna IN de uma transferência
    // tem direction 'IN', igual a um salário) e sim o XOR categoryId/transferId.
    type: z.enum(['INCOME', 'EXPENSE', 'TRANSFER'], { message: 'Tipo inválido' }).optional(),
    accountId: accountId.optional(),
    categoryId: categoryId.optional(),
    from: date.optional(),
    to: date.optional(),
    sort: z.enum(['date', 'amount'], { message: 'Ordenação inválida' }).default('date'),
    // Sem `.default()` de propósito: o service precisa distinguir "não informado"
    // (aí a ordem padrão depende do status — ver transaction.service.js) de uma
    // escolha explícita do cliente.
    order: z.enum(['asc', 'desc'], { message: 'Ordem inválida' }).optional(),
    page: z.coerce
      .number('Página inválida')
      .int('Página inválida')
      .min(1, 'Página inválida')
      .default(1),
    // Teto de 100 para um cliente não conseguir pedir a base inteira numa requisição.
    limit: z.coerce
      .number('Limite inválido')
      .int('Limite inválido')
      .min(1, 'Limite deve ser no mínimo 1')
      .max(100, 'Limite deve ser no máximo 100')
      .default(20),
  })
  .strict()
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    message: 'Data inicial não pode ser maior que a data final',
    path: ['from'],
  });

module.exports = { createTransactionSchema, updateTransactionSchema, listTransactionsQuerySchema };
