const express = require('express');
const {
  getStats,
  getActiveTrip,
  getRoutes,
  updateRoute,
  startTrip,
  recordAttendance,
  addComment,
  completeTrip
} = require('../controllers/driver.controller');

const router = express.Router();

router.get('/stats', getStats);
router.get('/active-trip', getActiveTrip);
router.get('/routes', getRoutes);
router.put('/route', updateRoute);
router.post('/start-trip', startTrip);
router.post('/attendance', recordAttendance);
router.post('/comments', addComment);
router.post('/complete-trip', completeTrip);

module.exports = router;
