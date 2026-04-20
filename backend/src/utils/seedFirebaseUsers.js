require('dotenv').config();

const admin = require('../services/firebaseAdmin');
const { collections } = require('../services/firestore');

function hasInlineServiceAccount() {
  return Boolean(
    process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY
  );
}

function hasAdcCredentials() {
  return Boolean(
    process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.FIREBASE_SERVICE_ACCOUNT_PATH
  );
}

function validateFirebaseCredentials() {
  if (hasInlineServiceAccount() || hasAdcCredentials()) {
    return;
  }

  throw new Error(
    'Firebase credentials are missing. Set GOOGLE_APPLICATION_CREDENTIALS to a service-account JSON file path, or set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY in backend/.env.'
  );
}

const TEST_USERS = [
  {
    email: 'parent@gmail.com',
    password: 'parent1234',
    role: 'parent',
    fullName: 'Parent Demo'
  },
  {
    email: 'person1@gmail.com',
    password: '12341234',
    role: 'parent',
    fullName: 'Parent One'
  },
  {
    email: 'person2@gmail.com',
    password: '23452345',
    role: 'parent',
    fullName: 'Parent Two'
  },
  {
    email: 'person3@gmail.com',
    // User did not provide a password for person3; using a deterministic default.
    password: '34563456',
    role: 'parent',
    fullName: 'Parent Three'
  },
  {
    email: 'driver@gmail.com',
    password: 'driver1234',
    role: 'driver',
    fullName: 'Driver Demo'
  },
  {
    email: 'driver1@gmail.com',
    password: 'driver1',
    role: 'driver',
    fullName: 'Driver One'
  },
  {
    email: 'driver2@gmail.com',
    password: 'driver2',
    role: 'driver',
    fullName: 'Driver Two'
  },
  {
    email: 'admin@gmail.com',
    password: 'admin1234',
    role: 'admin',
    fullName: 'Admin User'
  }
];

async function upsertAuthUser({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  try {
    const existing = await admin.auth().getUserByEmail(normalizedEmail);
    await admin.auth().updateUser(existing.uid, { password, email: normalizedEmail });
    return { uid: existing.uid, created: false };
  } catch (error) {
    if (error && error.code !== 'auth/user-not-found') {
      throw error;
    }

    const created = await admin.auth().createUser({
      email: normalizedEmail,
      password,
      emailVerified: true,
      disabled: false
    });

    return { uid: created.uid, created: true };
  }
}

async function upsertFirestoreUser({ uid, email, role, fullName }) {
  const normalizedEmail = email.trim().toLowerCase();
  const snapshot = await collections.users.where('email', '==', normalizedEmail).limit(1).get();
  const now = new Date().toISOString();

  const payload = {
    email: normalizedEmail,
    fullName,
    role,
    firebaseUid: uid,
    isActive: true,
    isVerified: true,
    language: 'en',
    updatedAt: now
  };

  if (snapshot.empty) {
    await collections.users.doc(uid).set({
      ...payload,
      createdAt: now,
      loginHistory: []
    });
    return { created: true };
  }

  await snapshot.docs[0].ref.set(payload, { merge: true });
  return { created: false };
}

async function seedUsers() {
  validateFirebaseCredentials();
  console.log('Seeding Firebase Auth + Firestore test users...');

  for (const user of TEST_USERS) {
    const authResult = await upsertAuthUser(user);
    const firestoreResult = await upsertFirestoreUser({
      uid: authResult.uid,
      email: user.email,
      role: user.role,
      fullName: user.fullName
    });

    console.log(
      `[${user.role}] ${user.email} -> auth:${authResult.created ? 'created' : 'updated'}, firestore:${firestoreResult.created ? 'created' : 'updated'}`
    );
  }

  console.log('Done. Test login users are ready.');
}

seedUsers()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Failed to seed Firebase users:', error.message || error);
    process.exit(1);
  });
