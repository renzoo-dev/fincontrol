const categoryService = require('../services/category.service');
const { sendSuccess } = require('../utils/response');

async function list(req, res) {
  const categories = await categoryService.listCategories(req.validatedQuery.type);
  sendSuccess(res, categories);
}

module.exports = { list };
