const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/response');
const healthService = require('../services/health.service');

async function getHealth(req, res, next) {
  try {
    const health = await healthService.checkHealth();
    sendSuccess(res, health);
  } catch {
    next(new ApiError(503, 'Banco de dados indisponível'));
  }
}

module.exports = { getHealth };
