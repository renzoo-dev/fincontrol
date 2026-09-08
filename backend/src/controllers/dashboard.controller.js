const dashboardService = require('../services/dashboard.service');
const { sendSuccess } = require('../utils/response');

async function summary(req, res) {
  const data = await dashboardService.getSummary(req.user.id);
  sendSuccess(res, data);
}

module.exports = { summary };
