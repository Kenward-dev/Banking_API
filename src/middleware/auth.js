const { verifyAccessToken } = require('../utils/jwt');
const { AuthenticationError } = require('../utils/errors');
const prisma = require('../database/prisma');

/**
 * Authenticate customer from Bearer token.
 * Attaches req.customer to the request.
 */
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AuthenticationError('No token provided');
    }

    const token = authHeader.split(' ')[1];
    const payload = verifyAccessToken(token);

    const customer = await prisma.customer.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        fintechId: true,
        verificationStatus: true,
        onboardingStatus: true,
      },
    });

    if (!customer) {
      throw new AuthenticationError('Customer account not found');
    }

    req.customer = customer;
    next();
  } catch (err) {
    next(err);
  }
};

/**
 * Require customer to be fully verified before sensitive operations
 */
const requireVerified = (req, res, next) => {
  if (req.customer.verificationStatus !== 'VERIFIED') {
    return next(new AuthenticationError('Account verification required. Please complete KYC.'));
  }
  next();
};

/**
 * Require customer to have completed onboarding (has account)
 */
const requireOnboarded = (req, res, next) => {
  if (req.customer.onboardingStatus !== 'COMPLETED') {
    return next(new AuthenticationError('Onboarding not completed. Please create your account.'));
  }
  next();
};

module.exports = { authenticate, requireVerified, requireOnboarded };
