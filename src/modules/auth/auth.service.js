const bcrypt = require('bcrypt');
const prisma = require('../../database/prisma');
const { generateTokenPair, verifyRefreshToken } = require('../../utils/jwt');
const { sanitizeCustomer } = require('../../utils/helpers');
const fintechService = require('../fintech/fintech.service');
const {
  ConflictError,
  AuthenticationError,
  NotFoundError,
} = require('../../utils/errors');

const SALT_ROUNDS = 12;

class AuthService {
  async register(dto) {
    const { firstName, lastName, email, phone, dob, password } = dto;

    // Check uniqueness
    const existingByEmail = await prisma.customer.findUnique({ where: { email } });
    if (existingByEmail) throw new ConflictError('Email address already registered');

    const existingByPhone = await prisma.customer.findUnique({ where: { phone } });
    if (existingByPhone) throw new ConflictError('Phone number already registered');

    const fintechId = await fintechService.getActiveFintechId();
    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

    const customer = await prisma.customer.create({
      data: {
        firstName,
        lastName,
        email,
        phone,
        dob,
        password: hashedPassword,
        fintechId,
      },
    });

    const { accessToken, refreshToken } = generateTokenPair(customer.id);

    // Store hashed refresh token
    const hashedRefresh = await bcrypt.hash(refreshToken, 10);
    await prisma.customer.update({
      where: { id: customer.id },
      data: { refreshToken: hashedRefresh },
    });

    await prisma.auditLog.create({
      data: {
        customerId: customer.id,
        action: 'REGISTER',
        details: { email, firstName, lastName },
      },
    });

    return {
      customer: sanitizeCustomer(customer),
      accessToken,
      refreshToken,
    };
  }

  async login(dto) {
    const { email, password } = dto;

    const customer = await prisma.customer.findUnique({ where: { email } });
    if (!customer) throw new AuthenticationError('Invalid email or password');

    const passwordValid = await bcrypt.compare(password, customer.password);
    if (!passwordValid) throw new AuthenticationError('Invalid email or password');

    const { accessToken, refreshToken } = generateTokenPair(customer.id);

    const hashedRefresh = await bcrypt.hash(refreshToken, 10);
    await prisma.customer.update({
      where: { id: customer.id },
      data: { refreshToken: hashedRefresh },
    });

    await prisma.auditLog.create({
      data: { customerId: customer.id, action: 'LOGIN', details: { email } },
    });

    return {
      customer: sanitizeCustomer(customer),
      accessToken,
      refreshToken,
    };
  }

  async refreshTokens(dto) {
    const { refreshToken } = dto;

    // Verify signature
    const payload = verifyRefreshToken(refreshToken);
    const customer = await prisma.customer.findUnique({ where: { id: payload.sub } });

    if (!customer || !customer.refreshToken) {
      throw new AuthenticationError('Invalid refresh token');
    }

    // Validate against stored hash
    const isValid = await bcrypt.compare(refreshToken, customer.refreshToken);
    if (!isValid) throw new AuthenticationError('Invalid refresh token');

    const { accessToken, refreshToken: newRefreshToken } = generateTokenPair(customer.id);
    const hashedRefresh = await bcrypt.hash(newRefreshToken, 10);

    await prisma.customer.update({
      where: { id: customer.id },
      data: { refreshToken: hashedRefresh },
    });

    return { accessToken, refreshToken: newRefreshToken };
  }

  async logout(customerId) {
    await prisma.customer.update({
      where: { id: customerId },
      data: { refreshToken: null },
    });

    await prisma.auditLog.create({
      data: { customerId, action: 'LOGOUT' },
    });
  }

  async getProfile(customerId) {
    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      include: {
        account: {
          select: {
            accountNumber: true,
            balance: true,
            status: true,
            createdAt: true,
          },
        },
      },
    });
    if (!customer) throw new NotFoundError('Customer');
    return sanitizeCustomer(customer);
  }
}

module.exports = new AuthService();
