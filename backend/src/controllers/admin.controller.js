const { collections, serializeDoc, serializeQuery } = require('../services/firestore');
const { ErrorResponse } = require('../utils/errorResponse');

const sanitizeUser = (userDoc) => {
  const user = userDoc && userDoc.toJSON ? userDoc.toJSON() : { ...userDoc };
  delete user.password;
  delete user.twoFactorSecret;
  delete user.verificationToken;
  delete user.passwordResetToken;
  return user;
};

exports.listUsers = async (req, res, next) => {
  try {
    const { role, pending } = req.query;
    const snapshot = await collections.users.orderBy('createdAt', 'desc').limit(200).get();
    let users = serializeQuery(snapshot);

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

    const userDoc = await collections.users.doc(id).get();
    if (!userDoc.exists) {
      return next(new ErrorResponse('User not found', 404));
    }

    const user = serializeDoc(userDoc);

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

    await userDoc.ref.set(updates, { merge: true });

    const updatedUser = serializeDoc(await userDoc.ref.get());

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
    const [busesSnap, studentsSnap, usersSnap, driverStatesSnap] = await Promise.all([
      collections.buses.get(),
      collections.students.get(),
      collections.users.get(),
      collections.driverStates.get()
    ]);

    const buses = serializeQuery(busesSnap);
    const users = serializeQuery(usersSnap);
    const states = serializeQuery(driverStatesSnap);

    const activeBuses = buses.filter((bus) => bus.status === 'active').length;
    const totalStudents = studentsSnap.size;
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
    const [tripsSnap, routesSnap] = await Promise.all([
      collections.trips.get(),
      collections.routes.get()
    ]);

    const trips = serializeQuery(tripsSnap);
    const routes = serializeQuery(routesSnap);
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