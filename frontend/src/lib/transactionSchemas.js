import { z } from 'zod';

// Espelho de backend/src/schemas/{common,transaction,transfer}.schema.js.
// A validação daqui é conveniência para o usuário; a que vale é sempre a do
// backend (docs/06-seguranca.md). O objetivo de espelhar é que o formulário
// recuse no cliente exatamente o que o servidor recusaria, sem surpresa.

// Quem digita "1.234,56" está escrevendo em português; a API espera o formato
// canônico "1234.56". A normalização acontece antes da validação, então o regex
// abaixo é literalmente o mesmo do backend, sem precisar afrouxar para acomodar
// vírgula — e o que sai no payload é sempre o formato que a API aceita.
//
// O ponto só é tratado como separador de milhar quando existe uma vírgula na
// string. Sem essa condição, "100.50" (ponto como decimal, que é o que muita
// gente digita) viraria "10050" — R$ 100,50 enviado como R$ 10.050,00, um erro
// de 100x e silencioso.
//
// Fica ambíguo apenas "1.234" sem vírgula: pode ser mil duzentos e trinta e
// quatro ou 1,234. Deliberadamente NÃO adivinhamos — sem vírgula o ponto é
// decimal, então "1.234" tem 3 casas e é recusado pelo regex com mensagem
// clara. Errar em voz alta é melhor do que converter errado em silêncio.
function normalizeMoney(value) {
  if (typeof value !== 'string') return value;

  const trimmed = value.trim();

  if (trimmed.includes(',')) {
    return trimmed.replace(/\./g, '').replace(',', '.');
  }

  return trimmed;
}

// RN07: amount é sempre positivo (> 0).
const amount = z.preprocess(
  normalizeMoney,
  z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, 'Valor deve ser um valor monetário válido (ex: 100 ou 100,50)')
    .refine((value) => Number(value) > 0, 'Valor deve ser maior que zero'),
);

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
