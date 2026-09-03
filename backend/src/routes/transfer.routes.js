const { Router } = require('express');
const transferController = require('../controllers/transfer.controller');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const { createTransferSchema, updateTransferSchema } = require('../schemas/transfer.schema');

const router = Router();

router.use(authenticate);

router.get('/:transferId', transferController.getOne);
router.post('/', validate(createTransferSchema), transferController.create);
router.patch('/:transferId', validate(updateTransferSchema), transferController.update);
router.delete('/:transferId', transferController.remove);

module.exports = router;
