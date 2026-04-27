const { collections, serializeQuery } = require('../services/firestore');

const isFirestoreAuthSetupError = (error) => {
  const message = String(error?.message || '').toLowerCase();
  return (
    message.includes('unable to detect a project id') ||
    message.includes('could not load the default credentials') ||
    message.includes('invalid_grant')
  );
};

const matchesStop = (student, stopId) => {
  const pickupId = student.pickupStop?.id || student.pickupStopId;
  const dropoffId = student.dropoffStop?.id || student.dropoffStopId;
  const stopIds = student.stopIds || [];

  return pickupId === stopId || dropoffId === stopId || stopIds.includes(stopId);
};

exports.getStudentsByStop = async (req, res, next) => {
  try {
    const { stopId } = req.params;
    const snapshot = await collections.students.limit(500).get();
    const students = serializeQuery(snapshot)
      .filter((student) => matchesStop(student, stopId))
      .map((student) => ({
        id: student.id,
        fullName: student.fullName || student.name || 'Student',
        grade: student.grade || 'Grade',
        class: student.class || 'A',
        photo: student.photo || student.profileImage || null
      }));

    res.status(200).json(students);
  } catch (error) {
    if (process.env.NODE_ENV !== 'production' && isFirestoreAuthSetupError(error)) {
      return res.status(200).json([]);
    }

    next(error);
  }
};