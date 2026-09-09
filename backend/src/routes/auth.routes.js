const { Router } = require('express');
const authController = require('../controllers/auth.controller');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const {
  loginLimiter,
  registerLimiter,
  passwordResetLimiter,
  tokenLimiter,
  refreshLimiter,
  logoutLimiter,
  apiLimiter,
} = require('../middlewares/rateLimit');
const {
  registerSchema,
  loginSchema,
  verifyEmailSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} = require('../schemas/auth.schema');

const router = Router();

// Os limitadores vêm ANTES do validate de propósito: uma enxurrada de payloads
// malformados contra /login também é abuso, e precisa ser contada. Se o
// validate viesse primeiro, bastaria mandar corpo inválido para nunca tocar o
// contador. Ver middlewares/rateLimit.js.
router.post('/register', registerLimiter, validate(registerSchema), authController.register);
router.post('/login', loginLimiter, validate(loginSchema), authController.login);
router.post('/logout', logoutLimiter, authController.logout);
router.post('/refresh', refreshLimiter, authController.refresh);
router.get('/me', authenticate, apiLimiter, authController.me);
router.post(
  '/verify-email',
  tokenLimiter,
  validate(verifyEmailSchema),
  authController.verifyEmail,
);
router.post(
  '/forgot-password',
  passwordResetLimiter,
  validate(forgotPasswordSchema),
  authController.forgotPassword,
);
router.post(
  '/reset-password',
  tokenLimiter,
  validate(resetPasswordSchema),
  authController.resetPassword,
);

module.exports = router;
