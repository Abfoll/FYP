// backend/test-temperature-emit.js
const io = require('socket.io-client');

const socket = io('http://localhost:5000', { transports: ['websocket'] });

socket.on('connect', () => {
  console.log('[DRIVER] connected, emitting driver-location-update with temp');
  const payload = {
    busId: 'bus-001',
    busNumber: 'BUS-001',
    driverId: 'driver-demo-id',
    location: {
      lat: 9.035,
      lng: 38.750,
      speed: 30,
      heading: 90,
      accuracy: 5,
      timestamp: new Date().toISOString()
    },
    temperature: 28,
    deviceAddress: 'ESP-TEMP-TEST-001',
    source: 'esp'
  };

  socket.emit('driver-location-update', payload);

  setTimeout(() => {
    socket.disconnect();
    process.exit(0);
  }, 2000);
});

socket.on('connect_error', (err) => {
  console.error('[DRIVER] connect_error', err.message);
  process.exit(1);
});
