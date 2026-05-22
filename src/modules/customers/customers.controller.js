const customerService = require('./customers.service');
const { success, created } = require('../../utils/response');

const submitKyc = async (req, res, next) => {
  try {
    const result = await customerService.submitKyc(req.customer.id, req.body);
    return success(res, result, 'KYC submitted successfully');
  } catch (err) {
    next(err);
  }
};

const createAccount = async (req, res, next) => {
  try {
    const result = await customerService.createAccount(req.customer.id);
    return created(res, result, 'Account created successfully');
  } catch (err) {
    next(err);
  }
};

module.exports = { submitKyc, createAccount };
