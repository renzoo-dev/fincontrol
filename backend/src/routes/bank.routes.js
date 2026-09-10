const { Router } = require('express');
const bankController = require('../controllers/bank.controller');
const authenticate = require('../middlewares/authenticate');
const { apiLimiter } = require('../middlewares/rateLimit');

const router = Router();

// Autenticada como todas as demais: a lista não é segredo, mas manter uma rota
// aberta a mais amplia a superfície exposta sem nenhum ganho — só quem já está
// dentro do app precisa dela. O apiLimiter vem DEPOIS do authenticate para a
// chave do limitador ser o usuário, não o IP (ver middlewares/rateLimit.js).
router.use(authenticate, apiLimiter);

router.get('/', bankController.list);

module.exports = router;
