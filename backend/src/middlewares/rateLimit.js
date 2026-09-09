const { rateLimit, ipKeyGenerator, MINUTE, HOUR } = require('express-rate-limit');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { EVENTS, logSecurityEvent, fingerprintEmail } = require('../utils/securityLog');

// Rate limiting conforme docs/06-seguranca.md, que exige explicitamente que a
// estratégia NÃO seja "uma requisição por IP".
//
// Cada limitador combina endpoint + janela + uma chave própria, porque os
// abusos têm formatos diferentes: força bruta de senha é pouca requisição
// contra o mesmo alvo, enquanto raspar o histórico é muita leitura de um
// usuário já autenticado. Um único limite global trataria os dois igual e
// erraria nos dois.
//
// Store: o padrão em memória da lib. Os contadores zeram a cada restart e não
// são compartilhados entre réplicas — aceito conscientemente para o MVP (uma
// instância), e trocar por Redis é substituir a opção `store`.
// Ver docs/05-decisoes-tecnicas.md (Sprint 12).

// Em desenvolvimento os limites são multiplicados, mas os limitadores continuam
// MONTADOS. Desligá-los por completo em dev esconderia justamente os defeitos
// que só aparecem quando o middleware roda — um keyGenerator que lança, uma
// ordem errada em relação ao `authenticate` — e eles estreariam em produção.
const factor = env.RATE_LIMIT_MULTIPLIER;

// `req.ip` já respeita o `trust proxy` configurado em app.js. O ipKeyGenerator
// da lib normaliza IPv6 para o prefixo /64: sem ele, um cliente com faixa IPv6
// teria um endereço "novo" a cada requisição e passaria por qualquer limite.
function ipKey(req) {
  return ipKeyGenerator(req.ip);
}

// O e-mail entra na chave como impressão digital (utils/securityLog.js), nunca
// em texto puro — a chave vive em memória e aparece em log de depuração.
function emailKey(req) {
  return fingerprintEmail(req.body?.email) ?? 'sem-email';
}

function createLimiter({ name, windowMs, limit, keyGenerator }) {
  return rateLimit({
    windowMs,
    limit: limit * factor,
    keyGenerator,
    // draft-7: um header `RateLimit` único, em vez dos X-RateLimit-* legados.
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    // Sem `handler` próprio a lib responde com um corpo de texto puro, quebrando
    // o contrato { success, error } que todo o resto da API respeita (o
    // frontend lê `error.message` em api.js). Delegar ao errorHandler global
    // mantém uma única forma de resposta de erro no sistema.
    handler: (req, res, next) => {
      // A impressão digital do alvo vai junto quando existe: sem ela, o evento
      // mais interessante da série (o momento em que o limite estourou) seria o
      // único que não daria para ligar às tentativas que o provocaram.
      logSecurityEvent(EVENTS.RATE_LIMIT_EXCEEDED, {
        ip: req.ip,
        userId: req.user?.id ?? null,
        emailFingerprint: fingerprintEmail(req.body?.email),
        reason: name,
      });

      next(new ApiError(429, 'Muitas requisições. Tente novamente mais tarde.'));
    },
  });
}

// --- Rotas anônimas (chave por IP, às vezes combinada ao alvo) --------------

// A chave inclui o alvo para cortar os dois abusos de uma vez: um atacante num
// único IP não consegue varrer muitas contas gastando um limite compartilhado,
// e uma conta sob ataque não bloqueia os outros usuários que saem pelo mesmo IP
// (NAT corporativo, operadora móvel).
const loginLimiter = createLimiter({
  name: 'login',
  windowMs: 15 * MINUTE,
  limit: 5,
  keyGenerator: (req) => `login:${ipKey(req)}:${emailKey(req)}`,
});

const registerLimiter = createLimiter({
  name: 'register',
  windowMs: HOUR,
  limit: 5,
  keyGenerator: (req) => `register:${ipKey(req)}`,
});

// Mais apertado que os outros: cada acerto dispara um e-mail de verdade, então
// o limite protege a caixa de entrada da vítima, não só o servidor.
const passwordResetLimiter = createLimiter({
  name: 'password-reset',
  windowMs: HOUR,
  limit: 3,
  keyGenerator: (req) => `forgot:${ipKey(req)}:${emailKey(req)}`,
});

// Verificação de e-mail e reset consomem um token de alta entropia. O limite
// aqui não é contra adivinhação (32 bytes aleatórios não se adivinham), e sim
// contra usar o endpoint como oráculo de sondagem em volume.
const tokenLimiter = createLimiter({
  name: 'token',
  windowMs: HOUR,
  limit: 10,
  keyGenerator: (req) => `token:${ipKey(req)}`,
});

// Folgado de propósito: o frontend renova sozinho a cada 15 min e o refresh é
// o que mantém a sessão viva. Apertar aqui derrubaria usuário legítimo.
const refreshLimiter = createLimiter({
  name: 'refresh',
  windowMs: 15 * MINUTE,
  limit: 30,
  keyGenerator: (req) => `refresh:${ipKey(req)}`,
});

// Barato (uma revogação por hash indexado) e idempotente, mas sem limitador
// próprio ficaria como o único endpoint anônimo sem teto nenhum. Bucket
// separado do refresh de propósito: quem renovou a sessão 30 vezes ainda
// precisa conseguir sair.
const logoutLimiter = createLimiter({
  name: 'logout',
  windowMs: 15 * MINUTE,
  limit: 20,
  keyGenerator: (req) => `logout:${ipKey(req)}`,
});

// --- Rotas autenticadas (chave por usuário) --------------------------------
//
// Estes DOIS precisam ser montados depois do `authenticate`, senão `req.user`
// não existe e a chave silenciosamente vira o IP — que é justamente o que a
// documentação de segurança manda evitar. O fallback para IP existe só como
// rede de proteção, não como caminho esperado.

const writeLimiter = createLimiter({
  name: 'write',
  windowMs: 15 * MINUTE,
  limit: 100,
  keyGenerator: (req) => `write:${req.user?.id ?? ipKey(req)}`,
});

const apiLimiter = createLimiter({
  name: 'api',
  windowMs: 15 * MINUTE,
  limit: 300,
  keyGenerator: (req) => `api:${req.user?.id ?? ipKey(req)}`,
});

module.exports = {
  loginLimiter,
  registerLimiter,
  passwordResetLimiter,
  tokenLimiter,
  refreshLimiter,
  logoutLimiter,
  writeLimiter,
  apiLimiter,
};
