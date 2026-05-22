const { Router } = require('express');
const fintechController = require('./fintech.controller');

const router = Router();

/**
 * @swagger
 * /api/system/bootstrap:
 *   post:
 *     summary: Bootstrap fintech onboarding with NIBSS
 *     description: Registers Gapuya Monie with NIBSS and stores credentials. Run once on first setup.
 *     tags: [System]
 *     responses:
 *       200:
 *         description: Onboarding successful
 *       502:
 *         description: NIBSS error
 */
router.post('/bootstrap', fintechController.bootstrap);

/**
 * @swagger
 * /api/system/status:
 *   get:
 *     summary: Get fintech system status
 *     tags: [System]
 *     responses:
 *       200:
 *         description: Status retrieved
 */
router.get('/status', fintechController.getStatus);

module.exports = router;
