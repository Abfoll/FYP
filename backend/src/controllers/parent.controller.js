const { collections, serializeDoc, serializeQuery } = require('../services/firestore');

const computeStatus = (student, trip) => {
  if (trip && trip.status === 'active') {
    return 'on_bus';
  }

  if (student?.atSchool) {
    return 'at_school';
  }

  return 'at_home';
};

const computeEta = (trip) => {
  if (!trip?.checkpoints?.length) {
    return 0;
  }

  return Math.max(5, trip.checkpoints.length * 4);
};

exports.getMyChildren = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    const userEmail = req.user?.email;

    let querySnapshot = await collections.students.where('parentId', '==', userId).get();

    if (querySnapshot.empty && userEmail) {
      querySnapshot = await collections.students.where('parentEmail', '==', userEmail).get();
    }

    const students = serializeQuery(querySnapshot);
    const busIds = [
      ...new Set(
        students
          .flatMap((item) => [item.busId, item.busNumber, item.externalBusId])
          .filter(Boolean)
      )
    ];

    const buses = {};
    const driverStates = {};

    await Promise.all(
      busIds.map(async (busId) => {
        const [busDocById, busDocByNumber, busDocByExternalId, stateDoc] = await Promise.all([
          collections.buses.doc(busId).get(),
          collections.buses.where('busNumber', '==', busId).limit(1).get(),
          collections.buses.where('externalBusId', '==', busId).limit(1).get(),
          collections.driverStates.doc(busId).get()
        ]);

        const resolvedBusDoc =
          !busDocById.empty && busDocById.exists
            ? busDocById
            : !busDocByNumber.empty
              ? busDocByNumber.docs[0]
              : !busDocByExternalId.empty
                ? busDocByExternalId.docs[0]
                : null;

        buses[busId] = resolvedBusDoc ? serializeDoc(resolvedBusDoc) : {};
        driverStates[busId] = serializeDoc(stateDoc);
      })
    );

    const children = students.map((student) => {
      const resolvedBusKey = student.busId || student.busNumber || student.externalBusId || null;
      const bus = resolvedBusKey ? buses[resolvedBusKey] || {} : {};
      const state = resolvedBusKey ? driverStates[resolvedBusKey] || {} : {};
      const activeTrip = state.currentTrip || null;

      return {
        id: student.id,
        fullName: student.fullName || student.name || 'Student',
        grade: student.grade || 'Grade',
        class: student.class || 'A',
        photo: student.photo || student.profileImage || null,
        status: computeStatus(student, activeTrip),
        eta: computeEta(activeTrip),
        busTemperature: Number(bus?.currentTemperature || 25),
        busId: resolvedBusKey,
        busNumber: bus?.busNumber || null,
        activeTrip: activeTrip?.id || null,
        busLocation: bus?.currentLocation || null,
        pickupStop: student.pickupStop || null,
        dropoffStop: student.dropoffStop || null
      };
    });

    res.status(200).json({
      success: true,
      count: children.length,
      children
    });
  } catch (error) {
    next(error);
  }
};