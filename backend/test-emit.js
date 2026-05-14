const io = require('socket.io-client');

const socket = io('http://localhost:5000', { transports: ['websocket'] });

socket.on('connect', () => {
  console.log('connected, emitting driver-location-update');
  const payload = {
    busId: 'bus-001',
    busNumber: 'BUS-001',
    driverId: 'driver-demo-id',
    location: {
      lat: 9.0320,
      lng: 38.7475,
      speed: 25,
      heading: 90,
      accuracy: 5,
      timestamp: new Date().toISOString()
    },
    temperature: 28,
    deviceAddress: 'ESP-TEST-DEVICE-001',
    source: 'esp'
  };

  socket.emit('driver-location-update', payload);

  setTimeout(() => {
    socket.disconnect();
    process.exit(0);
  }, 1500);
});

socket.on('bus-location', (data) => {
  console.log('received bus-location:', data);
});

socket.on('connect_error', (err) => {
  console.error('connect_error', err.message);
  process.exit(1);
});
