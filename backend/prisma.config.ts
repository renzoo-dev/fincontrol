// Configuração da CLI do Prisma (generate, migrate, studio, db seed). Não é
// configuração da aplicação: o servidor Express nunca carrega este arquivo.
//
// `prisma` e `dotenv` são DEPENDÊNCIAS DE PRODUÇÃO, não devDependencies como o
// Prisma sugere por padrão (Sprint 16). Dois motivos, os dois de runtime:
//
//   - No Render, o build command é `npm ci && npx prisma migrate deploy` (o
//     plano free não tem pre-deploy command), e `prisma generate` roda no
//     postinstall — ou seja, a CLI é executada no ambiente de produção, não só
//     na máquina do desenvolvedor.
//   - Variáveis de serviço do Render valem para build E runtime, então
//     NODE_ENV=production faz o `npm ci` pular devDependencies. Com `prisma`
//     ou `dotenv` lá, a CLI não existiria — ou existiria sem conseguir
//     carregar este arquivo, que importa `dotenv/config` na linha abaixo.
//
// `dotenv/config` serve só ao uso local: preenche process.env a partir do .env
// para que `npx prisma ...` encontre DATABASE_URL. Em produção não há .env e o
// dotenv simplesmente não encontra nada — as variáveis já vêm do ambiente.
import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    // Sem `--env-file=.env`: em produção esse arquivo não existe e o Node
    // ABORTA se o caminho passado para --env-file não for encontrado. O
    // subprocesso herda o process.env de quem chamou (a CLI, que já passou
    // pelo dotenv/config acima quando rodando localmente).
    seed: 'node prisma/seed.js',
  },
  engine: 'classic',
  datasource: {
    url: env('DATABASE_URL'),
  },
});
