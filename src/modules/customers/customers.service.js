const prisma = require('../../database/prisma');
const nibssClient = require('../nibss/nibssClient');
const fintechService = require('../fintech/fintech.service');
const logger = require('../../config/logger');
const {
  ConflictError,
  NotFoundError,
  AppError,
  NibssError,
} = require('../../utils/errors');

class CustomerService {
  /**
   * Submit BVN or NIN for KYC validation.
   * On success: create NIBSS account and persist locally.
   */
  async submitKyc(customerId, dto) {
    const { kycType, kycId } = dto;

    const customer = await prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) throw new NotFoundError('Customer');

    // Prevent re-submission if already verified
    if (customer.verificationStatus === 'VERIFIED') {
      throw new ConflictError('KYC already verified. You cannot re-submit.');
    }

    // Check for duplicate BVN/NIN across customers
    if (kycType === 'BVN') {
      const conflict = await prisma.customer.findUnique({ where: { bvn: kycId } });
      if (conflict && conflict.id !== customerId) throw new ConflictError('BVN already registered');
    } else {
      const conflict = await prisma.customer.findUnique({ where: { nin: kycId } });
      if (conflict && conflict.id !== customerId) throw new ConflictError('NIN already registered');
    }

    const fintechId = customer.fintechId;

    // Step 1: Create the BVN/NIN record on NIBSS
    logger.info({ customerId, kycType }, 'Creating KYC record on NIBSS...');
    try {
      if (kycType === 'BVN') {
        await nibssClient.createBvn(fintechId, { bvn: kycId, dob: customer.dob });
      } else {
        await nibssClient.createNin(fintechId, { nin: kycId, dob: customer.dob });
      }
    } catch (err) {
      // If the record already exists on NIBSS, proceed to validation
      if (!err.message?.toLowerCase().includes('already exists')) {
        logger.warn({ err: err.message }, 'BVN/NIN creation failed, trying validation anyway');
      }
    }

    // Step 2: Validate with NIBSS
    logger.info({ customerId, kycType }, 'Validating KYC with NIBSS...');
    let isValid = false;
    try {
      let validationResult;
      if (kycType === 'BVN') {
        validationResult = await nibssClient.validateBvn(fintechId, { bvn: kycId, dob: customer.dob });
      } else {
        validationResult = await nibssClient.validateNin(fintechId, { nin: kycId, dob: customer.dob });
      }
      isValid = validationResult?.valid === true || validationResult?.status === 'success' || !!validationResult;
    } catch (err) {
      logger.error({ err: err.message, customerId }, 'KYC validation failed');
      // Update status to FAILED
      await prisma.customer.update({
        where: { id: customerId },
        data: { verificationStatus: 'FAILED' },
      });
      throw new AppError(`KYC validation failed: ${err.message}`, 422, 'KYC_FAILED');
    }

    if (!isValid) {
      await prisma.customer.update({
        where: { id: customerId },
        data: { verificationStatus: 'FAILED' },
      });
      throw new AppError('KYC validation failed: Identity could not be verified', 422, 'KYC_FAILED');
    }

    // Step 3: Update customer as verified
    const updateData = {
      verificationStatus: 'VERIFIED',
      kycType,
      ...(kycType === 'BVN' ? { bvn: kycId } : { nin: kycId }),
    };

    const updatedCustomer = await prisma.customer.update({
      where: { id: customerId },
      data: updateData,
    });

    await prisma.auditLog.create({
      data: { customerId, action: 'KYC_VERIFIED', details: { kycType } },
    });

    logger.info({ customerId, kycType }, 'KYC verified successfully');
    return {
      verificationStatus: updatedCustomer.verificationStatus,
      kycType: updatedCustomer.kycType,
      message: 'Identity verified successfully. You can now create your account.',
    };
  }

  /**
   * Create NIBSS account for a verified customer.
   * One account per customer enforced here.
   */
  async createAccount(customerId) {
    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      include: { account: true },
    });
    if (!customer) throw new NotFoundError('Customer');

    if (customer.verificationStatus !== 'VERIFIED') {
      throw new AppError('KYC verification required before creating an account', 422, 'KYC_REQUIRED');
    }

    if (customer.account) {
      throw new ConflictError('Account already exists for this customer');
    }

    const kycId = customer.bvn || customer.nin;
    const kycType = customer.kycType?.toLowerCase() || 'bvn';

    if (!kycId) {
      throw new AppError('No KYC ID found. Please complete verification first.', 422, 'KYC_REQUIRED');
    }

    logger.info({ customerId }, 'Creating NIBSS account...');
    let nibssAccount;
    try {
      nibssAccount = await nibssClient.createAccount(customer.fintechId, {
        kycType,
        kycID: kycId,
        dob: customer.dob,
      });
    } catch (err) {
      throw new AppError(`Account creation failed: ${err.message}`, 502, 'ACCOUNT_CREATION_FAILED');
    }

    const { accountNumber, balance } = nibssAccount;

    // Persist account locally
    const account = await prisma.account.create({
      data: {
        customerId,
        accountNumber,
        balance: balance || 15000,
        status: 'ACTIVE',
      },
    });

    // Mark onboarding complete
    await prisma.customer.update({
      where: { id: customerId },
      data: { onboardingStatus: 'COMPLETED' },
    });

    await prisma.auditLog.create({
      data: { customerId, action: 'ACCOUNT_CREATED', details: { accountNumber } },
    });

    logger.info({ customerId, accountNumber }, 'Account created successfully');
    return {
      accountNumber: account.accountNumber,
      balance: account.balance,
      status: account.status,
      bankCode: nibssAccount.bankCode,
      bankName: nibssAccount.bankName,
    };
  }
}

module.exports = new CustomerService();
