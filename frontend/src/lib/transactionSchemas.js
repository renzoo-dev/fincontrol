import { z } from 'zod';

// Espelho de backend/src/schemas/{common,transaction,transfer}.schema.js.
// A validação daqui é conveniência para o usuário; a que vale é sempre a do
// backend (docs/06-seguranca.md). O objetivo de espelhar é que o formulário
// recuse no cliente exatamente o que o servidor recusaria, sem surpresa.

// RN07: amount é sempre positivo (> 0).
//
// O valor já chega no formato canônico da API ("1234.56"), montado pelo
// MoneyInput a partir de dígitos — não há o que normalizar. Na prática, só a
// string vazia (nada digitado) falha aqui; o regex fica como espelho do backend
// e como guarda, caso algum valor chegue por outro caminho.
const amount = z
  .string()
  .min(1, 'Informe o valor')
  .regex(/^\d+(\.\d{1,2})?$/, 'Valor inválido')
  .refine((value) => Number(value) > 0, 'Valor deve ser maior que zero');

// RN09: a data financeira do evento é um dia do calendário, no formato que a
// coluna DATE do backend aceita. É exatamente o que <input type="date"> produz.
const date = z.iso.date('Data inválida');

// O backend trata description como opcional; string vazia vira `undefined` para
// o campo simplesmente não ir no corpo da requisição, em vez de ir como "".
const description = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().max(255, 'Descrição deve ter no máximo 255 caracteres').optional(),
);

// Receita e despesa compartilham o mesmo formato: quem diferencia é a categoria.
// `direction` NÃO entra no payload — o backend o deriva de Category.type
// (decisão da Sprint 06), e o schema de lá é .strict(), então mandá-lo daria 400.
const entrySchema = z.object({
  accountId: z.uuid('Selecione uma conta'),
  categoryId: z.uuid('Selecione uma categoria'),
  amount,
  date,
  description,
});

// RN04: conta de origem e destino devem ser diferentes. O erro é ancorado em
// toAccountId (mesmo `path` que o backend usa) para aparecer no campo que a
// pessoa acabou de mexer.
const transferSchema = z
  .object({
    fromAccountId: z.uuid('Selecione a conta de origem'),
    toAccountId: z.uuid('Selecione a conta de destino'),
    amount,
    date,
    description,
  })
  .refine((data) => data.fromAccountId !== data.toAccountId, {
    message: 'Conta de origem e destino devem ser diferentes',
    path: ['toAccountId'],
  });

export { entrySchema, transferSchema };
