const prisma = require('../lib/prisma');

async function checkHealth() {
  await prisma.$queryRaw`SELECT 1`;

  return {
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  };
}

module.exports = { checkHealth };
