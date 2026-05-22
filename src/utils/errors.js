class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

class ValidationError extends AppError {
  constructor(message, errors = []) {
    super(message, 400, 'VALIDATION_ERROR');
    this.errors = errors;
  }
}

class AuthenticationError extends AppError {
  constructor(message = 'Authentication failed') {
    super(message, 401, 'AUTHENTICATION_ERROR');
  }
}

class AuthorizationError extends AppError {
  constructor(message = 'Access denied') {
    super(message, 403, 'AUTHORIZATION_ERROR');
  }
}

class NotFoundError extends AppError {
  constructor(resource = 'Resource') {
    super(`${resource} not found`, 404, 'NOT_FOUND');
  }
}

class ConflictError extends AppError {
  constructor(message) {
    super(message, 409, 'CONFLICT');
  }
}

class InsufficientFundsError extends AppError {
  constructor() {
    super('Insufficient funds for this transaction', 422, 'INSUFFICIENT_FUNDS');
  }
}

class NibssError extends AppError {
  constructor(message, nibssCode = null) {
    super(message, 502, 'NIBSS_ERROR');
    this.nibssCode = nibssCode;
  }
}

class NibssTokenExpiredError extends AppError {
  constructor() {
    super('NIBSS token expired. Please re-authenticate.', 401, 'NIBSS_TOKEN_EXPIRED');
  }
}

module.exports = {
  AppError,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ConflictError,
  InsufficientFundsError,
  NibssError,
  NibssTokenExpiredError,
};
