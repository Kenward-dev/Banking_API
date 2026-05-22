const fintechService = require('./fintech.service');
const { success } = require('../../utils/response');

const bootstrap = async (req, res, next) => {
  try {
    const fintech = await fintechService.bootstrapFintech();
    return success(res, {
      id: fintech.id,
      name: fintech.name,
      bankCode: fintech.bankCode,
      bankName: fintech.bankName,
    }, 'Gapuya Monie onboarded with NIBSS successfully');
  } catch (err) {
    next(err);
  }
};

const getStatus = async (req, res, next) => {
  try {
    const status = await fintechService.getFintechStatus();
    return success(res, status, 'Fintech status');
  } catch (err) {
    next(err);
  }
};

module.exports = { bootstrap, getStatus };
