const { Router } = require('express');
const accountsController = require('./accounts.controller');
const { authenticate, requireOnboarded } = require('../../middleware/auth');

const router = Router();

router.use(authenticate, requireOnboarded);

/**
 * @swagger
 * /api/accounts/me:
 *   get:
 *     summary: Get my account details
 *     tags: [Accounts]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Account details
 */
router.get('/me', accountsController.getMyAccount);

/**
 * @swagger
 * /api/accounts/balance:
 *   get:
 *     summary: Get live account balance (synced from NIBSS)
 *     tags: [Accounts]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Balance retrieved
 */
router.get('/balance', accountsController.getBalance);

/**
 * @swagger
 * /api/accounts/name-enquiry/{accountNumber}:
 *   get:
 *     summary: Perform name enquiry on any account number
 *     tags: [Accounts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: accountNumber
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Account holder name returned
 */
router.get('/name-enquiry/:accountNumber', accountsController.nameEnquiry);

/**
 * @swagger
 * /api/accounts/transactions:
 *   get:
 *     summary: Get paginated transaction history (own transactions only)
 *     tags: [Accounts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [PENDING, SUCCESS, FAILED]
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [DEBIT, CREDIT]
 *     responses:
 *       200:
 *         description: Paginated transaction history
 */
router.get('/transactions', accountsController.getTransactionHistory);

module.exports = router;
