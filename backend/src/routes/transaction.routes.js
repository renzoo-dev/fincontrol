const { Router } = require('express');
const transactionController = require('../controllers/transaction.controller');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const {
  createTransactionSchema,
  updateTransactionSchema,
  listTransactionsQuerySchema,
} = require('../schemas/transaction.schema');

const router = Router();

router.use(authenticate);

router.get('/', validate(listTransactionsQuerySchema, 'query'), transactionController.list);
router.get('/:id', transactionController.getOne);
router.post('/', validate(createTransactionSchema), transactionController.create);
router.patch('/:id', validate(updateTransactionSchema), transactionController.update);
router.delete('/:id', transactionController.remove);

module.exports = router;
