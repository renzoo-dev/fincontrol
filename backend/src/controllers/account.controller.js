const accountService = require('../services/account.service');
const { sendSuccess } = require('../utils/response');

async function list(req, res) {
  const accounts = await accountService.listAccounts(req.user.id);
  sendSuccess(res, accounts);
}

async function getOne(req, res) {
  const account = await accountService.getAccount(req.params.id, req.user.id);
  sendSuccess(res, account);
}

async function create(req, res) {
  const account = await accountService.createAccount(req.user.id, req.body);
  sendSuccess(res, account, 201);
}

async function update(req, res) {
  const account = await accountService.updateAccount(req.params.id, req.user.id, req.body);
  sendSuccess(res, account);
}

async function deactivate(req, res) {
  await accountService.deactivateAccount(req.params.id, req.user.id);
  sendSuccess(res, null);
}

module.exports = { list, getOne, create, update, deactivate };
