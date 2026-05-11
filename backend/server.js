// backend/server.js
require('dotenv').config();
require('express-async-errors');
const express = require('express');
const http = require('http');
const Redis = require('ioredis');
const { Server } = require('socket.io');
const { createAdapter } = require('@socket.io/redis-adapter');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const xss = require('xss-clean');
const hpp = require('hpp');
const fileUpload = require('express-fileupload');
const { ApolloServer } = require('apollo-server-express');
const { makeExecutableSchema } = require('@graphql-tools/schema');
const Queue = require('bull');
const { createBullBoard } = require('@bull-board/api');
const { BullAdapter } = require('@bull-board/api/bullAdapter');
const { ExpressAdapter } = require('@bull-board/express');
const firebaseAdmin = require('./src/services/firebaseAdmin');

const logger = require('./src/utils/logger');
const { typeDefs, resolvers } = require('./src/graphql');
const setupSocket = require('./src/socket');
const { startFirebaseBusTracker } = require('./src/services/firebaseRealtimeTracker');
const { errorHandler } = require('./src/middleware/errorHandler');
const { notFound } = require('./src/middleware/notFound');

// Import routes
const authRoutes = require('./src/routes/auth.routes');
const userRoutes = require('./src/routes/user.routes');
const busRoutes = require('./src/routes/bus.routes');
const routeRoutes = require('./src/routes/route.routes');
const studentRoutes = require('./src/routes/student.routes');
const stopsRoutes = require('./src/routes/stops.routes');
const tripRoutes = require('./src/routes/trip.routes');
const parentRoutes = require('./src/routes/parent.routes');
const driverRoutes = require('./src/routes/driver.routes');
const adminRoutes = require('./src/routes/admin.routes');
const notificationRoutes = require('./src/routes/notification.routes');
const analyticsRoutes = require('./src/routes/analytics.routes');
const paymentRoutes = require('./src/routes/payment.routes');

const isProduction = process.env.NODE_ENV === 'production';
const productionAllowedOrigins = ['http://localhost:3000', 'http://localhost:3001'];

const isAllowedOrigin = (origin) => {
  if (!origin) {
    return true;
  }

  if (!isProduction) {
    return true;
  }

  return productionAllowedOrigins.includes(origin);
};

const corsOriginDelegate = (origin, callback) => {
  if (isAllowedOrigin(origin)) {
    return callback(null, true);
  }

  return callback(new Error(`CORS blocked origin: ${origin}`));
};

const app = express();
const server = http.createServer(app);

const hasRedisConfig = Boolean(process.env.REDIS_URL || process.env.REDIS_HOST);
const redisClient = hasRedisConfig
  ? new Redis(process.env.REDIS_URL || {
      host: process.env.REDIS_HOST,
      port: process.env.REDIS_PORT,
      password: process.env.REDIS_PASSWORD,
      retryStrategy: (times) => Math.min(times * 50, 2000)
    })
  : null;

const redisSubClient = redisClient ? redisClient.duplicate() : null;

// Socket.io with Redis adapter
const io = new Server(server, {
  cors: {
    origin: corsOriginDelegate,
    credentials: true
  }
});

if (redisClient && redisSubClient) {
  io.adapter(createAdapter(redisClient, redisSubClient));
}
setupSocket(io);
startFirebaseBusTracker(io);

let serverAdapter = null;
if (redisClient) {
  const locationQueue = new Queue('location updates', {
    redis: { host: process.env.REDIS_HOST, port: process.env.REDIS_PORT }
  });

  const notificationQueue = new Queue('notifications', {
    redis: { host: process.env.REDIS_HOST, port: process.env.REDIS_PORT }
  });

  serverAdapter = new ExpressAdapter();
  serverAdapter.setBasePath('/admin/queues');

  createBullBoard({
    queues: [new BullAdapter(locationQueue), new BullAdapter(notificationQueue)],
    serverAdapter
  });
}

// Security middleware
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}));

// CORS configuration
app.use(cors({
  origin: corsOriginDelegate,
  credentials: true,
  optionsSuccessStatus: 200
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: process.env.RATE_LIMIT_WINDOW * 60 * 1000,
  max: process.env.RATE_LIMIT_MAX,
  message: 'Too many requests from this IP, please try again later.'
});

app.use('/api', limiter);

// Body parser
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Data sanitization against NoSQL injection
app.use(mongoSanitize());

// Data sanitization against XSS
app.use(xss());

// Prevent parameter pollution
app.use(hpp());

// Compression
app.use(compression());

// File upload
app.use(fileUpload({
  useTempFiles: true,
  tempFileDir: '/tmp/',
  limits: { fileSize: 50 * 1024 * 1024 }
}));

// Static files
app.use('/uploads', express.static('uploads'));

// Connect to MongoDB
// GraphQL setup
const schema = makeExecutableSchema({ typeDefs, resolvers });
const apolloServer = new ApolloServer({
  schema,
  context: ({ req }) => ({ req, redis: redisClient, io })
});

async function startApolloServer() {
  await apolloServer.start();
  apolloServer.applyMiddleware({ app, path: '/graphql' });
}

startApolloServer();

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/buses', busRoutes);
app.use('/api/routes', routeRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/stops', stopsRoutes);
app.use('/api/trips', tripRoutes);
app.use('/api/parents', parentRoutes);
app.use('/api/drivers', driverRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/payment-config', paymentRoutes);

// Bull Board UI
if (serverAdapter) {
  app.use('/admin/queues', serverAdapter.getRouter());
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    firebase: firebaseAdmin.apps.length > 0 ? 'ready' : 'not_ready',
    redis: redisClient ? redisClient.status : 'disabled'
  });
});

// 404 handler
app.use(notFound);

// Error handler
app.use(errorHandler);

// Start server
const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  logger.info(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
  logger.info(`GraphQL endpoint: http://localhost:${PORT}/graphql`);
  logger.info(`Bull Board: http://localhost:${PORT}/admin/queues`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM signal received: closing HTTP server');
  server.close(() => {
    logger.info('HTTP server closed');
    if (redisClient) {
      redisClient.quit().catch(() => {});
    }
    if (redisSubClient) {
      redisSubClient.quit().catch(() => {});
    }
    process.exit(0);
  });
});

module.exports = { app, server, io, redisClient };