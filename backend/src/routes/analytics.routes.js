const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');

router.get('/status', (req, res) => {
  res.json({ success: true, module: 'analytics', status: 'ok' });
});

router.use(protect, authorize('admin'));

module.exports = router;
