const buildBusRoom = ({ busId, busNumber } = {}) => {
  const normalizedBusId = typeof busId === 'string' ? busId.trim() : '';
  if (normalizedBusId) {
    return `bus:${normalizedBusId.toLowerCase()}`;
  }

  const normalizedBusNumber = typeof busNumber === 'string' ? busNumber.trim() : '';
  if (normalizedBusNumber) {
    return `busnum:${normalizedBusNumber.toLowerCase()}`;
  }

  return null;
};

const emitToBusRoom = (io, payload, eventName, fallbackEventName) => {
  const room = buildBusRoom(payload);
  if (!room) {
    io.emit(fallbackEventName, payload);
    return;
  }

  io.to(room).emit(eventName, payload);
};

function setupSocket(io) {
  io.on('connection', (socket) => {
    socket.on('join-bus-room', (payload = {}) => {
      const room = buildBusRoom(payload);
      if (!room) {
        return;
      }

      socket.join(room);
      socket.emit('bus-room-joined', {
        room,
        busId: payload.busId || null,
        busNumber: payload.busNumber || null
      });
    });

    socket.on('leave-bus-room', (payload = {}) => {
      const room = buildBusRoom(payload);
      if (!room) {
        return;
      }

      socket.leave(room);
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

      const room = buildBusRoom(payload);
      if (room) {
        io.to(room).emit('bus-location', busLocationPayload);
      } else {
        io.emit('bus-location', busLocationPayload);
      }
    });

    socket.on('stop-arrival', (payload = {}) => {
      emitToBusRoom(io, payload, 'stop-arrival', 'stop-arrival');
    });

    socket.on('student-boarded', (payload = {}) => {
      emitToBusRoom(io, payload, 'student-boarded', 'student-boarded');
    });

    socket.on('eta-update', (payload = {}) => {
      emitToBusRoom(io, payload, 'eta-update', 'eta-update');
    });

    socket.on('trigger-emergency', (payload = {}) => {
      emitToBusRoom(io, payload, 'emergency-alert', 'emergency-alert');
    });

    socket.on('disconnect', () => {});
  });
}

module.exports = setupSocket;
