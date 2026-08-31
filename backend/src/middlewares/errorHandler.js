const { ZodError } = require('zod');
const { Prisma } = require('../generated/prisma/client.ts');
const ApiError = require('../utils/ApiError');
const { sendError } = require('../utils/response');

// TODO (Sprint 05+): mapear outros códigos de erro do Prisma (ex.: P2025 -
// registro não encontrado, P2003 - violação de FK) conforme forem
// aparecendo em queries de negócio, em vez de caírem no 500 genérico abaixo.

// Express só reconhece middleware de erro com exatamente 4 parâmetros;
// `next` precisa existir mesmo sem uso.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  console.error(err);

  const isProduction = process.env.NODE_ENV === 'production';

  if (err instanceof ApiError) {
    return sendError(res, err.statusCode, err.message, err.details);
  }

  if (err instanceof ZodError) {
    return sendError(res, 400, 'Erro de validação', err.issues);
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    const fields = err.meta?.target;
    return sendError(res, 409, 'Registro já existe', fields ? { fields } : null);
  }

  // Erros de middlewares como express.json() (body-parser) seguem a convenção
  // do pacote http-errors e já chegam com statusCode/status 4xx (ex.: JSON
  // malformado no corpo da requisição) — sem isso, esses casos cairiam
  // incorretamente no 500 genérico abaixo.
  const knownStatusCode = err.statusCode || err.status;
  if (knownStatusCode >= 400 && knownStatusCode < 500) {
    return sendError(res, knownStatusCode, err.message, isProduction ? null : err.stack);
  }

  const message = isProduction ? 'Erro interno do servidor' : err.message;
  const details = isProduction ? null : err.stack;

  return sendError(res, 500, message, details);
}

module.exports = errorHandler;
