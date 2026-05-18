const { getBusRoomNames, getPrimaryBusRoom } = require('../utils/busRooms');
const { getLatestBusLocation, setLatestBusLocation } = require('../utils/busLocationCache');
const { collections } = require('../services/firestore');
const Trip = require('../models/Trip');
const https = require('https');
const logger = require('../utils/logger');

let _io = null;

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

const pickCoordinate = (payload, keys) => {
  for (const key of keys) {
    const value = payload?.[key];
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }

    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return null;
};

function setupSocket(io) {
  _io = io;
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

    socket.on('driver-location-update', async (payload = {}) => {
      const location = payload.location || payload || {};
      const deviceAddress = payload.deviceAddress || payload.espAddress || null;
      const lat = pickCoordinate(location, ['lat', 'latitude']);
      const lng = pickCoordinate(location, ['lng', 'lon', 'longitude']);
      logger.info(`driver-location-update received bus=${payload.busId||payload.busNumber} lat=${lat} lng=${lng} source=${payload.source||location.source||'unknown'}`);
      const busLocationPayload = {
        busId: payload.busId || null,
        busNumber: payload.busNumber || null,
        driverId: payload.driverId || null,
        lat,
        lng,
        speed: location.speed,
        heading: location.heading,
        accuracy: location.accuracy,
        timestamp: location.timestamp || new Date().toISOString(),
        deviceAddress,
        source: payload.source || null
      };

      // Cache the latest location so newly joined clients receive ESP-originated updates
      try {
        setLatestBusLocation(busLocationPayload);
      } catch (err) {
        // ignore caching errors to avoid breaking realtime emit
      }

      // Persist to Firestore so parent/driver endpoints reflect real-time data
      const busId = payload.busId || payload.busNumber;
      let busTemperature = payload.temperature || payload.currentTemperature || null;
      
      if (busId && typeof lat === 'number' && typeof lng === 'number') {
        try {
          // Fetch current bus document to get temperature if not in payload
          const busDoc = await collections.buses.doc(String(busId)).get();
          if (busDoc.exists && !busTemperature) {
            busTemperature = busDoc.data()?.currentTemperature || null;
          }

          const updatePayload = {
            currentLocation: {
              type: 'Point',
              coordinates: [lng, lat],
              speed: location.speed || 0,
              heading: location.heading || 0,
              accuracy: location.accuracy || 5,
              deviceAddress,
              updatedAt: new Date().toISOString()
            },
            updatedAt: new Date().toISOString()
          };

          if (busTemperature !== null && busTemperature !== undefined) {
            updatePayload.currentTemperature = busTemperature;
          }

          await collections.buses.doc(String(busId)).update(updatePayload);
        } catch (err) {
          // ignore firestore errors to avoid breaking realtime emit
        }
      }

      // Add temperature to payload if available
      if (busTemperature) {
        busLocationPayload.temperature = busTemperature;
        busLocationPayload.busTemperature = busTemperature;
      }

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

    // Handle destination events coming from map clients
    socket.on('destination-reached', async (payload = {}) => {
      try {
        // Broadcast the immediate event to bus rooms
        emitToBusRooms(io, payload, 'destination-reached', 'destination-reached');

        // Try to locate a trip: prefer explicit tripId, otherwise active trip by busId
        let trip = null;
        if (payload.tripId) {
          trip = await Trip.findById(payload.tripId);
        } else if (payload.busId) {
          trip = await Trip.findOne({ busId: payload.busId, status: { $in: ['started', 'in_progress'] } }).sort({ createdAt: -1 });
        }

        const dest = payload.destination || {};
        const destination = {
          stopId: dest.stopId || null,
          stopName: dest.stopName || dest.address || null,
          coordinates: dest.coordinates || null,
          arrivedAt: dest.arrivedAt ? new Date(dest.arrivedAt) : new Date()
        };

        // Optionally compute routes/estimates when parentCoordinates provided
        let routeEstimates = null;
        const apiKey = process.env.GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_SERVER_API_KEY;
        const parentCoords = payload.parentCoordinates || payload.parentLocation || dest.parentCoordinates || dest.coordinates;

        // Determine origin using latest cached bus location or provided originCoordinates
        const latestBusLocation = getLatestBusLocation(payload);
        let originCoords = null;
        if (latestBusLocation && latestBusLocation.lat && latestBusLocation.lng) {
          originCoords = `${latestBusLocation.lat},${latestBusLocation.lng}`;
        } else if (payload.originCoordinates) {
          originCoords = `${payload.originCoordinates.lat},${payload.originCoordinates.lng}`;
        }

        if (apiKey && parentCoords && originCoords) {
          const destLocation = `${parentCoords.lat},${parentCoords.lng}`;
          const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${originCoords}&destination=${destLocation}&alternatives=true&key=${apiKey}`;

          const directionsJson = await new Promise((resolve, reject) => {
            https.get(url, (res) => {
              let raw = '';
              res.on('data', (chunk) => raw += chunk);
              res.on('end', () => {
                try { resolve(JSON.parse(raw)); } catch (e) { reject(e); }
              });
            }).on('error', reject);
          });

          if (directionsJson && Array.isArray(directionsJson.routes)) {
            const all = directionsJson.routes.map(r => {
              const leg = r.legs && r.legs[0];
              return {
                distanceMeters: leg?.distance?.value || null,
                durationSeconds: leg?.duration?.value || null,
                summary: r.summary || (leg && leg.duration && leg.duration.text) || '',
                polyline: r.overview_polyline?.points || ''
              };
            }).filter(Boolean);

            if (all.length > 0) {
              let shortest = all[0];
              let longest = all[0];
              all.forEach(a => {
                if ((a.distanceMeters || Infinity) < (shortest.distanceMeters || Infinity)) shortest = a;
                if ((a.distanceMeters || 0) > (longest.distanceMeters || 0)) longest = a;
              });
              routeEstimates = { shortest, longest, all };
            }
          }
        }

        // Persist to DB if we have a trip
        if (trip) {
          if (routeEstimates) {
            destination.routeEstimates = routeEstimates;
          }

          trip.lastDestination = Object.assign({}, trip.lastDestination || {}, destination);
          trip.destinationHistory.push({
            stopId: destination.stopId,
            stopName: destination.stopName,
            coordinates: destination.coordinates,
            arrivedAt: destination.arrivedAt,
            departedAt: dest.departedAt ? new Date(dest.departedAt) : null,
            studentsBoarded: (dest.studentsBoarded || []).map(id => ({ studentId: id, timestamp: new Date() })),
            studentsDropped: (dest.studentsDropped || []).map(id => ({ studentId: id, timestamp: new Date() }))
          });

          await trip.save();

          // Broadcast authoritative trip update to rooms
          emitToBusRooms(io, {
            tripId: trip._id,
            lastDestination: trip.lastDestination
          }, 'trip-update', 'trip-update');
        } else {
          // No trip found; still broadcast computed estimates for UI usage
          emitToBusRooms(io, {
            ...payload,
            computedRouteEstimates: routeEstimates || null
          }, 'trip-update', 'trip-update');
        }
      } catch (err) {
        console.error('Error handling destination-reached socket:', err);
      }
    });
  });
}

module.exports = setupSocket;
module.exports.getIO = () => _io;
