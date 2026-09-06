const transactionService = require('../services/transaction.service');
const { sendSuccess } = require('../utils/response');

async function list(req, res) {
  const transactions = await transactionService.listTransactions(req.user.id, {
    status: req.query.status,
  });
  sendSuccess(res, transactions);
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
  const transaction = await transactionService.updateTransaction(req.params.id, req.user.id, req.body);
  sendSuccess(res, transaction);
}

async function remove(req, res) {
  await transactionService.deleteTransaction(req.params.id, req.user.id);
  sendSuccess(res, null);
}

module.exports = { list, getOne, create, update, remove };
