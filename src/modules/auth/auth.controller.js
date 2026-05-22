const authService = require('./auth.service');
const { success, created } = require('../../utils/response');

const register = async (req, res, next) => {
  try {
    const result = await authService.register(req.body);
    return created(res, result, 'Registration successful');
  } catch (err) {
    next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const result = await authService.login(req.body);
    return success(res, result, 'Login successful');
  } catch (err) {
    next(err);
  }
};

const refreshTokens = async (req, res, next) => {
  try {
    const result = await authService.refreshTokens(req.body);
    return success(res, result, 'Tokens refreshed');
  } catch (err) {
    next(err);
  }
};

const logout = async (req, res, next) => {
  try {
    await authService.logout(req.customer.id);
    return success(res, null, 'Logged out successfully');
  } catch (err) {
    next(err);
  }
};

const getProfile = async (req, res, next) => {
  try {
    const customer = await authService.getProfile(req.customer.id);
    return success(res, customer, 'Profile retrieved');
  } catch (err) {
    next(err);
  }
};

module.exports = { register, login, refreshTokens, logout, getProfile };
