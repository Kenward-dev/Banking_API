/**
 * Transfer service unit tests
 * Uses jest.mock to isolate business logic from NIBSS and DB
 */

jest.mock('../../../database/prisma', () => require('../../../__mocks__/prisma'));
jest.mock('../../nibss/nibssClient');

const transferService = require('../transfers.service');
const prisma = require('../../../database/prisma');
const nibssClient = require('../../nibss/nibssClient');

const mockAccount = {
  id: 'acc-1',
  customerId: 'cust-1',
  accountNumber: '1234567890',
  balance: 50000,
  status: 'ACTIVE',
};

const mockReceiverAccount = {
  id: 'acc-2',
  customerId: 'cust-2',
  accountNumber: '0987654321',
  balance: 10000,
  status: 'ACTIVE',
};

const mockCustomer = {
  id: 'cust-1',
  fintechId: 'fintech-1',
};

describe('TransferService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('throws SELF_TRANSFER when sender equals receiver', async () => {
    prisma.account.findUnique.mockResolvedValue(mockAccount);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);

    await expect(
      transferService.initiateTransfer('cust-1', {
        to: mockAccount.accountNumber,
        amount: 1000,
      })
    ).rejects.toMatchObject({ code: 'SELF_TRANSFER' });
  });

  it('throws INSUFFICIENT_FUNDS when balance is too low', async () => {
    prisma.account.findUnique
      .mockResolvedValueOnce(mockAccount)
      .mockResolvedValueOnce(mockReceiverAccount);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);

    nibssClient.getNameEnquiry.mockResolvedValue({ accountName: 'John Doe' });
    nibssClient.getAccountBalance.mockResolvedValue({ balance: 100 }); // very low

    await expect(
      transferService.initiateTransfer('cust-1', {
        to: mockReceiverAccount.accountNumber,
        amount: 5000,
      })
    ).rejects.toMatchObject({ code: 'INSUFFICIENT_FUNDS' });
  });

  it('throws INVALID_AMOUNT for zero amount', async () => {
    prisma.account.findUnique.mockResolvedValue(mockAccount);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);

    await expect(
      transferService.initiateTransfer('cust-1', {
        to: mockReceiverAccount.accountNumber,
        amount: 0,
      })
    ).rejects.toMatchObject({ code: 'INVALID_AMOUNT' });
  });
});
