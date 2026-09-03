const transferService = require('../services/transfer.service');
const { sendSuccess } = require('../utils/response');

async function getOne(req, res) {
  const transfer = await transferService.getTransfer(req.params.transferId, req.user.id);
  sendSuccess(res, transfer);
}

async function create(req, res) {
  const transfer = await transferService.createTransfer(req.user.id, req.body);
  sendSuccess(res, transfer, 201);
}

async function update(req, res) {
  const transfer = await transferService.updateTransfer(
    req.params.transferId,
    req.user.id,
    req.body,
  );
  sendSuccess(res, transfer);
}

async function remove(req, res) {
  await transferService.deleteTransfer(req.params.transferId, req.user.id);
  sendSuccess(res, null);
}

module.exports = { getOne, create, update, remove };
