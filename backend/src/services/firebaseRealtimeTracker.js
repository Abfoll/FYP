const admin = require('./firebaseAdmin');
const { collections } = require('./firestore');
const logger = require('../utils/logger');
const fs = require('fs');
const path = require('path');
const { getBusRoomNames } = require('../utils/busRooms');
const { setLatestBusLocation } = require('../utils/busLocationCache');

const busesRefPath = process.env.FIREBASE_RTDB_BUS_PATH || 'buses';
const firebaseDatabaseURL =
  process.env.FIREBASE_DATABASE_URL ||
  (process.env.FIREBASE_PROJECT_ID
    ? `https://${process.env.FIREBASE_PROJECT_ID}-default-rtdb.firebaseio.com`
    : null);
const normalizedFirebaseDatabaseURL = firebaseDatabaseURL ? firebaseDatabaseURL.replace(/\/$/, '') : null;
const pollIntervalMs = Number(process.env.FIREBASE_RTDB_POLL_INTERVAL_MS || 2000);

const hasInlineServiceAccount = Boolean(
  process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_PRIVATE_KEY &&
    process.env.FIREBASE_CLIENT_EMAIL
);

const resolveServiceAccountPath = () => {
  const serviceAccountPath =
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH || process.env.GOOGLE_APPLICATION_CREDENTIALS;

  if (!serviceAccountPath) {
    return null;
  }

  return path.isAbsolute(serviceAccountPath)
    ? serviceAccountPath
    : path.resolve(process.cwd(), serviceAccountPath);
};

const hasServiceAccountFile = (() => {
  const resolvedPath = resolveServiceAccountPath();
  return Boolean(resolvedPath && fs.existsSync(resolvedPath));
})();

const hasRealtimeDatabaseEmulator = Boolean(process.env.FIREBASE_DATABASE_EMULATOR_HOST);

const canUseRealtimeDatabase =
  hasInlineServiceAccount || hasServiceAccountFile || hasRealtimeDatabaseEmulator;

let listenerStarted = false;
let pollTimer = null;
let lastEmittedSnapshots = new Map();

const normalizeNumber = (value) => {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const pickCoordinate = (value, keys) => {
  for (const key of keys) {
    const normalized = normalizeNumber(value?.[key]);
    if (normalized !== null) {
      return normalized;
    }
  }

  return null;
};

const normalizeBusPayload = (busKey, value = {}) => {
  const lat = pickCoordinate(value, ['lat', 'latitude']);
  const lng = pickCoordinate(value, ['lng', 'lon', 'longitude']);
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

const resolveBusIdentity = (busDoc, payload) => {
  if (busDoc) {
    const busData = typeof busDoc.data === 'function' ? busDoc.data() || {} : {};
    return {
      busId: busDoc.id,
      busNumber: busData.externalBusId || payload.busNumber || busData.busNumber || busDoc.id,
      externalBusId: busData.externalBusId || payload.busId || payload.busNumber || null
    };
  }

  return {
    busId: payload.busId || payload.busNumber,
    busNumber: payload.busNumber || payload.busId,
    externalBusId: payload.busId || null
  };
};

const upsertBusRecord = async (payload) => {
  const currentLocation = buildCurrentLocation(payload);
  const busDoc = await findBusDoc(payload.busNumber);
  const stableBusDocId = String(payload.busId || payload.busNumber).trim();
  const busIdentity = resolveBusIdentity(busDoc, payload);

  if (busDoc) {
    await busDoc.ref.set(
      {
        busNumber: busIdentity.busNumber,
        externalBusId: busIdentity.externalBusId,
        driverName: payload.driver,
        currentLocation,
        status: 'active',
        updatedAt: payload.timestamp
      },
      { merge: true }
    );

    return busIdentity;
  }

  const docRef = collections.buses.doc(stableBusDocId);
  await docRef.set({
    busNumber: busIdentity.busNumber,
    plateNumber: null,
    capacity: 0,
    model: '',
    year: new Date().getFullYear(),
    status: 'active',
    driverName: payload.driver,
    externalBusId: busIdentity.externalBusId,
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

  return busIdentity;
};

const emitBusLocation = (io, payload, busIdentity = {}) => {
  const canonicalPayload = {
    ...payload,
    busId: busIdentity.busId || payload.busId,
    busNumber: busIdentity.busNumber || payload.busNumber
  };

  setLatestBusLocation(canonicalPayload);

  const roomPayload = {
    busId: canonicalPayload.busId,
    busNumber: canonicalPayload.busNumber,
    driverId: null,
    driver: canonicalPayload.driver,
    lat: canonicalPayload.lat,
    lng: canonicalPayload.lng,
    lon: canonicalPayload.lng,
    speed: canonicalPayload.speed ?? null,
    heading: canonicalPayload.heading ?? null,
    accuracy: canonicalPayload.accuracy ?? null,
    timestamp: canonicalPayload.timestamp,
    source: canonicalPayload.source
  };

  const rooms = getBusRoomNames({ busId: canonicalPayload.busId, busNumber: canonicalPayload.busNumber });
  logger.info(`Emitting bus-location for busId=${canonicalPayload.busId} busNumber=${canonicalPayload.busNumber} to rooms=${rooms.join(',')}`);
  if (rooms.length === 0) {
    io.emit('bus-location', roomPayload);
    return;
  }

  rooms.forEach((room) => {
    io.to(room).emit('bus-location', roomPayload);
  });
};

const handleSnapshot = async (io, snapshot) => {
  logger.info(`RTDB snapshot received for key=${snapshot.key}`);
  const rawVal = snapshot.val && typeof snapshot.val === 'function' ? snapshot.val() : snapshot.val;
  try {
    logger.debug && logger.debug(`RTDB snapshot value: ${JSON.stringify(rawVal).slice(0,1000)}`);
  } catch (err) {
    // ignore serialization errors
  }

  const payload = normalizeBusPayload(snapshot.key, snapshot.val());

  if (payload.lat === null || payload.lng === null) {
    return;
  }

  const busIdentity = await upsertBusRecord(payload);
  emitBusLocation(io, payload, busIdentity);
};

const emitPolledBus = async (io, busKey, value, { syncFirestore } = { syncFirestore: false }) => {
  const payload = normalizeBusPayload(busKey, value);

  if (payload.lat === null || payload.lng === null) {
    return;
  }

  const snapshotKey = `${payload.busId}:${payload.lat}:${payload.lng}:${payload.timestamp}`;
  if (lastEmittedSnapshots.get(payload.busId) === snapshotKey) {
    return;
  }

  lastEmittedSnapshots.set(payload.busId, snapshotKey);

  let busIdentity = null;

  if (syncFirestore) {
    try {
      busIdentity = await upsertBusRecord(payload);
    } catch (error) {
      logger.warn(
        'Firebase RTDB polling could not sync Firestore bus record, continuing with socket emit:',
        error.message
      );
    }
  }

  if (!busIdentity) {
    const busDoc = await findBusDoc(payload.busNumber);
    busIdentity = resolveBusIdentity(busDoc, payload);
  }

  emitBusLocation(io, payload, busIdentity);
};

const pollFirebaseBusData = async (io) => {
  if (!normalizedFirebaseDatabaseURL) {
    logger.warn('Firebase RTDB polling skipped: FIREBASE_DATABASE_URL is missing.');
    return;
  }

  const response = await fetch(`${normalizedFirebaseDatabaseURL}/${busesRefPath}.json`);

  if (!response.ok) {
    throw new Error(`Firebase RTDB poll failed with status ${response.status}`);
  }

  const data = await response.json();

  if (!data) {
    return;
  }

  if (typeof data === 'object' && !Array.isArray(data) && ('lat' in data || 'lng' in data || 'lon' in data)) {
    await emitPolledBus(io, data.busId || data.busNumber || 'bus', data, { syncFirestore: false });
    return;
  }

  await Promise.all(
    Object.entries(data).map(async ([busKey, value]) => {
      if (!value || typeof value !== 'object') {
        return;
      }

      await emitPolledBus(io, busKey, value, { syncFirestore: false });
    })
  );
};

const startFirebasePollingFallback = (io) => {
  if (pollTimer) {
    return;
  }

  if (!normalizedFirebaseDatabaseURL) {
    logger.info('Firebase RTDB polling fallback disabled: no FIREBASE_DATABASE_URL configured.');
    return;
  }

  const runPoll = async () => {
    try {
      await pollFirebaseBusData(io);
    } catch (error) {
      logger.error('Firebase RTDB polling error:', error);
    }
  };

  runPoll();
  pollTimer = setInterval(runPoll, pollIntervalMs);
  logger.info(`Firebase RTDB polling fallback enabled for /${busesRefPath} every ${pollIntervalMs}ms`);
};

const startFirebaseBusTracker = (io) => {
  if (listenerStarted) {
    return;
  }

  if (!canUseRealtimeDatabase) {
    startFirebasePollingFallback(io);
    return;
  }

  listenerStarted = true;
  const busesRef = admin.database().ref(busesRefPath);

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