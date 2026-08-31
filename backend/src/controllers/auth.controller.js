const authService = require('../services/auth.service');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/response');

const REFRESH_COOKIE_NAME = 'refreshToken';
const REFRESH_COOKIE_PATH = '/auth';

function setRefreshCookie(res, refreshToken, expiresAt) {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: REFRESH_COOKIE_PATH,
    expires: expiresAt,
  });
}

function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE_NAME, { path: REFRESH_COOKIE_PATH });
}

async function register(req, res) {
  const user = await authService.register(req.body);
  sendSuccess(res, user, 201);
}

async function login(req, res) {
  const { user, accessToken, refreshToken, refreshTokenExpiresAt } = await authService.login(req.body);
  setRefreshCookie(res, refreshToken, refreshTokenExpiresAt);
  sendSuccess(res, { user, accessToken });
}

async function refresh(req, res) {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];

  if (!rawToken) {
    throw new ApiError(401, 'Sessão inválida ou expirada');
  }

  const { accessToken, refreshToken, refreshTokenExpiresAt } = await authService.refresh(rawToken);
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
  await authService.verifyEmail(req.body.token);
  sendSuccess(res, null);
}

async function forgotPassword(req, res) {
  await authService.forgotPassword(req.body.email);
  sendSuccess(res, { message: 'Se o e-mail existir, enviaremos instruções de recuperação.' });
}

async function resetPassword(req, res) {
  await authService.resetPassword(req.body);
  sendSuccess(res, null);
}

module.exports = { register, login, refresh, logout, me, verifyEmail, forgotPassword, resetPassword };
