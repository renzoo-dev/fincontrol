const { z } = require('zod');

// RN07: amount é sempre positivo (> 0) — diferente de initialBalance, que aceita 0.
const money = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, 'Valor deve ser um valor monetário válido (ex: 100 ou 100.50)')
  .refine((val) => Number(val) > 0, 'Valor deve ser maior que zero');

// RN09: aceita datas futuras livremente, sem restrição adicional.
const date = z.coerce.date({ error: 'Data inválida' });

const description = z
  .string()
  .trim()
  .max(255, 'Descrição deve ter no máximo 255 caracteres')
  .optional();

module.exports = { money, date, description };
