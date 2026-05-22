require('dotenv').config();

const config = {
  app: {
    env: process.env.NODE_ENV || 'development',
    port: parseInt(process.env.PORT) || 3000,
    name: process.env.APP_NAME || 'GapuyaMonie',
  },
  db: {
    url: process.env.DATABASE_URL,
  },
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'fallback_access_secret_change_in_prod_min32chars',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'fallback_refresh_secret_change_in_prod_min32chars',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },
  nibss: {
    baseUrl: process.env.NIBSS_BASE_URL || 'https://nibssbyphoenix.onrender.com',
    fintechName: process.env.NIBSS_FINTECH_NAME || 'Gapuya Monie',
    fintechEmail: process.env.NIBSS_FINTECH_EMAIL || 'admin@gapuyamonie.com',
  },
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max: parseInt(process.env.RATE_LIMIT_MAX) || 100,
  },
  log: {
    level: process.env.LOG_LEVEL || 'info',
  },
};

module.exports = config;
