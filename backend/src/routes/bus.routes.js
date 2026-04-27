const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const { listBuses, createBus, updateBus, deleteBus } = require('../controllers/bus.controller');

router.get('/status', (req, res) => {
  res.json({ success: true, module: 'buses', status: 'ok' });
});

router.get('/', protect, authorize('admin', 'driver', 'attender'), listBuses);
router.post('/', protect, authorize('admin'), createBus);
router.put('/:id', protect, authorize('admin'), updateBus);
router.delete('/:id', protect, authorize('admin'), deleteBus);

module.exports = router;
