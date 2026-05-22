const logger = require('../config/logger');
const { AppError } = require('../utils/errors');
const { error: errorResponse } = require('../utils/response');

/**
 * Handle Zod validation errors
 */
const formatZodErrors = (zodError) => {
  return zodError.errors.map((e) => ({
    field: e.path.join('.'),
    message: e.message,
  }));
};

/**
 * Handle Prisma known request errors
 */
const handlePrismaError = (err) => {
  switch (err.code) {
    case 'P2002':
      // Unique constraint violation
      const field = err.meta?.target?.[0] || 'field';
      return new AppError(`${field} already exists`, 409, 'CONFLICT');
    case 'P2025':
      return new AppError('Record not found', 404, 'NOT_FOUND');
    case 'P2003':
      return new AppError('Related record not found', 400, 'BAD_REQUEST');
    default:
      logger.error({ prismaCode: err.code, message: err.message }, 'Unhandled Prisma error');
      return new AppError('Database error occurred', 500, 'DATABASE_ERROR');
  }
};

const errorHandler = (err, req, res, next) => {
  let appError;

  // Handle Zod validation errors
  if (err.name === 'ZodError') {
    const errors = formatZodErrors(err);
    return errorResponse(res, 'Validation failed', 400, 'VALIDATION_ERROR', errors);
  }

  // Handle Prisma errors
  if (err.constructor?.name?.startsWith('Prisma')) {
    appError = handlePrismaError(err);
  } else if (err instanceof AppError) {
    appError = err;
  } else {
    // Unknown/unhandled errors
    logger.error(
      { message: err.message, stack: err.stack, url: req.url, method: req.method },
      'Unhandled error'
    );
    appError = new AppError('An unexpected error occurred', 500, 'INTERNAL_ERROR');
  }

  // Log operational errors at warn level, programming errors at error
  if (appError.isOperational) {
    logger.warn(
      { code: appError.code, statusCode: appError.statusCode, message: appError.message, url: req.url },
      'Operational error'
    );
  } else {
    logger.error({ message: appError.message, stack: err.stack }, 'Programming error');
  }

  // Never expose stack traces in production
  const responseData = {
    success: false,
    message: appError.message,
    code: appError.code,
  };

  if (appError.errors) {
    responseData.errors = appError.errors;
  }

  return res.status(appError.statusCode).json(responseData);
};

/**
 * 404 handler — must be registered after all routes
 */
const notFoundHandler = (req, res) => {
  return errorResponse(res, `Route ${req.method} ${req.url} not found`, 404, 'NOT_FOUND');
};

module.exports = { errorHandler, notFoundHandler };
