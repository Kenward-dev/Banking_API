const prisma = require('../../database/prisma');
const nibssClient = require('../nibss/nibssClient');
const logger = require('../../config/logger');
const config = require('../../config/env');
const { ConflictError, NotFoundError, AppError } = require('../../utils/errors');

class FintechService {
  /**
   * Bootstrap the NIBSS fintech onboarding and store credentials.
   * Called once during initial setup — idempotent if fintech already exists.
   */
  async bootstrapFintech() {
    const { fintechName, fintechEmail } = config.nibss;

    // Check if already onboarded
    const existing = await prisma.fintech.findUnique({ where: { email: fintechEmail } });
    if (existing && existing.apiKey) {
      logger.info({ fintechId: existing.id }, 'Fintech already onboarded');
      return existing;
    }

    // Step 1: Onboard with NIBSS
    logger.info('Onboarding fintech with NIBSS...');
    let nibssData;
    try {
      nibssData = await nibssClient.onboardFintech(fintechName, fintechEmail);
    } catch (err) {
      throw new AppError(`NIBSS onboarding failed: ${err.message}`, 502, 'NIBSS_ONBOARD_FAILED');
    }

    const { apiKey, apiSecret, bankCode, bankName } = nibssData;

    // Step 2: Get initial token
    logger.info('Authenticating with NIBSS...');
    let authData;
    try {
      authData = await nibssClient.authenticate(apiKey, apiSecret);
    } catch (err) {
      throw new AppError(`NIBSS authentication failed: ${err.message}`, 502, 'NIBSS_AUTH_FAILED');
    }

    const { token, expiresIn } = authData;
    const expiryMs = expiresIn ? expiresIn * 1000 : 23 * 60 * 60 * 1000;
    const tokenExpiresAt = new Date(Date.now() + expiryMs);

    // Step 3: Upsert into DB
    const fintech = await prisma.fintech.upsert({
      where: { email: fintechEmail },
      create: {
        name: fintechName,
        email: fintechEmail,
        apiKey,
        apiSecret,
        bankCode,
        bankName,
        nibssToken: token,
        tokenExpiresAt,
      },
      update: {
        apiKey,
        apiSecret,
        bankCode,
        bankName,
        nibssToken: token,
        tokenExpiresAt,
      },
    });

    logger.info({ fintechId: fintech.id, bankCode: fintech.bankCode }, 'Fintech onboarded successfully');
    return fintech;
  }

  /**
   * Get the active fintech (Gapuya Monie has a single fintech identity)
   */
  async getActiveFintechId() {
    const fintech = await prisma.fintech.findFirst({
      where: { email: config.nibss.fintechEmail },
      select: { id: true },
    });
    if (!fintech) {
      throw new AppError('System not initialized. Run bootstrap first.', 503, 'NOT_INITIALIZED');
    }
    return fintech.id;
  }

  async getFintechById(id) {
    const fintech = await prisma.fintech.findUnique({ where: { id } });
    if (!fintech) throw new NotFoundError('Fintech');
    return fintech;
  }

  async getFintechStatus() {
    const fintech = await prisma.fintech.findFirst({
      where: { email: config.nibss.fintechEmail },
      select: {
        id: true,
        name: true,
        email: true,
        bankCode: true,
        bankName: true,
        tokenExpiresAt: true,
        createdAt: true,
      },
    });

    if (!fintech) return { initialized: false };

    return {
      initialized: true,
      ...fintech,
      tokenValid: fintech.tokenExpiresAt && fintech.tokenExpiresAt > new Date(),
    };
  }
}

module.exports = new FintechService();
