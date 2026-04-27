const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  listUsers,
  updateUserApproval,
  getDashboardStats,
  getDashboardCharts
} = require('../controllers/admin.controller');

router.get('/status', (req, res) => {
  res.json({ success: true, module: 'admin', status: 'ok' });
});

router.get('/users', protect, authorize('admin'), listUsers);
router.patch('/users/:id/approval', protect, authorize('admin'), updateUserApproval);
router.get('/dashboard/stats', protect, authorize('admin'), getDashboardStats);
router.get('/dashboard/charts', protect, authorize('admin'), getDashboardCharts);

module.exports = router;
