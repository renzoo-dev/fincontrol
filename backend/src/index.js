const app = require('./app');
const prisma = require('./lib/prisma');

const port = process.env.PORT || 3000;

const server = app.listen(port, () => {
  console.log(`FinControl backend listening on port ${port}`);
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
