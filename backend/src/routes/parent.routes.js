const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const { getMyChildren } = require('../controllers/parent.controller');

router.get('/status', (req, res) => {
  res.json({ success: true, module: 'parents', status: 'ok' });
});

router.use(protect, authorize('parent', 'admin'));
router.get('/children', getMyChildren);

module.exports = router;
