const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const config = require('./config/env');
const { requestLogger } = require('./middleware/requestLogger');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const { setupSwagger } = require('./docs/swagger');

// Route imports
const authRoutes = require('./modules/auth/auth.routes');
const fintechRoutes = require('./modules/fintech/fintech.routes');
const customersRoutes = require('./modules/customers/customers.routes');
const accountsRoutes = require('./modules/accounts/accounts.routes');
const transfersRoutes = require('./modules/transfers/transfers.routes');

const app = express();

//  Security middleware 
app.use(
  helmet({
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: false, // relax for Swagger UI
  })
);

app.use(
  cors({
    origin: config.app.env === 'production' ? ['https://gapuyamonie.com'] : '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

//  Rate limiting 
const limiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests. Please slow down.',
    code: 'RATE_LIMIT_EXCEEDED',
  },
});
app.use('/api', limiter);

// Stricter limit on auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: {
    success: false,
    message: 'Too many authentication attempts. Try again in 15 minutes.',
    code: 'AUTH_RATE_LIMIT',
  },
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

//  Body parsing 
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

//  Request logging ─
app.use(requestLogger);

//  Health check (no auth, no rate limit) 
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Gapuya Monie API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

//  API documentation ─
setupSwagger(app);

//  Routes 
app.use('/api/auth', authRoutes);
app.use('/api/system', fintechRoutes);
app.use('/api/customers', customersRoutes);
app.use('/api/accounts', accountsRoutes);
app.use('/api/transfers', transfersRoutes);

//  404 and error handling 
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
