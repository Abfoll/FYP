const { collections, serializeDoc, serializeQuery } = require('../services/firestore');
const { ErrorResponse } = require('../utils/errorResponse');
const {
  isFirestoreUnavailableError,
  createLocalUser,
  findLocalUserByEmail,
  findLocalUserByPhone,
  findLocalUserById,
  listLocalUsers,
  updateLocalUser,
  deleteLocalUser
} = require('../services/localUserStore');

const sanitizeUser = (userDoc) => {
  const user = userDoc && userDoc.toJSON ? userDoc.toJSON() : { ...userDoc };
  delete user.password;
  delete user.twoFactorSecret;
  delete user.verificationToken;
  delete user.passwordResetToken;
  return user;
};

exports.createUser = async (req, res, next) => {
  try {
    const { fullName, email, phone, password, role = 'parent' } = req.body || {};
    
    console.log('=== CREATE USER REQUEST ===');
    console.log('Email:', email);
    console.log('Full Name:', fullName);
    console.log('Role:', role);

    // Basic validation
    const validator = require('validator');
    if (!fullName || String(fullName).trim().length < 3) {
      console.log('Validation failed: fullName too short');
      return next(new ErrorResponse('Full name is required and must be at least 3 characters.', 400));
    }

    if (!email || !validator.isEmail(String(email))) {
      console.log('Validation failed: invalid email');
      return next(new ErrorResponse('A valid email address is required.', 400));
    }

    if (!phone || !/^([+]?251|0)?9\d{8}$/.test(String(phone))) {
      console.log('Validation failed: invalid phone');
      return next(new ErrorResponse('A valid Ethiopian phone number is required (e.g. 09xxxxxxxx).', 400));
    }

    if (password && String(password).length > 0 && String(password).length < 8) {
      console.log('Validation failed: password too short');
      return next(new ErrorResponse('Password must be at least 8 characters long.', 400));
    }

    const normalizedEmail = String(email).toLowerCase();
    console.log('Checking for duplicate email:', normalizedEmail);

    // Check duplicates
    let existingByEmail = null;
    try {
      existingByEmail = await collections.users.where('email', '==', normalizedEmail).limit(1).get();
    } catch (err) {
      console.log('Firestore email check failed (expected if Firestore unavailable):', err?.message);
    }

    if ((existingByEmail && !existingByEmail.empty) || findLocalUserByEmail(normalizedEmail)) {
      console.log('Email already exists');
      return next(new ErrorResponse('An account with this email already exists.', 409));
    }

    let existingByPhone = null;
    try {
      existingByPhone = await collections.users.where('phone', '==', String(phone)).limit(1).get();
    } catch (err) {
      console.log('Firestore phone check failed (expected if Firestore unavailable):', err?.message);
    }

    if ((existingByPhone && !existingByPhone.empty) || findLocalUserByPhone(String(phone))) {
      console.log('Phone already exists');
      return next(new ErrorResponse('An account with this phone number already exists.', 409));
    }

    console.log('Validation passed, creating user...');

    // Create Firebase Auth user (optional - if it fails, we continue with local store)
    let firebaseUid = null;
    try {
      console.log('Attempting Firebase Auth creation...');
      const firebaseAdmin = require('../services/firebaseAdmin');
      try {
        const userRecord = await firebaseAdmin.auth().createUser({
          email: normalizedEmail,
          password: password || Math.random().toString(36).slice(-8),
          displayName: fullName,
          phoneNumber: String(phone)
        });
        firebaseUid = userRecord.uid;
        console.log('Firebase Auth user created successfully:', firebaseUid);
      } catch (firebaseError) {
        // If Firebase conflicts with email, the account might already exist there
        if (firebaseError && firebaseError.code === 'auth/email-already-exists') {
          console.info('Email already registered in Firebase, will use existing account:', normalizedEmail);
        } else {
          console.warn('Firebase Auth not available (credentials missing or service down), creating user locally only:', firebaseError && firebaseError.message);
        }
        // Continue without Firebase - we'll use local store
      }
    } catch (err) {
      console.warn('Firebase Admin SDK error, creating user locally:', err && err.message);
      // Continue - Firebase is optional
    }

    const payload = {
      fullName: String(fullName).trim(),
      email: normalizedEmail,
      phone: String(phone),
      role,
      isVerified: true,
      isActive: true,
      firebaseUid: firebaseUid || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    console.log('Payload to save:', JSON.stringify(payload, null, 2));

    let created;
    let usedFirestore = false;
    
    try {
      console.log('Attempting Firestore write...');
      const newDocRef = await collections.users.add(payload);
      const savedDoc = await newDocRef.get();
      if (savedDoc && savedDoc.exists) {
        created = serializeDoc(savedDoc);
        usedFirestore = true;
        console.log('User saved to Firestore successfully');
      }
    } catch (err) {
      console.warn('Firestore write failed, falling back to local store:', err && err.message);
    }

    // If Firestore didn't work, use local store
    if (!usedFirestore) {
      try {
        console.log('Creating user in local store...');
        created = createLocalUser(payload);
        console.log('User created in local store:', created);
      } catch (localErr) {
        console.error('Failed to create user in local store:', localErr && localErr.message);
        return next(new ErrorResponse('Failed to create user account. Please check server logs.', 500));
      }
    }

    console.log('User creation successful, sending response...');

    // Ensure parent account is synced to Firebase if it was created in local store
    if (!usedFirestore && role === 'parent') {
      try {
        console.log('Syncing parent account to Firebase Firestore...');
        const syncResults = await syncLocalUserToFirebase(created);
        if (syncResults.success) {
          console.log('Parent account successfully synced to Firebase:', syncResults.firestoreId);
          created.id = syncResults.firestoreId || created.id;
        } else {
          console.warn('Background sync to Firebase scheduled for parent:', created.id);
        }
      } catch (syncErr) {
        console.warn('Could not sync parent to Firebase immediately:', syncErr && syncErr.message);
        // Schedule background sync
        scheduleFirebaseSync(created, 'parent');
      }
    }

    // Generate a password reset link and send invite email (if Firebase created) - optional if Redis unavailable
    try {
      console.log('Attempting to send invitation email...');
      const Queue = require('bull');
      const firebaseAdmin = require('../services/firebaseAdmin');
      let notificationQueue = null;
      
      try {
        notificationQueue = new Queue('notifications', { 
          redis: { 
            host: process.env.REDIS_HOST || 'localhost', 
            port: process.env.REDIS_PORT || 6379 
          } 
        });
        console.log('Notification queue created');
      } catch (queueErr) {
        console.warn('Notification queue unavailable (Redis may not be running):', queueErr && queueErr.message);
      }

      if (notificationQueue) {
        const { inviteTemplate } = require('../services/emailTemplates');
        
        try {
          if (firebaseUid) {
            try {
              const resetLink = await firebaseAdmin.auth().generatePasswordResetLink(normalizedEmail);
              const { subject, html } = inviteTemplate(payload.fullName, resetLink);
              await notificationQueue.add('send-email', { email: normalizedEmail, subject, body: html });
              console.log('Invitation email queued with reset link');
            } catch (resetErr) {
              console.warn('Could not generate Firebase reset link:', resetErr && resetErr.message);
            }
          } else if (password) {
            // Fallback: email temporary credentials (simple template)
            const subject = 'School Bus Tracker account created';
            const body = `Hello ${payload.fullName},<br/><br/>An admin created an account for you.<br/>Temporary password: <strong>${password}</strong><br/>Please change it after signing in.`;
            await notificationQueue.add('send-email', { email: normalizedEmail, subject, body });
            console.log('Temporary password email queued');
          }
        } catch (emailErr) {
          console.warn('Invite email enqueue failed:', emailErr && emailErr.message);
        }
      }
    } catch (err) {
      console.warn('Email notification system error:', err && err.message);
    }

    console.log('=== USER CREATION COMPLETE ===');
    
    const sanitized = sanitizeUser(created);
    console.log('Sanitized user:', JSON.stringify(sanitized, null, 2));

    // Indicate where the user was persisted so the client can react accordingly
    const savedTo = usedFirestore ? 'firestore' : 'local';

    // Send response immediately - don't wait for email queue
    res.status(201).json({ success: true, user: sanitized, savedTo });
    console.log('Response sent successfully, savedTo:', savedTo);

    // Send email in background (don't await)
    setImmediate(() => {
      try {
        const Queue = require('bull');
        const firebaseAdmin = require('../services/firebaseAdmin');
        let notificationQueue = null;
        
        try {
          notificationQueue = new Queue('notifications', { 
            redis: { 
              host: process.env.REDIS_HOST || 'localhost', 
              port: process.env.REDIS_PORT || 6379 
            } 
          });
          console.log('Background: Notification queue created');
        } catch (queueErr) {
          console.warn('Background: Notification queue unavailable:', queueErr && queueErr.message);
          return;
        }

        if (notificationQueue) {
          const { inviteTemplate } = require('../services/emailTemplates');
          
          try {
            if (firebaseUid) {
              try {
                firebaseAdmin.auth().generatePasswordResetLink(normalizedEmail).then((resetLink) => {
                  const { subject, html } = inviteTemplate(payload.fullName, resetLink);
                  notificationQueue.add('send-email', { email: normalizedEmail, subject, body: html });
                  console.log('Background: Invitation email queued with reset link');
                }).catch((resetErr) => {
                  console.warn('Background: Could not generate Firebase reset link:', resetErr && resetErr.message);
                });
              } catch (resetErr) {
                console.warn('Background: Could not generate Firebase reset link:', resetErr && resetErr.message);
              }
            } else if (password) {
              // Fallback: email temporary credentials (simple template)
              const subject = 'School Bus Tracker account created';
              const body = `Hello ${payload.fullName},<br/><br/>An admin created an account for you.<br/>Temporary password: <strong>${password}</strong><br/>Please change it after signing in.`;
              notificationQueue.add('send-email', { email: normalizedEmail, subject, body });
              console.log('Background: Temporary password email queued');
            }
          } catch (emailErr) {
            console.warn('Background: Invite email enqueue failed:', emailErr && emailErr.message);
          }
        }
      } catch (err) {
        console.warn('Background: Email notification system error:', err && err.message);
      }
    });
  } catch (error) {
    console.error('=== CREATE USER ERROR ===');
    console.error('Error message:', error?.message);
    console.error('Error code:', error?.code);
    console.error('Error stack:', error?.stack);
    next(error);
  }
};

// Controller to sync local parents to Firebase Firestore (admin endpoint)
exports.syncParentsToFirebase = async (req, res, next) => {
  try {
    console.log('=== SYNC PARENTS TO FIREBASE ===');
    
    // Get all local users
    const localUsers = listLocalUsers();
    const parentsToSync = localUsers.filter((user) => user.role === 'parent');

    if (parentsToSync.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'No local parents to sync',
        synced: 0,
        total: 0
      });
    }

    console.log(`Found ${parentsToSync.length} local parents to sync to Firebase`);

    let successCount = 0;
    let failCount = 0;
    const syncResults = [];

    // Sync each parent to Firebase
    for (const parent of parentsToSync) {
      try {
        const payload = {
          fullName: parent.fullName,
          email: parent.email,
          phone: parent.phone,
          role: 'parent',
          isVerified: parent.isVerified !== undefined ? parent.isVerified : true,
          isActive: parent.isActive !== undefined ? parent.isActive : true,
          firebaseUid: parent.firebaseUid || null,
          createdAt: parent.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        // Check if parent already exists in Firebase
        let existingDoc = null;
        try {
          const existingQuery = await collections.users
            .where('email', '==', parent.email)
            .limit(1)
            .get();
          
          if (!existingQuery.empty) {
            existingDoc = existingQuery.docs[0];
            console.log(`Parent ${parent.email} already exists in Firebase, updating...`);
            await existingDoc.ref.set(payload, { merge: true });
            successCount++;
            syncResults.push({ email: parent.email, status: 'updated' });
            continue;
          }
        } catch (checkErr) {
          console.warn(`Could not check if ${parent.email} exists:`, checkErr && checkErr.message);
        }

        // Create new parent in Firebase
        const newRef = await collections.users.add(payload);
        console.log(`Parent ${parent.email} synced to Firebase with ID: ${newRef.id}`);
        successCount++;
        syncResults.push({ email: parent.email, status: 'created', firestoreId: newRef.id });
      } catch (err) {
        console.error(`Failed to sync parent ${parent.email}:`, err && err.message);
        failCount++;
        syncResults.push({ email: parent.email, status: 'failed', error: err && err.message });
      }
    }

    console.log(`=== SYNC COMPLETE: ${successCount} succeeded, ${failCount} failed ===`);

    res.status(200).json({
      success: true,
      message: `Synced ${successCount} parents to Firebase${failCount > 0 ? `, ${failCount} failed` : ''}`,
      synced: successCount,
      failed: failCount,
      total: parentsToSync.length,
      details: syncResults
    });
  } catch (error) {
    console.error('=== SYNC PARENTS TO FIREBASE ERROR ===');
    console.error('Error message:', error?.message);
    next(error);
  }
};

// Helper function to sync local user to Firebase Firestore
const syncLocalUserToFirebase = async (userData) => {
  try {
    if (!userData || !userData.email) {
      throw new Error('Invalid user data for Firebase sync');
    }

    const payload = {
      fullName: userData.fullName,
      email: userData.email,
      phone: userData.phone,
      role: userData.role || 'parent',
      isVerified: userData.isVerified !== undefined ? userData.isVerified : true,
      isActive: userData.isActive !== undefined ? userData.isActive : true,
      firebaseUid: userData.firebaseUid || null,
      createdAt: userData.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const firestoreRef = await collections.users.add(payload);
    console.log('User synced to Firebase with ID:', firestoreRef.id);
    return { success: true, firestoreId: firestoreRef.id };
  } catch (err) {
    console.error('Failed to sync user to Firebase:', err && err.message);
    return { success: false, error: err && err.message };
  }
};

// Helper function to schedule background Firebase sync
const scheduleFirebaseSync = (userData, role = 'parent') => {
  try {
    const Queue = require('bull');
    const syncQueue = new Queue('firebase-sync', {
      redis: {
        host: process.env.REDIS_HOST || 'localhost',
        port: process.env.REDIS_PORT || 6379
      }
    });

    syncQueue.add('sync-user', { userData, role }, { delay: 5000, attempts: 3 });
    console.log('Firebase sync job scheduled for user:', userData.id);
  } catch (err) {
    console.warn('Could not schedule Firebase sync job:', err && err.message);
  }
};

exports.updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = req.body || {};

    let userDoc = null;
    let localUser = null;

    try {
      userDoc = await collections.users.doc(id).get();
      if (!userDoc.exists) {
        return next(new ErrorResponse('User not found', 404));
      }
    } catch (err) {
      if (!isFirestoreUnavailableError(err)) {
        throw err;
      }

      localUser = findLocalUserById(id);
      if (!localUser) {
        return next(new ErrorResponse('User not found', 404));
      }
    }
    const validator = require('validator');

    // Validate email if present
    if (updates.email && !validator.isEmail(String(updates.email))) {
      return next(new ErrorResponse('Provided email is not valid.', 400));
    }

    // Validate phone if present
    if (updates.phone && !/^([+]?251|0)?9\d{8}$/.test(String(updates.phone))) {
      return next(new ErrorResponse('Provided phone is not a valid Ethiopian phone number.', 400));
    }

    // Check uniqueness if changing email/phone
    if (updates.email) {
      const emailNorm = String(updates.email).toLowerCase();
      let existing = null;
      try {
        existing = await collections.users.where('email', '==', emailNorm).limit(1).get();
      } catch (err) {
        if (!isFirestoreUnavailableError(err)) {
          throw err;
        }
      }

      const localExisting = findLocalUserByEmail(emailNorm);
      if ((existing && !existing.empty && existing.docs[0].id !== id) || (localExisting && localExisting.id !== id && localExisting._id !== id)) {
        return next(new ErrorResponse('Another account already uses this email.', 409));
      }
    }

    if (updates.phone) {
      let existing = null;
      try {
        existing = await collections.users.where('phone', '==', String(updates.phone)).limit(1).get();
      } catch (err) {
        if (!isFirestoreUnavailableError(err)) {
          throw err;
        }
      }

      const localExisting = findLocalUserByPhone(String(updates.phone));
      if ((existing && !existing.empty && existing.docs[0].id !== id) || (localExisting && localExisting.id !== id && localExisting._id !== id)) {
        return next(new ErrorResponse('Another account already uses this phone number.', 409));
      }
    }

    updates.updatedAt = new Date().toISOString();

    // If email changed and user has firebaseUid, update Firebase Auth record and optionally send reset link
    const prev = userDoc ? serializeDoc(userDoc) : localUser;
    const firebaseAdmin = require('../services/firebaseAdmin');
    if (updates.email && prev.firebaseUid) {
      try {
        await firebaseAdmin.auth().updateUser(prev.firebaseUid, { email: String(updates.email).toLowerCase(), displayName: updates.fullName || prev.fullName });
        // generate reset link and email
        const resetLink = await firebaseAdmin.auth().generatePasswordResetLink(String(updates.email).toLowerCase());
        const Queue = require('bull');
        const notificationQueue = new Queue('notifications', { redis: { host: process.env.REDIS_HOST, port: process.env.REDIS_PORT } });
        const subject = 'Your account email was updated — set password';
        const body = `Hello ${updates.fullName || prev.fullName},<br/><br/>Your account email was updated by an admin. Click to set your password:<br/><br/><a href="${resetLink}">Set password</a>`;
        await notificationQueue.add('send-email', { email: String(updates.email).toLowerCase(), subject, body });
      } catch (err) {
        console.warn('Firebase update user warning:', err && err.message);
      }
    }

    let updated;
    try {
      if (userDoc) {
        await userDoc.ref.set(updates, { merge: true });
        updated = serializeDoc(await userDoc.ref.get());
      } else {
        updated = updateLocalUser(id, updates);
      }
    } catch (err) {
      if (!isFirestoreUnavailableError(err)) {
        throw err;
      }

      updated = updateLocalUser(id, updates);
    }
    res.status(200).json({ success: true, user: sanitizeUser(updated) });
  } catch (error) {
    next(error);
  }
};

exports.deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    let userDoc = null;
    let user = null;

    try {
      userDoc = await collections.users.doc(id).get();
      if (!userDoc.exists) {
        return next(new ErrorResponse('User not found', 404));
      }

      user = serializeDoc(userDoc);
    } catch (err) {
      if (!isFirestoreUnavailableError(err)) {
        throw err;
      }

      user = findLocalUserById(id);
      if (!user) {
        return next(new ErrorResponse('User not found', 404));
      }
    }
    // Attempt to remove Firebase Auth account if linked
    if (user.firebaseUid) {
      try {
        await require('../services/firebaseAdmin').auth().deleteUser(user.firebaseUid);
      } catch (err) {
        console.warn('Failed to delete firebase auth user:', err && err.message);
      }
    }

    if (userDoc) {
      await userDoc.ref.delete();
    } else {
      deleteLocalUser(id);
    }

    res.status(200).json({ success: true, message: 'User deleted' });
  } catch (error) {
    next(error);
  }
};

exports.listUsers = async (req, res, next) => {
  try {
    const { role, pending } = req.query;
    let users = [];
    try {
      const snapshot = await collections.users.orderBy('createdAt', 'desc').limit(200).get();
      users = serializeQuery(snapshot);
    } catch (err) {
      if (!isFirestoreUnavailableError(err)) {
        throw err;
      }

      users = listLocalUsers();
    }

    if (role) {
      users = users.filter((user) => user.role === role);
    }

    if (pending === 'true') {
      users = users.filter((user) => ['parent', 'driver'].includes(user.role) && !user.isVerified);
    }

    res.status(200).json({
      success: true,
      count: users.length,
      users: users.map(sanitizeUser)
    });
  } catch (error) {
    next(error);
  }
};

exports.updateUserApproval = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { isVerified, isActive } = req.body || {};

    let userDoc = null;
    let user = null;

    try {
      userDoc = await collections.users.doc(id).get();
      if (!userDoc.exists) {
        return next(new ErrorResponse('User not found', 404));
      }

      user = serializeDoc(userDoc);
    } catch (err) {
      if (!isFirestoreUnavailableError(err)) {
        throw err;
      }

      user = findLocalUserById(id);
      if (!user) {
        return next(new ErrorResponse('User not found', 404));
      }
    }

    if (user.role !== 'parent' && user.role !== 'driver') {
      return next(new ErrorResponse('Only parent and driver accounts can be approved here', 400));
    }

    const updates = {};

    if (typeof isVerified === 'boolean') {
      updates.isVerified = isVerified;
    }

    if (typeof isActive === 'boolean') {
      updates.isActive = isActive;
    }

    updates.updatedAt = new Date().toISOString();

    let updatedUser;
    if (userDoc) {
      await userDoc.ref.set(updates, { merge: true });
      updatedUser = serializeDoc(await userDoc.ref.get());
    } else {
      updatedUser = updateLocalUser(id, updates);
    }

    res.status(200).json({
      success: true,
      user: sanitizeUser(updatedUser)
    });
  } catch (error) {
    next(error);
  }
};

exports.getDashboardStats = async (req, res, next) => {
  try {
    let buses = [];
    let users = [];
    let states = [];
    let totalStudents = 0;

    try {
      const [busesSnap, studentsSnap, usersSnap, driverStatesSnap] = await Promise.all([
        collections.buses.get(),
        collections.students.get(),
        collections.users.get(),
        collections.driverStates.get()
      ]);

      buses = serializeQuery(busesSnap);
      users = serializeQuery(usersSnap);
      states = serializeQuery(driverStatesSnap);
      totalStudents = studentsSnap.size;
    } catch (err) {
      if (!isFirestoreUnavailableError(err)) {
        throw err;
      }

      users = listLocalUsers();
    }

    const activeBuses = buses.filter((bus) => bus.status === 'active').length;
    const activeParents = users.filter((user) => user.role === 'parent' && user.isActive !== false).length;

    const totalCompletedTrips = states.reduce((sum, state) => sum + Number(state?.stats?.totalCompletedTrips || 0), 0);
    const totalOnTimeTrips = states.reduce((sum, state) => sum + Number(state?.stats?.onTimeTrips || 0), 0);
    const onTimeRate = totalCompletedTrips
      ? Math.round((totalOnTimeTrips / totalCompletedTrips) * 100)
      : 100;

    res.status(200).json({
      success: true,
      activeBuses,
      totalStudents,
      activeParents,
      onTimeRate
    });
  } catch (error) {
    next(error);
  }
};

exports.getDashboardCharts = async (req, res, next) => {
  try {
    let trips = [];
    let routes = [];

    try {
      const [tripsSnap, routesSnap] = await Promise.all([
        collections.trips.get(),
        collections.routes.get()
      ]);

      trips = serializeQuery(tripsSnap);
      routes = serializeQuery(routesSnap);
    } catch (err) {
      if (!isFirestoreUnavailableError(err)) {
        throw err;
      }
    }
    const now = new Date();

    const tripVolume = Array.from({ length: 7 }).map((_, index) => {
      const day = new Date(now);
      day.setDate(now.getDate() - (6 - index));
      const dayKey = day.toISOString().slice(0, 10);

      const dayTrips = trips.filter((trip) => {
        const sourceDate = trip.startedAt || trip.createdAt;
        return sourceDate && String(sourceDate).slice(0, 10) === dayKey;
      });

      return {
        date: dayKey,
        morning: dayTrips.filter((trip) => trip.type === 'morning_pickup').length,
        afternoon: dayTrips.filter((trip) => trip.type !== 'morning_pickup').length
      };
    });

    const totalAttendance = trips.reduce((sum, trip) => sum + Number(trip.attendanceCount || 0), 0);
    const presentCount = trips.reduce((sum, trip) => sum + Number(trip.presentCount || 0), 0);
    const absentCount = Math.max(totalAttendance - presentCount, 0);

    const attendanceRate = [
      { name: 'Present', value: presentCount || 1 },
      { name: 'Absent', value: absentCount || 0 }
    ];

    const delayAnalysis = (routes.length ? routes : [{ id: 'route-1', name: 'Route 1' }]).slice(0, 6).map((route) => {
      const routeTrips = trips.filter((trip) => trip.routeId === route.id);
      const avgDelay = routeTrips.length
        ? Math.round(routeTrips.reduce((sum, trip) => sum + Number(trip.delayMinutes || 0), 0) / routeTrips.length)
        : 0;

      return {
        route: route.name || route.id,
        averageDelay: avgDelay
      };
    });

    res.status(200).json({
      success: true,
      tripVolume,
      attendanceRate,
      delayAnalysis
    });
  } catch (error) {
    next(error);
  }
};