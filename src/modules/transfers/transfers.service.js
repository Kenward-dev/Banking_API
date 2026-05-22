const prisma = require('../../database/prisma');
const nibssClient = require('../nibss/nibssClient');
const logger = require('../../config/logger');
const { generateTransactionRef } = require('../../utils/helpers');
const {
  NotFoundError,
  AuthorizationError,
  InsufficientFundsError,
  AppError,
  NibssError,
} = require('../../utils/errors');

const MIN_TRANSFER_AMOUNT = 1;
const MAX_TRANSFER_AMOUNT = 5_000_000;

class TransferService {
  async initiateTransfer(customerId, dto) {
    const { to, amount, narration } = dto;
    const transferAmount = parseFloat(amount);

    //  1. Resolve sender account 
    const account = await prisma.account.findUnique({ where: { customerId } });
    if (!account) throw new NotFoundError('Sender account');
    if (account.status !== 'ACTIVE') {
      throw new AppError('Sender account is not active', 422, 'ACCOUNT_INACTIVE');
    }

    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      select: { fintechId: true },
    });

    //  2. Self-transfer guard 
    if (account.accountNumber === to) {
      throw new AppError('You cannot transfer to your own account', 422, 'SELF_TRANSFER');
    }

    //  3. Amount validation 
    if (isNaN(transferAmount) || transferAmount < MIN_TRANSFER_AMOUNT) {
      throw new AppError(`Minimum transfer amount is ₦${MIN_TRANSFER_AMOUNT}`, 422, 'INVALID_AMOUNT');
    }
    if (transferAmount > MAX_TRANSFER_AMOUNT) {
      throw new AppError(`Maximum transfer amount is ₦${MAX_TRANSFER_AMOUNT.toLocaleString()}`, 422, 'AMOUNT_LIMIT_EXCEEDED');
    }

    //  4. Verify receiver exists via name enquiry 
    let receiverName;
    try {
      const enquiry = await nibssClient.getNameEnquiry(customer.fintechId, to);
      receiverName = enquiry?.accountName || enquiry?.name || 'Unknown';
    } catch (err) {
      throw new AppError(`Receiver account not found or invalid: ${err.message}`, 422, 'INVALID_RECEIVER');
    }

    // Ensure receiver account exists locally (for transaction relation integrity)
    const receiverAccount = await prisma.account.findUnique({ where: { accountNumber: to } });
    if (!receiverAccount) {
      throw new AppError(
        'Receiver account is not within Gapuya Monie network. Inter-bank transfers coming soon.',
        422,
        'EXTERNAL_ACCOUNT'
      );
    }

    //  5. Live balance check ─
    let liveBalance;
    try {
      const balanceRes = await nibssClient.getAccountBalance(customer.fintechId, account.accountNumber);
      liveBalance = balanceRes?.balance ?? account.balance;
    } catch {
      liveBalance = account.balance; // fall back to cached
    }

    if (liveBalance < transferAmount) {
      throw new InsufficientFundsError();
    }

    const transactionReference = generateTransactionRef();

    //  6. Create PENDING transaction (idempotency anchor) 
    let transaction = await prisma.transaction.create({
      data: {
        transactionReference,
        senderAccountNumber: account.accountNumber,
        receiverAccountNumber: to,
        amount: transferAmount,
        transactionType: 'DEBIT',
        status: 'PENDING',
        narration: narration || `Transfer to ${receiverName}`,
      },
    });

    logger.info(
      { transactionReference, from: account.accountNumber, to, amount: transferAmount },
      'Transfer initiated'
    );

    //  7. Execute NIBSS transfer ─
    let nibssResult;
    try {
      nibssResult = await nibssClient.transfer(customer.fintechId, {
        from: account.accountNumber,
        to,
        amount: String(transferAmount),
        narration: transaction.narration,
      });
    } catch (err) {
      // Mark transaction as FAILED
      await prisma.transaction.update({
        where: { id: transaction.id },
        data: { status: 'FAILED', metadata: { error: err.message } },
      });

      logger.error({ transactionReference, error: err.message }, 'NIBSS transfer failed');
      throw new AppError(`Transfer failed: ${err.message}`, 502, 'TRANSFER_FAILED');
    }

    //  8. Update transaction to SUCCESS + store NIBSS ID 
    transaction = await prisma.transaction.update({
      where: { id: transaction.id },
      data: {
        status: 'SUCCESS',
        nibssTransactionId: nibssResult?.transactionId || nibssResult?.id || null,
        metadata: nibssResult,
      },
    });

    //  9. Update local balances optimistically ─
    await prisma.$transaction([
      prisma.account.update({
        where: { id: account.id },
        data: { balance: { decrement: transferAmount } },
      }),
      prisma.account.update({
        where: { accountNumber: to },
        data: { balance: { increment: transferAmount } },
      }),
    ]);

    await prisma.auditLog.create({
      data: {
        customerId,
        action: 'TRANSFER_SUCCESS',
        details: { transactionReference, to, amount: transferAmount },
      },
    });

    logger.info({ transactionReference }, 'Transfer completed successfully');

    return {
      transactionReference: transaction.transactionReference,
      nibssTransactionId: transaction.nibssTransactionId,
      from: account.accountNumber,
      to,
      receiverName,
      amount: transferAmount,
      status: transaction.status,
      narration: transaction.narration,
      timestamp: transaction.updatedAt,
    };
  }

  /**
   * Transaction Status Query — check NIBSS for latest status
   */
  async queryTransactionStatus(customerId, transactionReference) {
    const account = await prisma.account.findUnique({ where: { customerId } });
    if (!account) throw new NotFoundError('Account');

    const transaction = await prisma.transaction.findUnique({
      where: { transactionReference },
    });
    if (!transaction) throw new NotFoundError('Transaction');

    // Authorization: customer must be sender or receiver
    const isOwner =
      transaction.senderAccountNumber === account.accountNumber ||
      transaction.receiverAccountNumber === account.accountNumber;
    if (!isOwner) throw new AuthorizationError('You do not own this transaction');

    // If transaction has a NIBSS ID, do a live TSQ
    if (transaction.nibssTransactionId && transaction.status === 'PENDING') {
      const customer = await prisma.customer.findUnique({
        where: { id: customerId },
        select: { fintechId: true },
      });

      try {
        const nibssStatus = await nibssClient.getTransactionStatus(
          customer.fintechId,
          transaction.nibssTransactionId
        );

        const newStatus = nibssStatus?.status === 'success' ? 'SUCCESS' : nibssStatus?.status === 'failed' ? 'FAILED' : 'PENDING';

        if (newStatus !== 'PENDING') {
          await prisma.transaction.update({
            where: { id: transaction.id },
            data: { status: newStatus },
          });
          transaction.status = newStatus;
        }
      } catch (err) {
        logger.warn({ err: err.message }, 'TSQ NIBSS call failed, returning cached status');
      }
    }

    return transaction;
  }
}

module.exports = new TransferService();
