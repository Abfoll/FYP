const admin = require('../services/firebaseAdmin');
const { collections, serializeDoc } = require('../services/firestore');
const { ErrorResponse } = require('../utils/errorResponse');
const {
  demoLoginEnabled,
  sanitizeDemoUser,
  validateDemoCredentials,
  createDemoToken
} = require('../config/demoUsers');
const {
  isFirestoreUnavailableError,
  findLocalUserByEmail,
  updateLocalUser
} = require('../services/localUserStore');

const sanitizeUser = (userDoc) => {
  const user = userDoc && userDoc.toJSON ? userDoc.toJSON() : { ...userDoc };
  delete user.password;
  delete user.twoFactorSecret;
  delete user.verificationToken;
  delete user.passwordResetToken;
  return user;
};

const loadUserByEmail = async (email) => {
  try {
    const snapshot = await collections.users.where('email', '==', email).limit(1).get();

    if (snapshot.empty) {
      return null;
    }

    return snapshot.docs[0];
  } catch (err) {
    if (!isFirestoreUnavailableError(err)) {
      throw err;
    }

    return findLocalUserByEmail(email);
  }
};

exports.firebaseLogin = async (req, res, next) => {
  try {
    const { idToken } = req.body || {};

    if (!idToken) {
      return next(new ErrorResponse('Firebase ID token is required', 400));
    }

    let decoded;
    try {
      decoded = await admin.auth().verifyIdToken(idToken);
    } catch (_error) {
      return next(new ErrorResponse('Invalid Firebase token', 401));
    }

    if (!decoded.email) {
      return next(new ErrorResponse('Firebase account must have an email address', 400));
    }

    const email = decoded.email.toLowerCase();
    const userDoc = await loadUserByEmail(email);

    if (!userDoc) {
      return next(new ErrorResponse('Account not found. Please ask admin to register your account first.', 403));
    }

    const user = userDoc && userDoc.ref ? serializeDoc(userDoc) : userDoc;

    if (user.firebaseUid && user.firebaseUid !== decoded.uid) {
      return next(new ErrorResponse('This email is linked to a different Firebase account', 403));
    }

    if (!user.isActive) {
      return next(new ErrorResponse('Your account is inactive. Contact admin.', 403));
    }

    if (user.role !== 'admin' && !user.isVerified) {
      return next(new ErrorResponse('Your account is pending admin approval.', 403));
    }

    const loginHistory = Array.isArray(user.loginHistory) ? [...user.loginHistory] : [];
    loginHistory.unshift({
      ip: req.ip,
      userAgent: req.get('user-agent')
    });
    if (loginHistory.length > 20) {
      loginHistory.length = 20;
    }

    const updatePayload = {
      firebaseUid: user.firebaseUid || decoded.uid,
      lastLogin: new Date().toISOString(),
      loginHistory
    };

    let refreshedUser;
    if (userDoc && userDoc.ref) {
      await userDoc.ref.set(updatePayload, { merge: true });
      refreshedUser = serializeDoc(await userDoc.ref.get());
    } else {
      refreshedUser = updateLocalUser(user.id || user._id, updatePayload);
    }

    res.status(200).json({
      success: true,
      token: idToken,
      refreshToken: null,
      user: sanitizeUser(refreshedUser)
    });
  } catch (error) {
    next(error);
  }
};

exports.logout = async (req, res) => {
  res.status(200).json({ success: true });
};

exports.demoLogin = async (req, res, next) => {
  try {
    if (!demoLoginEnabled()) {
      return next(new ErrorResponse('Demo login is disabled', 403));
    }

    const { email, password } = req.body || {};

    if (!email || !password) {
      return next(new ErrorResponse('Email and password are required', 400));
    }

    const matchedUser = validateDemoCredentials(email, password);

    if (!matchedUser) {
      return next(new ErrorResponse('Invalid email or password', 401));
    }

    const user = sanitizeDemoUser(matchedUser);

    // Ensure demo user exists in local store for persistence
    const { findLocalUserByEmail, createLocalUser, updateLocalUser } = require('../services/localUserStore');
    const existingLocal = findLocalUserByEmail(user.email);
    if (!existingLocal) {
      createLocalUser({
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        isVerified: true,
        isActive: true
      });
    }

    res.status(200).json({
      success: true,
      token: createDemoToken(user.email),
      refreshToken: null,
      user
    });
  } catch (error) {
    next(error);
  }
};