const { Router } = require('express');
const accountController = require('../controllers/account.controller');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const { apiLimiter, writeLimiter } = require('../middlewares/rateLimit');
const { createAccountSchema, updateAccountSchema } = require('../schemas/account.schema');
const { idParamSchema } = require('../schemas/param.schema');

const router = Router();

// O apiLimiter vem DEPOIS do authenticate, sempre: é isso que faz a chave do
// limitador ser o usuário e não o IP. Invertido, usuários atrás do mesmo NAT
// dividiriam a mesma cota. Ver middlewares/rateLimit.js.
router.use(authenticate, apiLimiter);

// A validação do `:id` vem antes do writeLimiter de propósito: uma requisição
// malformada é rejeitada sem gastar a cota de escrita de quem a enviou (o
// volume já é limitado pelo apiLimiter acima).
router.get('/', accountController.list);
router.get('/:id', validate(idParamSchema, 'params'), accountController.getOne);
router.post('/', writeLimiter, validate(createAccountSchema), accountController.create);
router.patch(
  '/:id',
  validate(idParamSchema, 'params'),
  writeLimiter,
  validate(updateAccountSchema),
  accountController.update,
);
router.delete(
  '/:id',
  validate(idParamSchema, 'params'),
  writeLimiter,
  accountController.deactivate,
);

module.exports = router;
