const accountService = require('./accounts.service');
const { success, paginated } = require('../../utils/response');

const getMyAccount = async (req, res, next) => {
  try {
    const account = await accountService.getMyAccount(req.customer.id);
    return success(res, account, 'Account retrieved');
  } catch (err) {
    next(err);
  }
};

const getBalance = async (req, res, next) => {
  try {
    const balance = await accountService.getBalance(req.customer.id);
    return success(res, balance, 'Balance retrieved');
  } catch (err) {
    next(err);
  }
};

const nameEnquiry = async (req, res, next) => {
  try {
    const result = await accountService.nameEnquiry(req.customer.id, req.params.accountNumber);
    return success(res, result, 'Name enquiry successful');
  } catch (err) {
    next(err);
  }
};

const getTransactionHistory = async (req, res, next) => {
  try {
    const { transactions, meta } = await accountService.getTransactionHistory(
      req.customer.id,
      req.query
    );
    return paginated(res, transactions, meta, 'Transaction history retrieved');
  } catch (err) {
    next(err);
  }
};

module.exports = { getMyAccount, getBalance, nameEnquiry, getTransactionHistory };
