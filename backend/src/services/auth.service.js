const jwt = require('jsonwebtoken');
const prisma = require('../lib/prisma');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { hashPassword, comparePassword } = require('../utils/password');
const { generateRandomToken, hashToken } = require('../utils/crypto');
const { sendEmail } = require('../utils/mailer');
const { EVENTS, logSecurityEvent, fingerprintEmail } = require('../utils/securityLog');

const EMAIL_VERIFICATION_EXPIRES_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_EXPIRES_MS = 60 * 60 * 1000;

const DURATION_UNIT_MS = { s: 1000, m: 60 * 1000, h: 60 * 60 * 1000, d: 24 * 60 * 60 * 1000 };

function parseDurationMs(duration) {
  const match = /^(\d+)(s|m|h|d)$/.exec(duration);

  if (!match) {
    throw new Error(`Formato de duração inválido: ${duration}`);
  }

  return Number(match[1]) * DURATION_UNIT_MS[match[2]];
}

/**
 * Envia e-mail sem deixar uma falha de entrega derrubar o fluxo de negócio.
 *
 * Isto existe desde que o mailer deixou de ser stub (Sprint 16). Antes, uma
 * falha de envio era impossível; agora é uma chamada de rede a um terceiro, e
 * cada ponto de chamada ganharia um modo de falha novo:
 *
 *   - `register`: o usuário JÁ foi criado quando o e-mail é enviado. Deixar o
 *     erro subir devolveria 500 depois de gravar a conta — e a tentativa
 *     seguinte bateria em 409 ("e-mail já cadastrado"). O usuário ficaria sem
 *     conseguir cadastrar nem entender por quê.
 *   - `forgotPassword`: a rota responde igual para e-mail existente e
 *     inexistente, de propósito, para não revelar quem tem conta. Um 500 só
 *     no caso "usuário existe" reintroduziria exatamente essa revelação, como
 *     oráculo de enumeração.
 *
 * O log não carrega destinatário nem corpo: `to` é e-mail em texto puro e o
 * corpo contém o token cru (docs/06-seguranca.md). `userId` já identifica o
 * alvo para quem for investigar, e o EmailDeliveryError do mailer já foi
 * construído para carregar só status e código.
 */
async function sendEmailBestEffort({ to, subject, body }, { flow, userId }) {
  try {
    await sendEmail({ to, subject, body });
  } catch (error) {
    console.error(
      JSON.stringify({
        type: 'error',
        event: 'EMAIL_DELIVERY_FAILED',
        timestamp: new Date().toISOString(),
        flow,
        userId,
        status: error.status ?? null,
        code: error.code ?? error.name ?? null,
      }),
    );
  }
}

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function signAccessToken(userId) {
  return jwt.sign({ sub: userId }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
  });
}

async function issueRefreshToken(userId) {
  const rawToken = generateRandomToken();
  const expiresAt = new Date(Date.now() + parseDurationMs(env.JWT_REFRESH_EXPIRES_IN));

  await prisma.refreshToken.create({
    data: { userId, tokenHash: hashToken(rawToken), expiresAt },
  });

  return { rawToken, expiresAt };
}

async function findActiveRefreshToken(rawToken) {
  const refreshToken = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashToken(rawToken) },
  });

  if (!refreshToken || refreshToken.revokedAt || refreshToken.expiresAt < new Date()) {
    return null;
  }

  return refreshToken;
}

async function findActiveToken(rawToken, type) {
  const token = await prisma.token.findUnique({ where: { tokenHash: hashToken(rawToken) } });

  if (!token || token.type !== type || token.usedAt || token.expiresAt < new Date()) {
    return null;
  }

  return token;
}

async function register({ name, email, password }, { ip } = {}) {
  const passwordHash = await hashPassword(password);

  const user = await prisma.user.create({ data: { name, email, passwordHash } });

  const rawToken = generateRandomToken();
  const expiresAt = new Date(Date.now() + EMAIL_VERIFICATION_EXPIRES_MS);

  await prisma.token.create({
    data: {
      userId: user.id,
      type: 'EMAIL_VERIFICATION',
      tokenHash: hashToken(rawToken),
      expiresAt,
    },
  });

  const verifyUrl = `${env.FRONTEND_URL}/verificar-email?token=${rawToken}`;

  await sendEmailBestEffort(
    {
      to: user.email,
      subject: 'Confirme seu e-mail — FinControl',
      body:
        `Olá, ${user.name}!\n\n` +
        `Confirme seu e-mail para ativar sua conta no FinControl:\n${verifyUrl}\n\n` +
        'O link expira em 24 horas. Se não foi você quem criou a conta, ignore esta mensagem.',
    },
    { flow: 'register', userId: user.id },
  );

  logSecurityEvent(EVENTS.REGISTER, { userId: user.id, ip });

  return sanitizeUser(user);
}

async function login({ email, password }, { ip } = {}) {
  const user = await prisma.user.findFirst({ where: { email, deletedAt: null } });

  if (!user || !(await comparePassword(password, user.passwordHash))) {
    // A resposta ao cliente continua a mesma nos dois casos (não revelar se o
    // e-mail existe), mas o LOG distingue — porque a resposta operacional é
    // diferente: senha errada numa conta real é força bruta dirigida; e-mail
    // inexistente em volume é varredura de credenciais vazadas.
    //
    // Sem userId (o usuário pode nem existir), a impressão digital do e-mail é
    // a única forma de agrupar tentativas contra o mesmo alvo. Nunca o e-mail
    // em texto puro — ver utils/securityLog.js.
    logSecurityEvent(EVENTS.LOGIN_FAILURE, {
      userId: user?.id ?? null,
      ip,
      emailFingerprint: fingerprintEmail(email),
      reason: user ? 'senha_incorreta' : 'usuario_inexistente',
    });

    throw new ApiError(401, 'Credenciais inválidas');
  }

  logSecurityEvent(EVENTS.LOGIN_SUCCESS, { userId: user.id, ip });

  const accessToken = signAccessToken(user.id);
  const { rawToken: refreshToken, expiresAt: refreshTokenExpiresAt } = await issueRefreshToken(
    user.id,
  );

  return { user: sanitizeUser(user), accessToken, refreshToken, refreshTokenExpiresAt };
}

async function refresh(rawToken, { ip } = {}) {
  const existingToken = await findActiveRefreshToken(rawToken);

  if (!existingToken) {
    // Vale registrar mesmo sendo comum (cookie expirado): um volume anormal
    // daqui é o sinal de que alguém está tentando reusar tokens revogados.
    logSecurityEvent(EVENTS.REFRESH_REJECTED, { ip });
    throw new ApiError(401, 'Sessão inválida ou expirada');
  }

  await prisma.refreshToken.update({
    where: { id: existingToken.id },
    data: { revokedAt: new Date() },
  });

  const accessToken = signAccessToken(existingToken.userId);
  const { rawToken: newRefreshToken, expiresAt: refreshTokenExpiresAt } = await issueRefreshToken(
    existingToken.userId,
  );

  return { accessToken, refreshToken: newRefreshToken, refreshTokenExpiresAt };
}

async function logout(rawToken) {
  if (!rawToken) return;

  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashToken(rawToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

async function getMe(userId) {
  const user = await prisma.user.findFirst({ where: { id: userId, deletedAt: null } });

  if (!user) {
    throw new ApiError(401, 'Usuário não encontrado');
  }

  return sanitizeUser(user);
}

async function verifyEmail(rawToken, { ip } = {}) {
  const token = await findActiveToken(rawToken, 'EMAIL_VERIFICATION');

  if (!token) {
    throw new ApiError(400, 'Token inválido ou expirado');
  }

  await prisma.$transaction([
    prisma.user.update({ where: { id: token.userId }, data: { emailVerified: true } }),
    prisma.token.update({ where: { id: token.id }, data: { usedAt: new Date() } }),
  ]);

  logSecurityEvent(EVENTS.EMAIL_VERIFIED, { userId: token.userId, ip });
}

async function forgotPassword(email, { ip } = {}) {
  const user = await prisma.user.findFirst({ where: { email, deletedAt: null } });

  if (!user) {
    // Silêncio para o cliente (não revelar se o e-mail existe), mas registrado:
    // pedidos repetidos contra e-mails inexistentes são sondagem de cadastro.
    logSecurityEvent(EVENTS.PASSWORD_RESET_REQUESTED, {
      ip,
      emailFingerprint: fingerprintEmail(email),
      reason: 'usuario_inexistente',
    });
    return;
  }

  logSecurityEvent(EVENTS.PASSWORD_RESET_REQUESTED, { userId: user.id, ip });

  const rawToken = generateRandomToken();
  const expiresAt = new Date(Date.now() + PASSWORD_RESET_EXPIRES_MS);

  await prisma.token.create({
    data: { userId: user.id, type: 'PASSWORD_RESET', tokenHash: hashToken(rawToken), expiresAt },
  });

  const resetUrl = `${env.FRONTEND_URL}/redefinir-senha?token=${rawToken}`;

  await sendEmailBestEffort(
    {
      to: user.email,
      subject: 'Recuperação de senha — FinControl',
      body:
        `Olá, ${user.name}!\n\n` +
        `Para definir uma nova senha no FinControl, acesse:\n${resetUrl}\n\n` +
        'O link expira em 1 hora. Se não foi você quem pediu, ignore esta mensagem — ' +
        'sua senha atual continua valendo.',
    },
    { flow: 'forgot_password', userId: user.id },
  );
}

async function resetPassword({ token: rawToken, password }, { ip } = {}) {
  const token = await findActiveToken(rawToken, 'PASSWORD_RESET');

  if (!token) {
    throw new ApiError(400, 'Token inválido ou expirado');
  }

  const passwordHash = await hashPassword(password);

  await prisma.$transaction([
    prisma.user.update({ where: { id: token.userId }, data: { passwordHash } }),
    prisma.token.update({ where: { id: token.id }, data: { usedAt: new Date() } }),
    prisma.refreshToken.updateMany({
      where: { userId: token.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  logSecurityEvent(EVENTS.PASSWORD_RESET, { userId: token.userId, ip });
}

module.exports = {
  // Exportado para os testes de integração (Sprint 13) montarem um usuário
  // autenticado sem passar por POST /auth/login: em NODE_ENV=test o
  // RATE_LIMIT_MULTIPLIER é 1, e o loginLimiter (5 por 15 min) derrubaria a
  // suíte com 429. Reimplementar o jwt.sign no helper criaria uma segunda
  // fonte de verdade para o formato do token — os testes continuariam verdes
  // depois de uma mudança no payload ou na expiração.
  signAccessToken,
  register,
  login,
  refresh,
  logout,
  getMe,
  verifyEmail,
  forgotPassword,
  resetPassword,
};
