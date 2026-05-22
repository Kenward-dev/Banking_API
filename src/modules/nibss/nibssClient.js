const axios = require('axios');
const config = require('../../config/env');
const logger = require('../../config/logger');
const prisma = require('../../database/prisma');
const { NibssError, NibssTokenExpiredError } = require('../../utils/errors');

class NibssClient {
  constructor() {
    this.baseUrl = config.nibss.baseUrl;
    this.maxRetries = 2;
    this.timeout = 30000; // 30s — NIBSS sandbox can be slow

    this.http = axios.create({
      baseURL: this.baseUrl,
      timeout: this.timeout,
      headers: { 'Content-Type': 'application/json' },
    });

    this._setupInterceptors();
  }

  _setupInterceptors() {
    // Log every outbound NIBSS request
    this.http.interceptors.request.use(
      (reqConfig) => {
        logger.debug(
          { method: reqConfig.method?.toUpperCase(), url: reqConfig.url },
          'NIBSS Request'
        );
        return reqConfig;
      },
      (err) => Promise.reject(err)
    );

    // Normalize responses and errors
    this.http.interceptors.response.use(
      (response) => {
        logger.debug(
          { status: response.status, url: response.config.url },
          'NIBSS Response'
        );
        return response;
      },
      (err) => {
        const status = err.response?.status;
        const nibssMsg =
          err.response?.data?.message ||
          err.response?.data?.error ||
          err.message ||
          'NIBSS request failed';

        logger.error(
          { status, url: err.config?.url, message: nibssMsg },
          'NIBSS Error Response'
        );

        if (status === 401) {
          throw new NibssTokenExpiredError();
        }

        if (err.code === 'ECONNABORTED') {
          throw new NibssError('NIBSS request timed out. Please retry.', 'TIMEOUT');
        }

        throw new NibssError(nibssMsg, err.response?.data?.code || null);
      }
    );
  }


  async getValidToken(fintechId) {
    const fintech = await prisma.fintech.findUnique({ where: { id: fintechId } });
    if (!fintech) throw new NibssError('Fintech not found');

    const now = new Date();
    const isExpired = !fintech.nibssToken || !fintech.tokenExpiresAt || fintech.tokenExpiresAt <= now;

    if (!isExpired) {
      return fintech.nibssToken;
    }

    // Token expired — refresh
    logger.info({ fintechId }, 'NIBSS token expired, refreshing...');
    return this.refreshToken(fintech);
  }

  /**
   * Refresh NIBSS JWT by calling /api/auth/token
   */
  async refreshToken(fintech) {
    if (!fintech.apiKey || !fintech.apiSecret) {
      throw new NibssError('Fintech credentials not configured. Complete onboarding first.');
    }

    const response = await this.http.post('/api/auth/token', {
      apiKey: fintech.apiKey,
      apiSecret: fintech.apiSecret,
    });

    const { token, expiresIn } = response.data;

    // NIBSS tokens typically expire in 24h; default to 23h to be safe
    const expiryMs = expiresIn ? expiresIn * 1000 : 23 * 60 * 60 * 1000;
    const tokenExpiresAt = new Date(Date.now() + expiryMs);

    await prisma.fintech.update({
      where: { id: fintech.id },
      data: { nibssToken: token, tokenExpiresAt },
    });

    logger.info({ fintechId: fintech.id }, 'NIBSS token refreshed');
    return token;
  }

  async request(fintechId, method, path, data = null, retryCount = 0) {
    const token = await this.getValidToken(fintechId);

    try {
      const response = await this.http.request({
        method,
        url: path,
        data: data || undefined,
        headers: { Authorization: `Bearer ${token}` },
      });
      return response.data;
    } catch (err) {
      if (err instanceof NibssTokenExpiredError && retryCount < this.maxRetries) {
        // Force token refresh and retry once
        const fintech = await prisma.fintech.findUnique({ where: { id: fintechId } });
        await this.refreshToken(fintech);
        return this.request(fintechId, method, path, data, retryCount + 1);
      }
      throw err;
    }
  }

  //  Fintech Onboarding 

    async onboardFintech(name, email) {
    try {
      const response = await this.http.post('/api/fintech/onboard', { name, email });
      return response.data;
    } catch (err) {
      if (err.response?.status === 400 && err.response?.data?.apiKey) {
        return err.response.data;
      }
      throw err;
    }
  }

  async authenticate(apiKey, apiSecret) {
    const response = await this.http.post('/api/auth/token', { apiKey, apiSecret });
    return response.data;
  }

  //  BVN / NIN 

  async createBvn(fintechId, bvnData) {
    return this.request(fintechId, 'POST', '/api/insertBvn', bvnData);
  }

  async createNin(fintechId, ninData) {
    return this.request(fintechId, 'POST', '/api/insertNin', ninData);
  }

  async validateBvn(fintechId, bvnData) {
    return this.request(fintechId, 'POST', '/api/validateBvn', bvnData);
  }

  async validateNin(fintechId, ninData) {
    return this.request(fintechId, 'POST', '/api/validateNin', ninData);
  }

  //  Accounts 

  async createAccount(fintechId, payload) {
    return this.request(fintechId, 'POST', '/api/account/create', payload);
  }

  async getNameEnquiry(fintechId, accountNumber) {
    return this.request(fintechId, 'GET', `/api/account/name-enquiry/${accountNumber}`);
  }

  async getAccountBalance(fintechId, accountNumber) {
    return this.request(fintechId, 'GET', `/api/account/balance/${accountNumber}`);
  }

  //  Transfers 

  async transfer(fintechId, payload) {
    return this.request(fintechId, 'POST', '/api/transfer', payload);
  }

  //  Transactions 

  async getTransactionStatus(fintechId, transactionId) {
    return this.request(fintechId, 'GET', `/api/transaction/${transactionId}`);
  }
}

// Export singleton
module.exports = new NibssClient();
