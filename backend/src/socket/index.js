const { getBusRoomNames, getPrimaryBusRoom } = require('../utils/busRooms');
const { getLatestBusLocation } = require('../utils/busLocationCache');

const emitToBusRooms = (io, payload, eventName, fallbackEventName) => {
  const rooms = getBusRoomNames(payload);
  if (rooms.length === 0) {
    io.emit(fallbackEventName, payload);
    return;
  }

  rooms.forEach((room) => {
    io.to(room).emit(eventName, payload);
  });
};

function setupSocket(io) {
  io.on('connection', (socket) => {
    socket.on('join-bus-room', (payload = {}) => {
      const rooms = getBusRoomNames(payload);
      if (rooms.length === 0) {
        return;
      }

      rooms.forEach((room) => socket.join(room));
      socket.emit('bus-room-joined', {
        room: getPrimaryBusRoom(payload),
        rooms,
        busId: payload.busId || null,
        busNumber: payload.busNumber || null
      });

      const latestBusLocation = getLatestBusLocation(payload);
      if (latestBusLocation) {
        socket.emit('bus-location', latestBusLocation);
      }
    });

    socket.on('leave-bus-room', (payload = {}) => {
      const rooms = getBusRoomNames(payload);
      if (rooms.length === 0) {
        return;
      }

      rooms.forEach((room) => socket.leave(room));
    });

    socket.on('driver-location-update', (payload = {}) => {
      const location = payload.location || {};
      const busLocationPayload = {
        busId: payload.busId || null,
        busNumber: payload.busNumber || null,
        driverId: payload.driverId || null,
        lat: location.lat,
        lng: location.lng,
        speed: location.speed,
        heading: location.heading,
        accuracy: location.accuracy,
        timestamp: location.timestamp || new Date().toISOString()
      };

      const rooms = getBusRoomNames(payload);
      if (rooms.length === 0) {
        io.emit('bus-location', busLocationPayload);
        return;
      }

      rooms.forEach((room) => {
        io.to(room).emit('bus-location', busLocationPayload);
      });
    });

    socket.on('stop-arrival', (payload = {}) => {
      emitToBusRooms(io, payload, 'stop-arrival', 'stop-arrival');
    });

    socket.on('student-boarded', (payload = {}) => {
      emitToBusRooms(io, payload, 'student-boarded', 'student-boarded');
    });

    socket.on('eta-update', (payload = {}) => {
      emitToBusRooms(io, payload, 'eta-update', 'eta-update');
    });

    socket.on('trigger-emergency', (payload = {}) => {
      emitToBusRooms(io, payload, 'emergency-alert', 'emergency-alert');
    });

    socket.on('disconnect', () => {});
  });
}

module.exports = setupSocket;
