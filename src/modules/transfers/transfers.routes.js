const { Router } = require('express');
const transfersController = require('./transfers.controller');
const { authenticate, requireOnboarded } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const { transferSchema } = require('./transfers.schema');

const router = Router();

router.use(authenticate, requireOnboarded);

/**
 * @swagger
 * /api/transfers:
 *   post:
 *     summary: Initiate a fund transfer
 *     tags: [Transfers]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [to, amount]
 *             properties:
 *               to:
 *                 type: string
 *                 description: Receiver's 10-digit account number
 *                 example: "1087207670"
 *               amount:
 *                 type: number
 *                 example: 5000
 *               narration:
 *                 type: string
 *                 example: "School fees payment"
 *     responses:
 *       201:
 *         description: Transfer successful
 *       422:
 *         description: Insufficient funds / invalid account / self-transfer
 *       502:
 *         description: NIBSS transfer failed
 */
router.post('/', validate(transferSchema), transfersController.initiateTransfer);

/**
 * @swagger
 * /api/transfers/{reference}/status:
 *   get:
 *     summary: Query transaction status by reference
 *     tags: [Transfers]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: reference
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Transaction status
 *       403:
 *         description: Not your transaction
 *       404:
 *         description: Transaction not found
 */
router.get('/:reference/status', transfersController.queryStatus);

module.exports = router;
