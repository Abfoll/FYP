const DriverState = require('../models/DriverState');

const DEFAULT_ROUTES = [
  {
    id: 'route-1',
    name: 'Bole - Megenagna - School Campus',
    zone: 'Addis Ababa',
    startPoint: 'Bole Medhanealem',
    endPoint: 'Summit International School',
    stops: ['Bole Atlas', 'Megenagna', 'CMC Roundabout', 'Summit Campus'],
    estimatedDuration: 52
  },
  {
    id: 'route-2',
    name: 'Piassa - Arat Kilo - School Campus',
    zone: 'Addis Ababa',
    startPoint: 'Piassa',
    endPoint: 'Summit International School',
    stops: ['Arat Kilo', 'Sidist Kilo', 'Mexico Square', 'Summit Campus'],
    estimatedDuration: 47
  },
  {
    id: 'route-3',
    name: 'Jemo - Saris - School Campus',
    zone: 'Addis Ababa',
    startPoint: 'Jemo 1',
    endPoint: 'Summit International School',
    stops: ['Kera', 'Saris Abo', 'Akaki Kaliti', 'Summit Campus'],
    estimatedDuration: 58
  },
  {
    id: 'route-4',
    name: 'Ayat - CMC - School Campus',
    zone: 'Addis Ababa',
    startPoint: 'Ayat Condominium',
    endPoint: 'Summit International School',
    stops: ['CMC', 'Meri Lokiya', 'Hayat Hospital', 'Summit Campus'],
    estimatedDuration: 44
  }
];

const normalizeBusId = (req) => req.query.busId || req.body.busId || 'bus-1';

const ensureState = async (busId) => {
  let state = await DriverState.findOne({ busId });
  if (!state) {
    state = await DriverState.create({ busId, assignedRoute: 'route-1' });
  }
  return state;
};

const getStats = async (req, res) => {
  const busId = normalizeBusId(req);
  const state = await ensureState(busId);
  res.json(state.stats);
};

const getActiveTrip = async (req, res) => {
  const busId = normalizeBusId(req);
  const state = await ensureState(busId);
  res.json(state.currentTrip || null);
};

const getRoutes = async (req, res) => {
  const busId = normalizeBusId(req);
  const state = await ensureState(busId);
  res.json({
    assignedRoute: state.assignedRoute,
    routes: DEFAULT_ROUTES
  });
};

const updateRoute = async (req, res) => {
  const busId = normalizeBusId(req);
  const { routeId } = req.body;
  const state = await ensureState(busId);
  state.assignedRoute = routeId || state.assignedRoute;
  await state.save();
  res.json({ success: true, assignedRoute: state.assignedRoute });
};

const startTrip = async (req, res) => {
  const busId = normalizeBusId(req);
  const { routeId } = req.body;
  const state = await ensureState(busId);

  const selectedRouteId = routeId || state.assignedRoute || 'route-1';
  const route = DEFAULT_ROUTES.find((item) => item.id === selectedRouteId) || DEFAULT_ROUTES[0];

  const trip = {
    id: `trip-${Date.now()}`,
    type: 'morning_pickup',
    status: 'active',
    routeId: selectedRouteId,
    routeName: route.name,
    checkpoints: route.stops.map((stop, index) => ({
      stopId: `${selectedRouteId}-stop-${index + 1}`,
      stopName: stop,
      scheduledArrival: new Date(Date.now() + index * 10 * 60000).toISOString()
    }))
  };

  state.currentTrip = trip;
  state.stats.todayTrips += 1;
  await state.save();

  res.status(201).json(trip);
};

const recordAttendance = async (req, res) => {
  const busId = normalizeBusId(req);
  const { studentId, studentName, stopName, status, tripId } = req.body;
  const state = await ensureState(busId);

  const record = {
    studentId,
    studentName,
    stopName,
    status,
    tripId,
    timestamp: new Date()
  };

  state.attendanceRecords.unshift(record);
  if (status === 'present') {
    state.stats.studentsBoarded += 1;
  }

  await state.save();
  res.status(201).json({ success: true, record });
};

const addComment = async (req, res) => {
  const busId = normalizeBusId(req);
  const { text, category, tripId } = req.body;
  const state = await ensureState(busId);

  const comment = {
    text,
    category: category || 'general',
    tripId,
    timestamp: new Date()
  };

  state.comments.unshift(comment);
  await state.save();
  res.status(201).json({ success: true, comment });
};

const completeTrip = async (req, res) => {
  const busId = normalizeBusId(req);
  const { onTime = true, distance = 0 } = req.body;
  const state = await ensureState(busId);

  state.currentTrip = null;
  state.stats.totalCompletedTrips += 1;
  if (onTime) {
    state.stats.onTimeTrips += 1;
  }
  state.stats.distance += Number(distance) || 0;
  state.stats.onTimePercentage = state.stats.totalCompletedTrips
    ? Math.round((state.stats.onTimeTrips / state.stats.totalCompletedTrips) * 100)
    : 100;

  await state.save();
  res.json({ success: true, stats: state.stats });
};

module.exports = {
  getStats,
  getActiveTrip,
  getRoutes,
  updateRoute,
  startTrip,
  recordAttendance,
  addComment,
  completeTrip
};
