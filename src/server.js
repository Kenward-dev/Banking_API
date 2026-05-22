const app = require('./app');
const config = require('./config/env');
const logger = require('./config/logger');
const prisma = require('./database/prisma');

const PORT = config.app.port;

async function startServer() {
  try {
    // Verify DB connection
    await prisma.$connect();
    logger.info('Database connected successfully');

    const server = app.listen(PORT, () => {
      logger.info(
        {
          port: PORT,
          env: config.app.env,
          docs: `http://localhost:${PORT}/api/docs`,
          health: `http://localhost:${PORT}/health`,
        },
        `Gapuya Monie API running`
      );
    });

    // Graceful shutdown
    const shutdown = async (signal) => {
      logger.info({ signal }, 'Shutdown signal received');
      server.close(async () => {
        await prisma.$disconnect();
        logger.info('Server closed gracefully');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    // Unhandled rejections
    process.on('unhandledRejection', (reason) => {
      logger.error({ reason }, 'Unhandled promise rejection');
    });

    process.on('uncaughtException', (err) => {
      logger.error({ err }, 'Uncaught exception');
      process.exit(1);
    });
  } catch (err) {
    logger.error({ err }, 'Failed to start server');
    process.exit(1);
  }
}

startServer();
