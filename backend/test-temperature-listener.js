// backend/test-temperature-listener.js
const io = require('socket.io-client');

const socket = io('http://localhost:5000', { transports: ['websocket'] });

socket.on('connect', () => {
  console.log('[PARENT] connected');

  // Join bus room
  const payload = {
    busId: 'bus-001',
    busNumber: 'BUS-001'
  };
  
  console.log('[PARENT] joining bus room for temp test');
  socket.emit('join-bus-room', payload);
});

socket.on('bus-room-joined', (data) => {
  console.log('[PARENT] joined room:', data.room);
});

socket.on('bus-location', (data) => {
  console.log('[PARENT] ✓ received bus-location:');
  console.log('  - Lat:', data.lat);
  console.log('  - Lng:', data.lng);
  console.log('  - Speed:', data.speed, 'km/h');
  console.log('  - Temperature:', data.temperature || data.busTemperature, '°C');
  console.log('  - Device Address:', data.deviceAddress);
});

socket.on('connect_error', (err) => {
  console.error('[PARENT] connect_error:', err.message);
});

// Keep running for 10 seconds
setTimeout(() => {
  console.log('[PARENT] test timeout, exiting');
  socket.disconnect();
  process.exit(0);
}, 10000);
