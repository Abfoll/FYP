const { collections, serializeDoc } = require('../services/firestore');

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

const normalizeBusId = (req) => req.query.busId || req.body.busId || 'bus01';

const defaultStats = () => ({
  totalCompletedTrips: 0,
  onTimeTrips: 0,
  onTimePercentage: 100,
  totalTrips: 0,
  todayTrips: 0,
  studentsBoarded: 0,
  distance: 0
});

const defaultState = (busId) => ({
  busId,
  assignedRoute: 'route-1',
  currentTrip: null,
  stats: defaultStats(),
  attendanceRecords: [],
  comments: [],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
});

const ensureState = async (busId) => {
  const stateRef = collections.driverStates.doc(busId);
  const snapshot = await stateRef.get();

  if (!snapshot.exists) {
    const initialState = defaultState(busId);
    await stateRef.set(initialState);
    return { id: stateRef.id, ...initialState };
  }

  return serializeDoc(snapshot);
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
  state.updatedAt = new Date().toISOString();
  await collections.driverStates.doc(busId).set(state, { merge: true });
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
    busId,
    routeId: selectedRouteId,
    routeName: route.name,
    startedAt: new Date().toISOString(),
    checkpoints: route.stops.map((stop, index) => ({
      stopId: `${selectedRouteId}-stop-${index + 1}`,
      stopName: stop,
      scheduledArrival: new Date(Date.now() + index * 10 * 60000).toISOString()
    }))
  };

  state.currentTrip = trip;
  state.stats.todayTrips += 1;
  state.updatedAt = new Date().toISOString();
  await Promise.all([
    collections.driverStates.doc(busId).set(state, { merge: true }),
    collections.trips.doc(trip.id).set({
      ...trip,
      createdAt: new Date().toISOString(),
      attendanceCount: 0,
      presentCount: 0,
      delayMinutes: 0
    })
  ]);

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

  state.updatedAt = new Date().toISOString();
  await collections.driverStates.doc(busId).set(state, { merge: true });

  if (tripId) {
    const tripRef = collections.trips.doc(tripId);
    const tripDoc = await tripRef.get();
    if (tripDoc.exists) {
      const trip = tripDoc.data() || {};
      const attendanceCount = Number(trip.attendanceCount || 0) + 1;
      const presentCount = Number(trip.presentCount || 0) + (status === 'present' ? 1 : 0);
      await tripRef.set({ attendanceCount, presentCount, updatedAt: new Date().toISOString() }, { merge: true });
    }
  }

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
  state.updatedAt = new Date().toISOString();
  await collections.driverStates.doc(busId).set(state, { merge: true });
  res.status(201).json({ success: true, comment });
};

const completeTrip = async (req, res) => {
  const busId = normalizeBusId(req);
  const { onTime = true, distance = 0, tripId } = req.body;
  const state = await ensureState(busId);
  const currentTripId = tripId || state.currentTrip?.id;

  state.currentTrip = null;
  state.stats.totalCompletedTrips += 1;
  if (onTime) {
    state.stats.onTimeTrips += 1;
  }
  state.stats.distance += Number(distance) || 0;
  state.stats.onTimePercentage = state.stats.totalCompletedTrips
    ? Math.round((state.stats.onTimeTrips / state.stats.totalCompletedTrips) * 100)
    : 100;

  state.updatedAt = new Date().toISOString();
  await collections.driverStates.doc(busId).set(state, { merge: true });

  if (currentTripId) {
    await collections.trips.doc(currentTripId).set({
      status: 'completed',
      completedAt: new Date().toISOString(),
      delayMinutes: onTime ? 0 : 8,
      distance: Number(distance) || 0,
      onTime: Boolean(onTime)
    }, { merge: true });
  }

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
