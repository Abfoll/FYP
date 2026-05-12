const { MongoMemoryServer } = require('mongodb-memory-server');

(async () => {
  try {
    const mongod = await MongoMemoryServer.create({
      instance: {
        port: 27017,
        dbPath: '/tmp/mongodb-data',
        ip: '127.0.0.1'
      }
    });

    console.log('MongoDB started at:', mongod.getUri());
    console.log('MongoMemoryServer PID:', process.pid);

    const shutdown = async () => {
      try {
        await mongod.stop();
      } finally {
        process.exit(0);
      }
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
    setInterval(() => {}, 1 << 30);
  } catch (error) {
    console.error('Failed to start MongoMemoryServer:', error);
    process.exit(1);
  }
})();
