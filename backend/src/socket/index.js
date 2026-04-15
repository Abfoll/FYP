function setupSocket(io) {
  io.on('connection', (socket) => {
    socket.on('disconnect', () => {});
  });
}

module.exports = setupSocket;
