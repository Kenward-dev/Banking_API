const logger = require('../config/logger');
const prisma = require('../database/prisma');

const SENSITIVE_FIELDS = ['password', 'apiSecret', 'token', 'refreshToken', 'bvn', 'nin'];

const redactSensitive = (obj) => {
  if (!obj || typeof obj !== 'object') return obj;
  const redacted = { ...obj };
  for (const key of SENSITIVE_FIELDS) {
    if (key in redacted) {
      redacted[key] = '[REDACTED]';
    }
  }
  return redacted;
};

const requestLogger = async (req, res, next) => {
  const start = Date.now();
  const { method, url, ip } = req;

  res.on('finish', async () => {
    const duration = Date.now() - start;
    const statusCode = res.statusCode;

    logger.info(
      { method, url, statusCode, duration: `${duration}ms`, ip },
      'HTTP Request'
    );

    // Async DB log — don't await, never block the response
    prisma.apiLog
      .create({
        data: {
          method,
          path: url,
          statusCode,
          duration,
          requestBody: redactSensitive(req.body) || null,
          ipAddress: ip,
        },
      })
      .catch((err) => logger.error({ err }, 'Failed to write ApiLog'));
  });

  next();
};

module.exports = { requestLogger };
