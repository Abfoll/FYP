const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const {
  startTrip,
  recordAttendance,
  completeTrip
} = require('../controllers/driver.controller');
const Trip = require('../models/Trip');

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

/**
 * POST /api/trips/:tripId/record-destination
 * Record arrival and departure at a destination/stop
 */
router.post('/:tripId/record-destination', async (req, res) => {
  try {
    const { tripId } = req.params;
    const {
      stopId,
      stopName,
      coordinates,
      arrivedAt,
      departedAt,
      studentsBoarded = [],
      studentsDropped = []
    } = req.body;

    const trip = await Trip.findById(tripId);
    if (!trip) {
      return res.status(404).json({
        success: false,
        message: 'Trip not found'
      });
    }

    // Update last destination
    trip.lastDestination = {
      stopId,
      stopName,
      coordinates,
      arrivedAt: new Date(arrivedAt),
      departedAt: departedAt ? new Date(departedAt) : null,
      studentsBoarded: studentsBoarded.length,
      studentsDropped: studentsDropped.length
    };

    // Add to destination history
    trip.destinationHistory.push({
      stopId,
      stopName,
      coordinates,
      arrivedAt: new Date(arrivedAt),
      departedAt: departedAt ? new Date(departedAt) : null,
      studentsBoarded: studentsBoarded.map(id => ({ studentId: id, timestamp: new Date() })),
      studentsDropped: studentsDropped.map(id => ({ studentId: id, timestamp: new Date() }))
    });

    await trip.save();

    res.json({
      success: true,
      message: 'Destination recorded',
      data: trip.lastDestination
    });
  } catch (error) {
    console.error('Error recording destination:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to record destination',
      error: error.message
    });
  }
});

/**
 * GET /api/trips/:tripId/real-time
 * Get real-time trip data with last destination and current location
 */
router.get('/:tripId/real-time', async (req, res) => {
  try {
    const { tripId } = req.params;

    const trip = await Trip.findById(tripId)
      .select(
        'routeId busId driverId status startTime currentStop ' +
        'locationUpdates lastDestination destinationHistory checkpoints delayMinutes eta'
      )
      .populate('busId', 'busNumber plateNumber')
      .populate('driverId', 'name phone');

    if (!trip) {
      return res.status(404).json({
        success: false,
        message: 'Trip not found'
      });
    }

    // Get latest location update
    const latestLocation = trip.locationUpdates.length > 0
      ? trip.locationUpdates[trip.locationUpdates.length - 1]
      : null;

    // Calculate ETA based on scheduled end time
    const now = new Date();
    const eta = trip.scheduledEndTime
      ? Math.max(0, Math.floor((new Date(trip.scheduledEndTime) - now) / 60000))
      : null;

    res.json({
      success: true,
      data: {
        tripId: trip._id,
        busNumber: trip.busId?.busNumber,
        plateNumber: trip.busId?.plateNumber,
        driverName: trip.driverId?.name,
        driverPhone: trip.driverId?.phone,
        status: trip.status,
        currentStop: trip.currentStop,
        delayMinutes: trip.delayMinutes,
        etaMinutes: eta,
        currentLocation: latestLocation?.coordinates || null,
        lastDestination: trip.lastDestination,
        recentStops: trip.destinationHistory.slice(-5), // Last 5 stops
        totalStopsVisited: trip.destinationHistory.length,
        checkpointsPending: trip.checkpoints?.filter(c => c.status === 'pending').length || 0
      }
    });
  } catch (error) {
    console.error('Error fetching real-time trip data:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch trip data',
      error: error.message
    });
  }
});

/**
 * GET /api/trips/:tripId/destination-history
 * Get complete destination history for a trip
 */
router.get('/:tripId/destination-history', async (req, res) => {
  try {
    const { tripId } = req.params;

    const trip = await Trip.findById(tripId).select('destinationHistory lastDestination');

    if (!trip) {
      return res.status(404).json({
        success: false,
        message: 'Trip not found'
      });
    }

    res.json({
      success: true,
      data: {
        destinationHistory: trip.destinationHistory,
        lastDestination: trip.lastDestination,
        totalDestinations: trip.destinationHistory.length
      }
    });
  } catch (error) {
    console.error('Error fetching destination history:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch destination history',
      error: error.message
    });
  }
});

module.exports = router;
