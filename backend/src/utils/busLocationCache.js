const normalizeLocationKey = (value) => {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return null;
  }

  const normalized = String(value).trim().toLowerCase();
  return normalized || null;
};

const latestBusLocations = new Map();

const makeCacheKeys = ({ busId, busNumber } = {}) => {
  const keys = [];
  const normalizedBusId = normalizeLocationKey(busId);
  const normalizedBusNumber = normalizeLocationKey(busNumber);

  if (normalizedBusId) {
    keys.push(normalizedBusId);
  }

  if (normalizedBusNumber) {
    keys.push(normalizedBusNumber);
  }

  return [...new Set(keys)];
};

const setLatestBusLocation = (payload) => {
  const keys = makeCacheKeys(payload);

  keys.forEach((key) => {
    latestBusLocations.set(key, payload);
  });
};

const getLatestBusLocation = (payload) => {
  const keys = makeCacheKeys(payload);

  for (const key of keys) {
    if (latestBusLocations.has(key)) {
      return latestBusLocations.get(key);
    }
  }

  return null;
};

module.exports = {
  getLatestBusLocation,
  setLatestBusLocation
};