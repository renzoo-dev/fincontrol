const { Router } = require('express');
const dashboardController = require('../controllers/dashboard.controller');
const authenticate = require('../middlewares/authenticate');
const { apiLimiter } = require('../middlewares/rateLimit');

const router = Router();

router.use(authenticate, apiLimiter);

// Sem validate: a rota não recebe corpo, params nem query. O período é o mês
// corrente, calculado no servidor (docs/05-decisoes-tecnicas.md, Sprint 10).
router.get('/summary', dashboardController.summary);

module.exports = router;
