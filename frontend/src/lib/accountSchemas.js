import { z } from 'zod';

// Espelho de backend/src/schemas/account.schema.js. Como em
// transactionSchemas.js, a validação daqui é conveniência para quem preenche;
// a que vale é sempre a do backend (docs/06-seguranca.md).

// RN01: o saldo inicial nunca é negativo — e o regex já garante isso por não
// aceitar sinal. Zero é válido (uma conta pode começar zerada), então NÃO há
// `.refine(> 0)` aqui: é justamente a diferença em relação ao `amount` de uma
// movimentação (RN07), e o backend faz a mesma distinção entre account.schema.js
// e common.schema.js.
//
// Como o `amount`, o valor chega pronto do MoneyInput ("1234.56" ou "0.00"); o
// vazio significa "nada digitado", e a mensagem lembra que zero é aceito.
const initialBalance = z
  .string()
  .min(1, 'Informe o saldo inicial (pode ser R$ 0,00)')
  .regex(/^\d+(\.\d{1,2})?$/, 'Saldo inicial inválido');

// O backend valida `bankName` contra a lista fixa de constants/banks.js
// (z.enum). Aqui basta exigir que algo tenha sido escolhido: as opções vêm de
// GET /banks, então repetir a lista no cliente só criaria uma segunda fonte de
// verdade para divergir.
//
// `bankImg` NÃO é campo do formulário: o backend o deriva de `bankName`
// (decisão da Sprint 05) e o schema de lá é `.strict()` — enviá-lo dá 400,
// verificado nesta sprint.
const createAccountSchema = z.object({
  bankName: z.string().min(1, 'Selecione um banco'),
  initialBalance,
});

export { createAccountSchema };
