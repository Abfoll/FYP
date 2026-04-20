const admin = require('firebase-admin');
const path = require('path');

const serviceAccountPath =
  process.env.FIREBASE_SERVICE_ACCOUNT_PATH || process.env.GOOGLE_APPLICATION_CREDENTIALS;

const hasServiceAccountConfig =
  process.env.FIREBASE_PROJECT_ID &&
  process.env.FIREBASE_PRIVATE_KEY &&
  process.env.FIREBASE_CLIENT_EMAIL;

const loadServiceAccountFromPath = () => {
  if (!serviceAccountPath) {
    return null;
  }

  const resolvedPath = path.isAbsolute(serviceAccountPath)
    ? serviceAccountPath
    : path.resolve(process.cwd(), serviceAccountPath);

  // Resolve from current working directory if the provided path is relative.
  // eslint-disable-next-line global-require, import/no-dynamic-require
  return require(resolvedPath);
};

if (!admin.apps.length) {
  if (hasServiceAccountConfig) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL
      })
    });
  } else if (serviceAccountPath) {
    admin.initializeApp({
      credential: admin.credential.cert(loadServiceAccountFromPath())
    });
  } else {
    admin.initializeApp();
  }
}

module.exports = admin;