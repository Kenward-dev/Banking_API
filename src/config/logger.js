const pino = require('pino');
const config = require('./env');

const logger = pino({
  level: config.log.level,
  transport:
    config.app.env !== 'production'
      ? {
          target: 'pino-pretty',
          options: { colorize: true, translateTime: 'SYS:standard', ignore: 'pid,hostname' },
        }
      : undefined,
});

module.exports = logger;
