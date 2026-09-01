const { Router } = require('express');
const accountController = require('../controllers/account.controller');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const { createAccountSchema, updateAccountSchema } = require('../schemas/account.schema');

const router = Router();

router.use(authenticate);

router.get('/', accountController.list);
router.get('/:id', accountController.getOne);
router.post('/', validate(createAccountSchema), accountController.create);
router.patch('/:id', validate(updateAccountSchema), accountController.update);
router.delete('/:id', accountController.deactivate);

module.exports = router;
