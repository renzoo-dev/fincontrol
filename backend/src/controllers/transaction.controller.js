const transactionService = require('../services/transaction.service');
const { sendSuccess } = require('../utils/response');

// `req.validatedQuery`, não `req.query`: no Express 5 o segundo é getter sem
// setter, então o valor já coagido pelo Zod (page/limit como número, from/to
// como Date) não chega por ali. Ver middlewares/validate.js.
async function list(req, res) {
  const { transactions, meta } = await transactionService.listTransactions(
    req.user.id,
    req.validatedQuery,
  );
  sendSuccess(res, transactions, 200, meta);
}

async function getOne(req, res) {
  const transaction = await transactionService.getTransaction(req.params.id, req.user.id);
  sendSuccess(res, transaction);
}

async function create(req, res) {
  const transaction = await transactionService.createTransaction(req.user.id, req.body);
  sendSuccess(res, transaction, 201);
}

async function update(req, res) {
  const transaction = await transactionService.updateTransaction(
    req.params.id,
    req.user.id,
    req.body,
  );
  sendSuccess(res, transaction);
}

async function remove(req, res) {
  await transactionService.deleteTransaction(req.params.id, req.user.id);
  sendSuccess(res, null);
}

module.exports = { list, getOne, create, update, remove };
