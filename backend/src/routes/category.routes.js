const { Router } = require('express');
const categoryController = require('../controllers/category.controller');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const { apiLimiter } = require('../middlewares/rateLimit');
const { listCategoriesQuerySchema } = require('../schemas/category.schema');

const router = Router();

router.use(authenticate, apiLimiter);

router.get('/', validate(listCategoriesQuerySchema, 'query'), categoryController.list);

module.exports = router;
