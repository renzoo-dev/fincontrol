const { z } = require('zod');

// RN07: amount é sempre positivo (> 0) — diferente de initialBalance, que aceita 0.
const money = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, 'Valor deve ser um valor monetário válido (ex: 100 ou 100.50)')
  .refine((val) => Number(val) > 0, 'Valor deve ser maior que zero');

// RN09: `date` é a data financeira do evento — um dia do calendário, não um
// instante. Aceita apenas "YYYY-MM-DD" (e datas futuras livremente, sem
// restrição adicional) e converte para meia-noite UTC, que é como o Prisma
// lê/grava a coluna DATE. Ver docs/05-decisoes-tecnicas.md (Sprint 08).
const date = z.iso
  .date('Data inválida (formato esperado: YYYY-MM-DD)')
  .transform((value) => new Date(`${value}T00:00:00.000Z`));

const description = z
  .string()
  .trim()
  .max(255, 'Descrição deve ter no máximo 255 caracteres')
  .optional();

module.exports = { money, date, description };
