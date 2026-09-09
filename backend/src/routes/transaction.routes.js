const { Router } = require('express');
const transactionController = require('../controllers/transaction.controller');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const { apiLimiter, writeLimiter } = require('../middlewares/rateLimit');
const {
  createTransactionSchema,
  updateTransactionSchema,
  listTransactionsQuerySchema,
} = require('../schemas/transaction.schema');
const { idParamSchema } = require('../schemas/param.schema');

const router = Router();

router.use(authenticate, apiLimiter);

router.get('/', validate(listTransactionsQuerySchema, 'query'), transactionController.list);
router.get('/:id', validate(idParamSchema, 'params'), transactionController.getOne);
router.post('/', writeLimiter, validate(createTransactionSchema), transactionController.create);
router.patch(
  '/:id',
  validate(idParamSchema, 'params'),
  writeLimiter,
  validate(updateTransactionSchema),
  transactionController.update,
);
router.delete('/:id', validate(idParamSchema, 'params'), writeLimiter, transactionController.remove);

module.exports = router;
