const admin = require('./firebaseAdmin');
const { collections } = require('./firestore');
const logger = require('../utils/logger');

const busesRefPath = process.env.FIREBASE_RTDB_BUS_PATH || 'buses';
const busesRef = admin.database().ref(busesRefPath);

let listenerStarted = false;

const normalizeNumber = (value) => {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const normalizeBusPayload = (busKey, value = {}) => {
  const lat = normalizeNumber(value.lat);
  const lng = normalizeNumber(value.lon ?? value.lng);
  const timestamp = value.timestamp || value.updatedAt || new Date().toISOString();

  return {
    busId: value.busId || value.bus_id || busKey,
    busNumber: value.busNumber || value.bus_number || busKey,
    driver: value.driver || null,
    lat,
    lng,
    lon: lng,
    timestamp,
    source: 'firebase-rtdb'
  };
};

const buildCurrentLocation = (payload) => ({
  type: 'Point',
  coordinates: [payload.lng, payload.lat],
  speed: normalizeNumber(payload.speed),
  heading: normalizeNumber(payload.heading),
  accuracy: normalizeNumber(payload.accuracy),
  updatedAt: payload.timestamp
});

const findBusDoc = async (busKey) => {
  const busNumberSnapshot = await collections.buses.where('busNumber', '==', busKey).limit(1).get();

  if (!busNumberSnapshot.empty) {
    return busNumberSnapshot.docs[0];
  }

  const externalBusSnapshot = await collections.buses.where('externalBusId', '==', busKey).limit(1).get();

  if (!externalBusSnapshot.empty) {
    return externalBusSnapshot.docs[0];
  }

  return null;
};

const upsertBusRecord = async (payload) => {
  const currentLocation = buildCurrentLocation(payload);
  const busDoc = await findBusDoc(payload.busNumber);

  if (busDoc) {
    await busDoc.ref.set(
      {
        busNumber: payload.busNumber,
        externalBusId: payload.busId,
        driverName: payload.driver,
        currentLocation,
        status: 'active',
        updatedAt: payload.timestamp
      },
      { merge: true }
    );

    return;
  }

  const docRef = collections.buses.doc();
  await docRef.set({
    busNumber: payload.busNumber,
    plateNumber: null,
    capacity: 0,
    model: '',
    year: new Date().getFullYear(),
    status: 'active',
    driverName: payload.driver,
    externalBusId: payload.busId,
    currentLocation,
    features: {
      hasAC: false,
      hasGPS: true,
      hasCCTV: false,
      hasTemperatureSensor: false
    },
    createdAt: payload.timestamp,
    updatedAt: payload.timestamp
  });
};

const emitBusLocation = (io, payload) => {
  const roomPayload = {
    busId: payload.busId,
    busNumber: payload.busNumber,
    driverId: null,
    driver: payload.driver,
    lat: payload.lat,
    lng: payload.lng,
    lon: payload.lng,
    speed: payload.speed ?? null,
    heading: payload.heading ?? null,
    accuracy: payload.accuracy ?? null,
    timestamp: payload.timestamp,
    source: payload.source
  };

  io.to(`bus:${String(payload.busId).toLowerCase()}`).emit('bus-location', roomPayload);
  if (payload.busNumber && payload.busNumber !== payload.busId) {
    io.to(`busnum:${String(payload.busNumber).toLowerCase()}`).emit('bus-location', roomPayload);
  }
  io.emit('bus-location', roomPayload);
};

const handleSnapshot = async (io, snapshot) => {
  const payload = normalizeBusPayload(snapshot.key, snapshot.val());

  if (payload.lat === null || payload.lng === null) {
    return;
  }

  await upsertBusRecord(payload);
  emitBusLocation(io, payload);
};

const startFirebaseBusTracker = (io) => {
  if (listenerStarted) {
    return;
  }

  listenerStarted = true;

  busesRef.on(
    'child_added',
    (snapshot) => {
      handleSnapshot(io, snapshot).catch((error) => {
        logger.error('Firebase RTDB bus add listener error:', error);
      });
    },
    (error) => {
      logger.error('Firebase RTDB bus add subscription error:', error);
    }
  );

  busesRef.on(
    'child_changed',
    (snapshot) => {
      handleSnapshot(io, snapshot).catch((error) => {
        logger.error('Firebase RTDB bus change listener error:', error);
      });
    },
    (error) => {
      logger.error('Firebase RTDB bus change subscription error:', error);
    }
  );

  logger.info(`Firebase RTDB bus tracker listening on /${busesRefPath}`);
};

module.exports = {
  startFirebaseBusTracker
};