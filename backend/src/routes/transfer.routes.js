const { Router } = require('express');
const transferController = require('../controllers/transfer.controller');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const { apiLimiter, writeLimiter } = require('../middlewares/rateLimit');
const { createTransferSchema, updateTransferSchema } = require('../schemas/transfer.schema');
const { transferIdParamSchema } = require('../schemas/param.schema');

const router = Router();

router.use(authenticate, apiLimiter);

router.get(
  '/:transferId',
  validate(transferIdParamSchema, 'params'),
  transferController.getOne,
);
router.post('/', writeLimiter, validate(createTransferSchema), transferController.create);
router.patch(
  '/:transferId',
  validate(transferIdParamSchema, 'params'),
  writeLimiter,
  validate(updateTransferSchema),
  transferController.update,
);
router.delete(
  '/:transferId',
  validate(transferIdParamSchema, 'params'),
  writeLimiter,
  transferController.remove,
);

module.exports = router;
