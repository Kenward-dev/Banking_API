const prisma = require('../../database/prisma');
const nibssClient = require('../nibss/nibssClient');
const { NotFoundError, AuthorizationError, AppError } = require('../../utils/errors');
const { parsePagination, buildPaginationMeta } = require('../../utils/helpers');

class AccountService {
  /**
   * Get account belonging to the authenticated customer only.
   * Enforces strict data isolation.
   */
  async getMyAccount(customerId) {
    const account = await prisma.account.findUnique({
      where: { customerId },
      select: {
        accountNumber: true,
        balance: true,
        status: true,
        createdAt: true,
      },
    });
    if (!account) throw new NotFoundError('Account');
    return account;
  }

  /**
   * Get live balance from NIBSS and sync locally.
   */
  async getBalance(customerId) {
    const account = await prisma.account.findUnique({ where: { customerId } });
    if (!account) throw new NotFoundError('Account');

    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      select: { fintechId: true },
    });

    let nibssBalance;
    try {
      const response = await nibssClient.getAccountBalance(customer.fintechId, account.accountNumber);
      nibssBalance = response?.balance;
    } catch (err) {
      // Fall back to locally stored balance if NIBSS is down
      return {
        accountNumber: account.accountNumber,
        balance: account.balance,
        source: 'local_cache',
        warning: 'Could not reach NIBSS. Showing cached balance.',
      };
    }

    // Sync local balance
    if (nibssBalance !== undefined) {
      await prisma.account.update({
        where: { id: account.id },
        data: { balance: nibssBalance },
      });
    }

    return {
      accountNumber: account.accountNumber,
      balance: nibssBalance ?? account.balance,
      source: 'nibss',
    };
  }

  /**
   * Name enquiry for any account number (not just own).
   * Used before transfers to confirm beneficiary.
   */
  async nameEnquiry(customerId, accountNumber) {
    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      select: { fintechId: true },
    });
    if (!customer) throw new NotFoundError('Customer');

    const result = await nibssClient.getNameEnquiry(customer.fintechId, accountNumber);
    return result;
  }

  /**
   * Get transaction history — only own transactions
   */
  async getTransactionHistory(customerId, query) {
    const account = await prisma.account.findUnique({ where: { customerId } });
    if (!account) throw new NotFoundError('Account');

    const { page, limit, skip } = parsePagination(query);
    const { status, type, from, to } = query;

    const where = {
      OR: [
        { senderAccountNumber: account.accountNumber },
        { receiverAccountNumber: account.accountNumber },
      ],
    };

    if (status) where.status = status;
    if (type) where.transactionType = type;
    if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt.gte = new Date(from);
      if (to) where.createdAt.lte = new Date(to);
    }

    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip,
        select: {
          id: true,
          transactionReference: true,
          senderAccountNumber: true,
          receiverAccountNumber: true,
          amount: true,
          transactionType: true,
          status: true,
          narration: true,
          createdAt: true,
        },
      }),
      prisma.transaction.count({ where }),
    ]);

    return {
      transactions,
      meta: buildPaginationMeta(total, page, limit),
    };
  }
}

module.exports = new AccountService();
