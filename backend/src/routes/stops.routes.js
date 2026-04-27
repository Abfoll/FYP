const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const { getStudentsByStop } = require('../controllers/student.controller');

const router = express.Router();

router.use(protect, authorize('driver', 'attender', 'admin'));
router.get('/:stopId/students', getStudentsByStop);

module.exports = router;