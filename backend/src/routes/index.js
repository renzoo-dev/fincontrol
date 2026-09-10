const { Router } = require('express');
const healthRoutes = require('./health.routes');
const authRoutes = require('./auth.routes');
const accountRoutes = require('./account.routes');
const transactionRoutes = require('./transaction.routes');
const categoryRoutes = require('./category.routes');
const transferRoutes = require('./transfer.routes');
const dashboardRoutes = require('./dashboard.routes');
const bankRoutes = require('./bank.routes');

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/accounts', accountRoutes);
router.use('/transactions', transactionRoutes);
router.use('/categories', categoryRoutes);
router.use('/transfers', transferRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/banks', bankRoutes);

module.exports = router;
