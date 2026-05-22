const { Router } = require('express');
const customersController = require('./customers.controller');
const { authenticate, requireVerified } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const { submitKycSchema } = require('../auth/auth.schema');

const router = Router();

// All customer routes require authentication
router.use(authenticate);

/**
 * @swagger
 * /api/customers/kyc:
 *   post:
 *     summary: Submit BVN or NIN for KYC verification
 *     tags: [Customers]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [kycType, kycId]
 *             properties:
 *               kycType:
 *                 type: string
 *                 enum: [BVN, NIN]
 *               kycId:
 *                 type: string
 *                 example: "12345678901"
 *     responses:
 *       200:
 *         description: KYC verified
 *       409:
 *         description: Already verified or duplicate BVN/NIN
 *       422:
 *         description: KYC validation failed
 */
router.post('/kyc', validate(submitKycSchema), customersController.submitKyc);

/**
 * @swagger
 * /api/customers/account:
 *   post:
 *     summary: Create bank account after KYC verification
 *     tags: [Customers]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Account created with ₦15,000 opening balance
 *       409:
 *         description: Account already exists
 *       422:
 *         description: KYC not verified
 */
router.post('/account', requireVerified, customersController.createAccount);

module.exports = router;
