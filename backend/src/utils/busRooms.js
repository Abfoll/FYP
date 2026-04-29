const normalizeRoomValue = (value) => {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return null;
  }

  const normalized = String(value).trim().toLowerCase();
  return normalized || null;
};

const getBusRoomNames = ({ busId, busNumber } = {}) => {
  const rooms = [];
  const normalizedBusId = normalizeRoomValue(busId);
  const normalizedBusNumber = normalizeRoomValue(busNumber);

  if (normalizedBusId) {
    rooms.push(`bus:${normalizedBusId}`);
  }

  if (normalizedBusNumber) {
    rooms.push(`busnum:${normalizedBusNumber}`);
  }

  return [...new Set(rooms)];
};

const getPrimaryBusRoom = (payload) => getBusRoomNames(payload)[0] || null;

module.exports = {
  getBusRoomNames,
  getPrimaryBusRoom
};