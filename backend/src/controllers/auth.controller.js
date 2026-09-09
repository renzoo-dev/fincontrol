const env = require('../config/env');
const authService = require('../services/auth.service');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/response');

const REFRESH_COOKIE_NAME = 'refreshToken';
const REFRESH_COOKIE_PATH = '/auth';

// Em produção, frontend (Vercel) e API (Railway) ficam em domínios diferentes —
// sites diferentes, do ponto de vista do navegador. Com sameSite='lax' o cookie
// de refresh simplesmente não seria enviado e a sessão morreria a cada reload.
// 'none' resolve, e exige secure=true — por isso os dois andam juntos.
//
// Em desenvolvimento continua 'lax': localhost:5173 e localhost:3000 são o
// mesmo site, e 'none' + secure exigiria https local.
//
// Trade-off registrado em docs/05-decisoes-tecnicas.md (Sprint 12): com 'none'
// perde-se a proteção CSRF implícita que o 'lax' dava ao POST /auth/refresh.
const refreshCookieOptions = env.isProduction
  ? { sameSite: 'none', secure: true }
  : { sameSite: 'lax', secure: false };

function setRefreshCookie(res, refreshToken, expiresAt) {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    path: REFRESH_COOKIE_PATH,
    expires: expiresAt,
    ...refreshCookieOptions,
  });
}

// Os atributos precisam bater com os do cookie original (path, sameSite,
// secure), senão o navegador entende que é outro cookie e o antigo continua
// gravado — o logout pareceria funcionar sem ter apagado nada.
function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    path: REFRESH_COOKIE_PATH,
    ...refreshCookieOptions,
  });
}

// O IP não chega ao service por acaso: o service é quem sabe se o login deu
// certo ou errado, então é lá que o evento de segurança precisa ser registrado
// — mas ele não enxerga `req`. Passar um contexto explícito mantém o log no
// ponto onde a decisão acontece, sem dar ao service acesso ao objeto HTTP.
function contextOf(req) {
  return { ip: req.ip };
}

async function register(req, res) {
  const user = await authService.register(req.body, contextOf(req));
  sendSuccess(res, user, 201);
}

async function login(req, res) {
  const { user, accessToken, refreshToken, refreshTokenExpiresAt } = await authService.login(
    req.body,
    contextOf(req),
  );
  setRefreshCookie(res, refreshToken, refreshTokenExpiresAt);
  sendSuccess(res, { user, accessToken });
}

async function refresh(req, res) {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];

  if (!rawToken) {
    throw new ApiError(401, 'Sessão inválida ou expirada');
  }

  const { accessToken, refreshToken, refreshTokenExpiresAt } = await authService.refresh(
    rawToken,
    contextOf(req),
  );
  setRefreshCookie(res, refreshToken, refreshTokenExpiresAt);
  sendSuccess(res, { accessToken });
}

async function logout(req, res) {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
  await authService.logout(rawToken);
  clearRefreshCookie(res);
  sendSuccess(res, null);
}

async function me(req, res) {
  const user = await authService.getMe(req.user.id);
  sendSuccess(res, user);
}

async function verifyEmail(req, res) {
  await authService.verifyEmail(req.body.token, contextOf(req));
  sendSuccess(res, null);
}

async function forgotPassword(req, res) {
  await authService.forgotPassword(req.body.email, contextOf(req));
  sendSuccess(res, { message: 'Se o e-mail existir, enviaremos instruções de recuperação.' });
}

async function resetPassword(req, res) {
  await authService.resetPassword(req.body, contextOf(req));
  sendSuccess(res, null);
}

module.exports = { register, login, refresh, logout, me, verifyEmail, forgotPassword, resetPassword };
