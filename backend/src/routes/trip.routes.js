const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const {
  startTrip,
  recordAttendance,
  completeTrip
} = require('../controllers/driver.controller');

const router = express.Router();

router.use(protect, authorize('driver', 'attender', 'admin'));

router.post('/start', startTrip);
router.post('/:tripId/record-boarding', (req, res, next) => {
  req.body.tripId = req.params.tripId;
  return recordAttendance(req, res, next);
});
router.post('/:tripId/complete', (req, res, next) => {
  req.body.tripId = req.params.tripId;
  return completeTrip(req, res, next);
});
router.post('/:tripId/arrive-stop', (req, res) => {
  res.json({ success: true, status: 'arrived', stopIndex: req.body.stopIndex ?? 0 });
});
router.post('/:tripId/depart-stop', (req, res) => {
  res.json({ success: true, status: 'departed', stopIndex: req.body.stopIndex ?? 0 });
});

module.exports = router;
