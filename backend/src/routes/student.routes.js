const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');

router.get('/status', (req, res) => {
  res.json({ success: true, module: 'students', status: 'ok' });
});

router.use(protect, authorize('admin', 'parent'));

module.exports = router;
