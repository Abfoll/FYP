const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');

router.get('/status', (req, res) => {
  res.json({ success: true, module: 'notifications', status: 'ok' });
});

router.use(protect);

module.exports = router;
