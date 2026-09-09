const { z } = require('zod');

// Parâmetros de rota eram a única entrada do sistema que chegava ao Prisma sem
// passar por validação.
//
// Isso não era só uma falta de rigor: como todo id é UUID v7 em coluna
// `@db.Uuid` (docs/05-decisoes-tecnicas.md, Sprint 02), um valor malformado não
// resulta em "não encontrado" — o Postgres recusa o cast, o Prisma lança P2023,
// e a requisição virava 500 (com a mensagem do Prisma e o stack no corpo, fora
// de produção). Validar aqui transforma isso num 400 previsível.
//
// `.strict()` pelo mesmo motivo dos demais schemas: o objeto só pode conter o
// que a rota declarou.

const idParamSchema = z.object({ id: z.uuid('Identificador inválido') }).strict();

const transferIdParamSchema = z
  .object({ transferId: z.uuid('Identificador de transferência inválido') })
  .strict();

module.exports = { idParamSchema, transferIdParamSchema };
