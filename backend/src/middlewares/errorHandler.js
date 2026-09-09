const { ZodError } = require('zod');
const { Prisma } = require('../generated/prisma/client.ts');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { sendError } = require('../utils/response');
const { toValidationDetails } = require('../utils/validationIssues');

// Erros conhecidos do Prisma que representam uma condição de negócio, não uma
// falha do servidor. Sem este mapa eles caíam no 500 genérico — em especial o
// P2023, que é o que acontece quando um `:id` de rota não é um UUID válido e o
// Postgres recusa o cast (ver schemas/param.schema.js, que agora barra a maior
// parte desses casos antes de chegar ao banco; este mapa é a rede de proteção
// para os pontos que recebem ids por outro caminho, como o corpo da requisição).
const PRISMA_ERROR_MAP = {
  P2002: { status: 409, message: 'Registro já existe' },
  P2003: { status: 409, message: 'Operação viola uma referência existente' },
  P2023: { status: 400, message: 'Identificador inválido' },
  P2025: { status: 404, message: 'Registro não encontrado' },
};

// Express só reconhece middleware de erro com exatamente 4 parâmetros;
// `next` precisa existir mesmo sem uso.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const { statusCode, message, details } = translate(err);

  logError(req, statusCode, err);

  return sendError(res, statusCode, message, details);
}

function translate(err) {
  if (err instanceof ApiError) {
    return { statusCode: err.statusCode, message: err.message, details: err.details };
  }

  if (err instanceof ZodError) {
    return { statusCode: 400, message: 'Erro de validação', details: toValidationDetails(err.issues) };
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    const mapped = PRISMA_ERROR_MAP[err.code];

    if (mapped) {
      // O `target` do P2002 diz qual campo colidiu, e é a única parte do erro
      // do Prisma segura de repassar — o resto da mensagem contém o SQL.
      const fields = err.code === 'P2002' ? err.meta?.target : null;
      return {
        statusCode: mapped.status,
        message: mapped.message,
        details: fields ? { fields } : null,
      };
    }
  }

  // Erros de middlewares como express.json() (body-parser) seguem a convenção
  // do pacote http-errors e já chegam com statusCode/status 4xx (ex.: JSON
  // malformado no corpo da requisição, ou corpo acima do limite) — sem isso,
  // esses casos cairiam incorretamente no 500 genérico abaixo.
  const knownStatusCode = err.statusCode || err.status;
  if (knownStatusCode >= 400 && knownStatusCode < 500) {
    return { statusCode: knownStatusCode, message: err.message, details: null };
  }

  // Só o 500 esconde a mensagem: ela pode conter caminho de arquivo, SQL ou
  // nome de coluna. Os 4xx acima são mensagens escritas por nós, para o cliente.
  return {
    statusCode: 500,
    message: env.isProduction ? 'Erro interno do servidor' : err.message,
    details: env.isProduction ? null : err.stack,
  };
}

// Um erro 4xx é comportamento normal de uma API (senha errada, validação,
// recurso de outro usuário) e não merece stack trace: antes, um "e-mail
// inválido" imprimia dezenas de linhas e afogava no ruído o 500 que realmente
// importa. Stack completo fica reservado para 5xx, que é defeito nosso.
function logError(req, statusCode, err) {
  if (statusCode >= 500) {
    console.error(`[erro] ${req.method} ${req.originalUrl} ${statusCode}`, err);
    return;
  }

  console.warn(`[aviso] ${req.method} ${req.originalUrl} ${statusCode} - ${err.message}`);
}

module.exports = errorHandler;
