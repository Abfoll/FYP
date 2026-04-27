const admin = require('./firebaseAdmin');

const db = admin.firestore();

const collections = {
  users: db.collection('users'),
  driverStates: db.collection('driverStates'),
  trips: db.collection('trips'),
  buses: db.collection('buses'),
  routes: db.collection('routes'),
  students: db.collection('students'),
  notifications: db.collection('notifications'),
  comments: db.collection('comments')
};

const normalizeValue = (value) => {
  if (value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(normalizeValue);
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof value === 'object') {
    if (typeof value.toDate === 'function' && typeof value.seconds === 'number') {
      return value.toDate().toISOString();
    }

    return Object.fromEntries(
      Object.entries(value).map(([key, entryValue]) => [key, normalizeValue(entryValue)])
    );
  }

  return value;
};

const serializeDoc = (doc) => {
  if (!doc || !doc.exists) {
    return null;
  }

  return normalizeValue({ id: doc.id, ...doc.data() });
};

const serializeQuery = (snapshot) => snapshot.docs.map(serializeDoc).filter(Boolean);

module.exports = {
  admin,
  db,
  collections,
  serializeDoc,
  serializeQuery,
  normalizeValue
};