const { collections, serializeDoc, serializeQuery } = require('../services/firestore');
const { ErrorResponse } = require('../utils/errorResponse');

const normalizeBusPayload = (payload = {}) => ({
  busNumber: payload.busNumber || '',
  plateNumber: payload.plateNumber || '',
  capacity: Number(payload.capacity) || 0,
  model: payload.model || '',
  year: Number(payload.year) || new Date().getFullYear(),
  status: payload.status || 'active',
  driverId: payload.driverId || null,
  assignedRoute: payload.assignedRoute || null,
  currentLocation: payload.currentLocation || null,
  features: {
    hasAC: Boolean(payload.features?.hasAC),
    hasGPS: payload.features?.hasGPS !== false,
    hasCCTV: Boolean(payload.features?.hasCCTV),
    hasTemperatureSensor: Boolean(payload.features?.hasTemperatureSensor)
  }
});

exports.listBuses = async (req, res, next) => {
  try {
    const snapshot = await collections.buses.get();
    const buses = serializeQuery(snapshot).sort((a, b) => {
      const aDate = new Date(a.createdAt || 0).getTime();
      const bDate = new Date(b.createdAt || 0).getTime();
      return bDate - aDate;
    });

    res.status(200).json(buses);
  } catch (error) {
    next(error);
  }
};

exports.createBus = async (req, res, next) => {
  try {
    const payload = normalizeBusPayload(req.body);

    if (!payload.busNumber || !payload.plateNumber) {
      return next(new ErrorResponse('busNumber and plateNumber are required', 400));
    }

    const timestamp = new Date().toISOString();
    const docRef = collections.buses.doc();
    await docRef.set({
      ...payload,
      createdAt: timestamp,
      updatedAt: timestamp
    });

    const bus = serializeDoc(await docRef.get());

    res.status(201).json({
      success: true,
      data: bus
    });
  } catch (error) {
    next(error);
  }
};

exports.updateBus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const busDoc = await collections.buses.doc(id).get();

    if (!busDoc.exists) {
      return next(new ErrorResponse('Bus not found', 404));
    }

    const payload = normalizeBusPayload({ ...serializeDoc(busDoc), ...req.body });
    await busDoc.ref.set({
      ...payload,
      updatedAt: new Date().toISOString()
    }, { merge: true });

    const bus = serializeDoc(await busDoc.ref.get());

    res.status(200).json({
      success: true,
      data: bus
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteBus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const busDoc = await collections.buses.doc(id).get();

    if (!busDoc.exists) {
      return next(new ErrorResponse('Bus not found', 404));
    }

    await busDoc.ref.delete();

    res.status(200).json({ success: true });
  } catch (error) {
    next(error);
  }
};