const transferService = require('./transfers.service');
const { success, created } = require('../../utils/response');

const initiateTransfer = async (req, res, next) => {
  try {
    const result = await transferService.initiateTransfer(req.customer.id, req.body);
    return created(res, result, 'Transfer completed successfully');
  } catch (err) {
    next(err);
  }
};

const queryStatus = async (req, res, next) => {
  try {
    const result = await transferService.queryTransactionStatus(
      req.customer.id,
      req.params.reference
    );
    return success(res, result, 'Transaction status retrieved');
  } catch (err) {
    next(err);
  }
};

module.exports = { initiateTransfer, queryStatus };
