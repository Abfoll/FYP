const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');

const serviceAccountPath =
  process.env.FIREBASE_SERVICE_ACCOUNT_PATH || process.env.GOOGLE_APPLICATION_CREDENTIALS;

const hasServiceAccountConfig =
  Boolean(String(process.env.FIREBASE_PROJECT_ID || '').trim()) &&
  Boolean(String(process.env.FIREBASE_PRIVATE_KEY || '').trim()) &&
  Boolean(String(process.env.FIREBASE_CLIENT_EMAIL || '').trim());

const firebaseProjectId = process.env.FIREBASE_PROJECT_ID || undefined;
const firebaseDatabaseURL =
  process.env.FIREBASE_DATABASE_URL ||
  (firebaseProjectId ? `https://${firebaseProjectId}-default-rtdb.firebaseio.com` : undefined);

const loadServiceAccountFromPath = () => {
  if (!serviceAccountPath) {
    return null;
  }

  const resolvedPath = path.isAbsolute(serviceAccountPath)
    ? serviceAccountPath
    : path.resolve(process.cwd(), serviceAccountPath);

  if (!fs.existsSync(resolvedPath)) {
    console.warn(
      `[firebase] Service account file not found at ${resolvedPath}. Falling back to default initialization.`
    );
    return null;
  }

  // Resolve from current working directory if the provided path is relative.
  // eslint-disable-next-line global-require, import/no-dynamic-require
  return require(resolvedPath);
};

if (!admin.apps.length) {
  if (serviceAccountPath) {
    const serviceAccount = loadServiceAccountFromPath();

    if (serviceAccount) {
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        databaseURL: firebaseDatabaseURL
      });
    } else {
      admin.initializeApp({ projectId: firebaseProjectId, databaseURL: firebaseDatabaseURL });
    }
  } else if (hasServiceAccountConfig) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL
      }),
      databaseURL: firebaseDatabaseURL
    });
  } else {
    admin.initializeApp({ projectId: firebaseProjectId, databaseURL: firebaseDatabaseURL });
  }
}

module.exports = admin;