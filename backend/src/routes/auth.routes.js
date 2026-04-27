const express = require('express');
const router = express.Router();
const { firebaseLogin, demoLogin, logout } = require('../controllers/auth.controller');

router.get('/status', (req, res) => {
  res.json({ success: true, module: 'auth', status: 'ok' });
});

router.post('/firebase-login', firebaseLogin);
router.post('/demo-login', demoLogin);
router.post('/logout', logout);

module.exports = router;
