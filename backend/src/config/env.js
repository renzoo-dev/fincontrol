const { z } = require('zod');

// Validação das variáveis de ambiente, executada no boot (src/index.js) antes
// de o servidor aceitar qualquer requisição.
//
// O objetivo é falhar cedo e alto. Sem isto, os dois erros mais prováveis de
// configuração se manifestavam tarde e de forma enganosa:
//
//   - JWT_ACCESS_SECRET ausente: o servidor subia normalmente e só quebrava
//     com 500 na primeira tentativa de login.
//   - FRONTEND_URL ausente: `cors({ origin: undefined })` cai no default
//     permissivo do pacote. Combinado com `credentials: true`, isso deixaria
//     qualquer site chamar a API com o cookie de refresh do usuário.
//
// Este módulo é a única fonte de verdade de configuração: nada no resto do
// backend lê `process.env` direto.

const PLACEHOLDER_SECRET = 'changeme-placeholder';

// Mesmo formato que auth.service.js#parseDurationMs sabe interpretar. Validar
// aqui evita que um valor como "15min" só apareça como NaN na expiração de um
// token já emitido.
const duration = z
  .string()
  .regex(/^\d+[smhd]$/, 'Formato esperado: número + s|m|h|d (ex: 15m, 7d, 3600s)');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL é obrigatória'),

  // 32 caracteres é o piso para uma chave HMAC-SHA256 não ser o elo fraco da
  // assinatura do token. O placeholder do .env.example é recusado em produção
  // (só lá) para não atrapalhar quem acabou de clonar o projeto.
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET deve ter no mínimo 32 caracteres'),
  JWT_ACCESS_EXPIRES_IN: duration.default('15m'),
  JWT_REFRESH_EXPIRES_IN: duration.default('7d'),

  FRONTEND_URL: z.url('FRONTEND_URL deve ser uma URL válida (ex: http://localhost:5173)'),

  // RN09: fuso fixo do sistema, independente do relógio do servidor.
  APP_TIMEZONE: z.string().min(1).default('America/Sao_Paulo'),

  // Quantos proxies confiáveis existem à frente da aplicação (0 = nenhum, em
  // desenvolvimento; 1 no Render). É um NÚMERO de propósito, nunca `true`:
  // confiar em todo X-Forwarded-For deixaria qualquer cliente forjar o próprio
  // IP e escapar dos limitadores por IP. Ver middlewares/rateLimit.js.
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),

  // Multiplicador aplicado a todos os limites de rate limiting. Sem valor
  // explícito, o default depende do ambiente (ver abaixo).
  RATE_LIMIT_MULTIPLIER: z.coerce.number().int().min(1).optional(),

  // Imprime no console cada consulta SQL que o Prisma emite. Desligado por
  // padrão e recusado em produção (ver abaixo): serve para CONTAR consultas
  // durante a análise de performance, não para operar o sistema. Um log por
  // query em produção seria ruído em volume, e o SQL impresso carrega os
  // valores dos parâmetros — inclusive hash de senha num INSERT de usuário.
  PRISMA_LOG_QUERIES: z
    .enum(['0', '1'])
    .default('0')
    .transform((value) => value === '1'),

  // Envio de e-mail (Resend). Opcionais no schema e exigidas logo abaixo
  // APENAS em produção: fora de produção o utils/mailer.js continua sendo o
  // stub de console, e exigir uma chave de API para rodar `npm run dev` ou a
  // suíte de testes seria atrito sem contrapartida.
  RESEND_API_KEY: z.string().min(1).optional(),

  // Remetente, no formato que o Resend aceita: "Nome <endereco@dominio>" ou
  // só o endereço. O domínio precisa estar verificado no Resend, senão a API
  // recusa o envio.
  MAIL_FROM: z.string().min(1).optional(),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  const problemas = result.error.issues
    .map((issue) => `  - ${issue.path.join('.') || '(raiz)'}: ${issue.message}`)
    .join('\n');

  throw new Error(`Variáveis de ambiente inválidas ou ausentes:\n${problemas}`);
}

const isProduction = result.data.NODE_ENV === 'production';

if (isProduction && result.data.JWT_ACCESS_SECRET === PLACEHOLDER_SECRET) {
  throw new Error(
    'JWT_ACCESS_SECRET está com o valor placeholder do .env.example — gere um segredo real antes de subir em produção.',
  );
}

// Mesma disciplina do mailer stub (utils/mailer.js): o bloqueio é em runtime,
// não um comentário pedindo bom senso. O SQL logado inclui os parâmetros.
if (isProduction && result.data.PRISMA_LOG_QUERIES) {
  throw new Error(
    'PRISMA_LOG_QUERIES=1 não é permitido em produção — o SQL logado inclui os valores dos parâmetros.',
  );
}

// Em produção o e-mail deixa de ser opcional: sem provedor, `register` e
// `forgot-password` criam o token e não têm como entregá-lo, e o usuário fica
// sem caminho para confirmar o cadastro ou recuperar a senha. Falhar no boot é
// melhor do que descobrir isso pelo primeiro cadastro real.
const faltandoEmProducao = ['RESEND_API_KEY', 'MAIL_FROM'].filter((nome) => !result.data[nome]);

if (isProduction && faltandoEmProducao.length > 0) {
  throw new Error(
    `Variáveis de envio de e-mail obrigatórias em produção: ${faltandoEmProducao.join(', ')}.`,
  );
}

// Em desenvolvimento os limites de rate limiting sobem, porque o fluxo normal
// de teste manual (cadastrar, logar e relogar várias vezes na mesma sessão)
// esbarraria nos limites de produção o tempo todo. `test` fica em 1 para que
// testes automatizados exercitem os limites reais.
const defaultRateLimitMultiplier = result.data.NODE_ENV === 'development' ? 20 : 1;

const env = Object.freeze({
  ...result.data,
  isProduction,
  RATE_LIMIT_MULTIPLIER: result.data.RATE_LIMIT_MULTIPLIER ?? defaultRateLimitMultiplier,
});

module.exports = env;
