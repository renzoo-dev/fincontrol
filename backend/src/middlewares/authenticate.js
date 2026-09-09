const jwt = require('jsonwebtoken');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new ApiError(401, 'Não autenticado'));
  }

  const accessToken = authHeader.slice('Bearer '.length);

  try {
    const payload = jwt.verify(accessToken, env.JWT_ACCESS_SECRET);
    req.user = { id: payload.sub };
    next();
  } catch {
    next(new ApiError(401, 'Token inválido ou expirado'));
  }
}

module.exports = authenticate;
