const { v4: uuidv4 } = require('uuid');

/**
 * Generate a unique transaction reference
 * Format: GMN-{timestamp}-{random}
 */
const generateTransactionRef = () => {
  const timestamp = Date.now();
  const random = uuidv4().replace(/-/g, '').substring(0, 8).toUpperCase();
  return `GMN-${timestamp}-${random}`;
};

/**
 * Parse pagination query params with safe defaults
 */
const parsePagination = (query) => {
  const page = Math.max(1, parseInt(query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit) || 20));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

/**
 * Build pagination meta object
 */
const buildPaginationMeta = (total, page, limit) => {
  return {
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
    hasNext: page * limit < total,
    hasPrev: page > 1,
  };
};

/**
 * Sanitize customer output — strip sensitive fields
 */
const sanitizeCustomer = (customer) => {
  const { password, refreshToken, ...safe } = customer;
  return safe;
};

/**
 * Mask account number for display: show only last 4 digits
 */
const maskAccountNumber = (accountNumber) => {
  if (!accountNumber || accountNumber.length < 4) return accountNumber;
  return '*'.repeat(accountNumber.length - 4) + accountNumber.slice(-4);
};

module.exports = {
  generateTransactionRef,
  parsePagination,
  buildPaginationMeta,
  sanitizeCustomer,
  maskAccountNumber,
};
