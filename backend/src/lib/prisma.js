const { PrismaClient } = require('../generated/prisma/client.ts');
const env = require('../config/env');

// `log: ['query']` sob variável de ambiente (PRISMA_LOG_QUERIES=1), desligada
// por padrão e recusada em produção por config/env.js.
//
// Por que existe: sem isto não há como CONTAR as consultas que uma tela
// dispara — só inferir lendo os services, que foi exatamente o que a Sprint 15
// se recusou a fazer ao decidir medir antes de criar índice. Com a variável
// ligada, abrir o dashboard imprime cada SELECT, e a redução de 7 para 4
// consultas é verificável em vez de alegada.
const prisma = new PrismaClient(env.PRISMA_LOG_QUERIES ? { log: ['query'] } : undefined);

module.exports = prisma;
