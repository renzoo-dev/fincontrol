const env = require('../config/env');
const authService = require('../services/auth.service');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/response');

const REFRESH_COOKIE_NAME = 'refreshToken';
const REFRESH_COOKIE_PATH = '/auth';

// sameSite='lax' nos DOIS ambientes; só `secure` varia (Sprint 16).
//
// Isto revisa a decisão da Sprint 12, que usava 'none' em produção. Na época o
// frontend ficaria em *.vercel.app e a API em *.up.railway.app — sites
// diferentes para o navegador, onde 'lax' não enviaria o cookie e a sessão
// morreria a cada reload. Com domínio próprio, os dois passaram a ser
// fincontrol.rossosoftware.com e fincontrol-api.rossosoftware.com: mesmo domínio
// registrável (mesmo eTLD+1), portanto MESMO SITE, e 'lax' volta a funcionar.
//
// O ganho é concreto: 'lax' devolve a proteção CSRF implícita do
// POST /auth/refresh que a Sprint 12 registrou ter aberto mão, e deixa de
// depender de cookie de terceiros — que Safari e Brave bloqueiam por padrão.
//
// ATENÇÃO AO MUDAR DE DOMÍNIO: este valor depende de frontend e API
// compartilharem o eTLD+1. Se um dos dois sair do rossosoftware.com, 'lax' para
// de enviar o cookie e a sessão morre no reload, sem erro visível. Não é
// configurável por variável de ambiente de propósito — seria complexidade
// antecipada para um cenário que não existe (docs/05-decisoes-tecnicas.md).
//
// Nada disso dispensa CORS: fincontrol. e fincontrol-api. são o mesmo SITE e
// origens DIFERENTES.
// `cors({ credentials: true })` em app.js e `credentials: 'include'` em
// frontend/src/lib/api.js continuam necessários.
//
// `secure` continua variando: em desenvolvimento não há https em localhost.
const refreshCookieOptions = { sameSite: 'lax', secure: env.isProduction };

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

module.exports = {
  register,
  login,
  refresh,
  logout,
  me,
  verifyEmail,
  forgotPassword,
  resetPassword,
};
