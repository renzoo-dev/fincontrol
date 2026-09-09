// A configuração é validada ANTES de qualquer outro módulo da aplicação: se
// faltar uma variável, o processo morre aqui com uma mensagem que diz qual —
// em vez de subir normalmente e quebrar mais tarde, com um 500 no primeiro
// login ou um CORS permissivo que ninguém percebe. Ver config/env.js.
let env;

try {
  env = require('./config/env');
} catch (error) {
  console.error(`\n[config] ${error.message}\n`);
  process.exit(1);
}

const app = require('./app');
const prisma = require('./lib/prisma');

const server = app.listen(env.PORT, () => {
  console.log(`FinControl backend listening on port ${env.PORT}`);
});

async function shutdown(signal) {
  console.log(`${signal} recebido, encerrando servidor...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
