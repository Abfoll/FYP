// backend/test-parent-listener.js
const io = require('socket.io-client');

const parentSocket = io('http://localhost:5000', { transports: ['websocket'] });

parentSocket.on('connect', () => {
  console.log('[PARENT] connected');

  // Join bus01 room
  const payload = {
    busId: 'bus-001',
    busNumber: '001'
  };
  
  console.log('[PARENT] joining bus room with:', payload);
  parentSocket.emit('join-bus-room', payload);
});

parentSocket.on('bus-room-joined', (data) => {
  console.log('[PARENT] bus-room-joined:', data);
});

parentSocket.on('bus-location', (data) => {
  console.log('[PARENT] ✓ received bus-location event:', JSON.stringify(data, null, 2));
});

parentSocket.on('connect_error', (err) => {
  console.error('[PARENT] connect_error:', err.message);
});

parentSocket.on('disconnect', (reason) => {
  console.log('[PARENT] disconnected:', reason);
});

// Keep process alive for 10 seconds
setTimeout(() => {
  console.log('[PARENT] test timeout, exiting');
  parentSocket.disconnect();
  process.exit(0);
}, 10000);
