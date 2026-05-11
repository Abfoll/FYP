// backend/src/middleware/auth.js
const admin = require('../services/firebaseAdmin');
const { collections, serializeDoc, normalizeValue } = require('../services/firestore');
const { ErrorResponse } = require('../utils/errorResponse');
const logger = require('../utils/logger');
const {
  demoLoginEnabled,
  findDemoUserByEmail,
  sanitizeDemoUser,
  parseDemoToken
} = require('../config/demoUsers');
const {
  isFirestoreUnavailableError,
  findLocalUserByFirebaseUid,
  createLocalUser
} = require('../services/localUserStore');

const getBearerToken = (req) => {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    return req.headers.authorization.split(' ')[1];
  }

  return req.cookies?.token || null;
};

const loadCurrentUser = async (decoded) => {
  const firebaseUid = decoded.uid;
  const email = decoded.email || '';
  
  try {
    const snapshot = await collections.users.where('firebaseUid', '==', firebaseUid).limit(1).get();

    if (snapshot.empty) {
      return null;
    }

    return serializeDoc(snapshot.docs[0]);
  } catch (err) {
    if (!isFirestoreUnavailableError(err)) {
      throw err;
    }

    logger.warn('Firestore unavailable, checking local user store for firebaseUid:', firebaseUid);
    const localUser = findLocalUserByFirebaseUid(firebaseUid);
    if (localUser) {
      return localUser;
    }

    // Fallback: If user has a demo admin email, create them as admin in local store
    if (email && demoLoginEnabled()) {
      const demoUser = findDemoUserByEmail(email);
      if (demoUser && demoUser.role === 'admin') {
        logger.info('Creating bootstrap admin user in local store:', email);
        return createLocalUser({
          fullName: demoUser.fullName,
          email: demoUser.email,
          role: 'admin',
          firebaseUid,
          isVerified: true,
          isActive: true
        });
      }
    }

    return null;
  }
};

// Protect routes - verify Firebase ID token
exports.protect = async (req, res, next) => {
  try {
    const token = getBearerToken(req);

    if (!token) {
      return next(new ErrorResponse('Not authorized to access this route', 401));
    }

    // Support local demo credentials in non-production environments.
    if (demoLoginEnabled()) {
      const demoEmail = parseDemoToken(token);
      if (demoEmail) {
        const demoUser = findDemoUserByEmail(demoEmail);
        if (!demoUser) {
          return next(new ErrorResponse('Invalid demo token', 401));
        }

        req.user = normalizeValue(sanitizeDemoUser(demoUser));
        req.firebaseUser = null;
        return next();
      }
    }

    try {
      const decoded = await admin.auth().verifyIdToken(token);
      const user = await loadCurrentUser(decoded);

      if (!user) {
        return next(new ErrorResponse('Account not found. Please ask admin to register your account first.', 403));
      }

      if (!user.isActive) {
        return next(new ErrorResponse('Account deactivated', 401));
      }

      if (user.role !== 'admin' && !user.isVerified) {
        return next(new ErrorResponse('Your account is pending admin approval.', 403));
      }

      req.user = normalizeValue(user);
      req.firebaseUser = decoded;
      next();
    } catch (err) {
      if (err.code === 'auth/id-token-expired') {
        return next(new ErrorResponse('Token expired', 401));
      }
      if (err.code === 'auth/argument-error' || err.code === 'auth/invalid-id-token') {
        return next(new ErrorResponse('Invalid token', 401));
      }
      throw err;
    }
  } catch (error) {
    logger.error('Auth middleware error:', error);
    next(new ErrorResponse('Authentication error', 500));
  }
};

// Authorize by roles
exports.authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      logger.warn('Authorization failed: No user in request');
      return next(new ErrorResponse('Not authorized', 401));
    }

    if (!roles.includes(req.user.role)) {
      logger.warn(`Authorization failed: User role "${req.user.role}" not in allowed roles [${roles.join(', ')}]. Email: ${req.user.email}`);
      return next(new ErrorResponse(`Role ${req.user.role} not authorized to access this route`, 403));
    }

    next();
  };
};

// Optional authentication (doesn't require token)
exports.optionalAuth = async (req, res, next) => {
  try {
    const token = getBearerToken(req);

    if (token) {
      if (demoLoginEnabled()) {
        const demoEmail = parseDemoToken(token);
        if (demoEmail) {
          const demoUser = findDemoUserByEmail(demoEmail);
          if (demoUser) {
            req.user = normalizeValue(sanitizeDemoUser(demoUser));
            req.firebaseUser = null;
            return next();
          }
        }
      }

      try {
        const decoded = await admin.auth().verifyIdToken(token);
        const user = await loadCurrentUser(decoded);

        if (user) {
          req.user = normalizeValue(user);
          req.firebaseUser = decoded;
        }
      } catch (err) {
        // Token invalid, but that's ok for optional auth
      }
    }

    next();
  } catch (error) {
    next(error);
  }
};

// Check if user is owner of resource
exports.isOwner = () => async (req, res, next) => {
  try {
    if (!req.user) {
      return next(new ErrorResponse('Not authorized to access this resource', 401));
    }

    const resourceOwnerId = req.resourceOwnerId || req.params.ownerId || req.body.ownerId;
    let isOwner = Boolean(resourceOwnerId && String(resourceOwnerId) === String(req.user.id));

    if (req.user.role === 'admin') {
      isOwner = true;
    }

    if (!isOwner) {
      return next(new ErrorResponse('Not authorized to access this resource', 403));
    }

    next();
  } catch (error) {
    next(error);
  }
};