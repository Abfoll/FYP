// backend/src/graphql/resolvers.js
const User = require('../models/User');
const Bus = require('../models/Bus');
const Route = require('../models/Route');
const Student = require('../models/Student');
const Trip = require('../models/Trip');
const Notification = require('../models/Notification');
const Comment = require('../models/Comment');
const jwt = require('jsonwebtoken');
const { UserInputError, AuthenticationError } = require('apollo-server-express');
const LocationService = require('../services/locationService');
const NotificationService = require('../services/notificationService');
const { withFilter } = require('graphql-subscriptions');
const { PubSub } = require('graphql-subscriptions');
const { collections } = require('../services/firestore');
const { createLocalUser, findLocalUserByEmail, findLocalUserByPhone } = require('../services/localUserStore');

const pubsub = new PubSub();

const resolvers = {
  Query: {
    // User queries
    me: async (_, __, { user }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      return await User.findById(user.id)
        .populate('students')
        .populate('bus');
    },

    user: async (_, { id }, { user }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      return await User.findById(id);
    },

    users: async (_, { role, limit = 20, page = 1 }, { user }) => {
      if (!user || user.role !== 'admin') {
        throw new AuthenticationError('Not authorized');
      }
      
      const query = role ? { role } : {};
      const skip = (page - 1) * limit;
      
      return await User.find(query)
        .limit(limit)
        .skip(skip)
        .sort('-createdAt');
    },

    // Bus queries
    buses: async (_, { status, schoolId }, { user }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      
      const query = {};
      if (status) query.status = status;
      if (schoolId) query.schoolId = schoolId;
      
      return await Bus.find(query)
        .populate('driverId')
        .populate('assignedRoute');
    },

    bus: async (_, { id }, { user }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      return await Bus.findById(id)
        .populate('driverId')
        .populate('assignedRoute');
    },

    busLocation: async (_, { id }) => {
      const bus = await Bus.findById(id);
      return bus?.currentLocation;
    },

    // Route queries
    routes: async (_, { schoolId }, { user }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      return await Route.find({ schoolId })
        .populate('stops.students');
    },

    route: async (_, { id }, { user }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      return await Route.findById(id)
        .populate('stops.students');
    },

    // Student queries
    students: async (_, { parentId, busId, class: className }, { user }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      
      const query = {};
      if (parentId) query.parentId = parentId;
      if (busId) query.busId = busId;
      if (className) query.class = className;
      
      return await Student.find(query)
        .populate('parentId')
        .populate('busId')
        .populate('pickupStop')
        .populate('dropoffStop');
    },

    student: async (_, { id }, { user }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      return await Student.findById(id)
        .populate('parentId')
        .populate('busId')
        .populate('pickupStop')
        .populate('dropoffStop');
    },

    // Trip queries
    activeTrips: async (_, __, { user }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      
      return await Trip.find({
        status: { $in: ['started', 'in_progress'] }
      })
        .populate('routeId')
        .populate('busId')
        .populate('driverId');
    },

    trip: async (_, { id }, { user }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      return await Trip.findById(id)
        .populate('routeId')
        .populate('busId')
        .populate('driverId');
    },

    tripHistory: async (_, { busId, startDate, endDate }, { user }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      
      const query = { busId };
      if (startDate || endDate) {
        query.startTime = {};
        if (startDate) query.startTime.$gte = new Date(startDate);
        if (endDate) query.startTime.$lte = new Date(endDate);
      }
      
      return await Trip.find(query)
        .sort('-startTime')
        .limit(50);
    },

    // Parent queries
    myChildren: async (_, __, { user }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      return await Student.find({ parentId: user.id })
        .populate('busId');
    },

    childTracking: async (_, { studentId }, { user }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      
      const student = await Student.findById(studentId)
        .populate('busId');
      
      if (!student) throw new UserInputError('Student not found');
      
      // Check if user is parent
      if (student.parentId.toString() !== user.id && user.role !== 'admin') {
        throw new AuthenticationError('Not authorized');
      }
      
      const activeTrip = await Trip.findOne({
        busId: student.busId,
        status: { $in: ['started', 'in_progress'] }
      }).populate('busId');
      
      if (!activeTrip) {
        return {
          student,
          bus: student.busId,
          trip: null,
          currentLocation: student.busId?.currentLocation,
          eta: null,
          status: 'not_traveling'
        };
      }
      
      // Calculate ETA
      const bus = student.busId;
      const dropoff = student.dropoffStop;
      
      let eta = null;
      if (bus?.currentLocation && dropoff) {
        const distance = LocationService.calculateDistance(
          bus.currentLocation.coordinates[1],
          bus.currentLocation.coordinates[0],
          dropoff.location.coordinates[1],
          dropoff.location.coordinates[0]
        );
        eta = Math.round(distance / 1000 / 30 * 60); // 30 km/h average speed
      }
      
      return {
        student,
        bus,
        trip: activeTrip,
        currentLocation: bus?.currentLocation,
        eta,
        status: activeTrip.status
      };
    },

    // Driver queries
    driverComments: async (_, { driverId, page = 1 }, { user }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      
      const limit = 20;
      const skip = (page - 1) * limit;
      
      return await Comment.find({ driverId })
        .sort('-createdAt')
        .limit(limit)
        .skip(skip)
        .populate('parentId', 'fullName profileImage');
    },

    driverRating: async (_, { driverId }) => {
      const result = await Comment.aggregate([
        { $match: { driverId: mongoose.Types.ObjectId(driverId) } },
        { $group: { _id: null, avgRating: { $avg: '$rating' } } }
      ]);
      
      return result[0]?.avgRating || 0;
    },

    // Analytics
    analytics: async (_, { timeframe = 'week' }, { user }) => {
      if (!user || user.role !== 'admin') {
        throw new AuthenticationError('Not authorized');
      }
      
      const now = new Date();
      let startDate;
      
      switch (timeframe) {
        case 'day':
          startDate = new Date(now.setDate(now.getDate() - 1));
          break;
        case 'week':
          startDate = new Date(now.setDate(now.getDate() - 7));
          break;
        case 'month':
          startDate = new Date(now.setMonth(now.getMonth() - 1));
          break;
        case 'year':
          startDate = new Date(now.setFullYear(now.getFullYear() - 1));
          break;
        default:
          startDate = new Date(now.setDate(now.getDate() - 7));
      }
      
      const trips = await Trip.find({
        createdAt: { $gte: startDate }
      });
      
      const totalTrips = trips.length;
      const onTimeTrips = trips.filter(t => t.delayMinutes < 5).length;
      const totalStudents = await Student.countDocuments();
      const attendance = await Trip.aggregate([
        { $unwind: '$attendance' },
        { $match: { 'attendance.pickupStatus': 'present' } },
        { $count: 'present' }
      ]);
      
      const attendanceRate = attendance[0]?.present / (totalStudents * totalTrips) * 100 || 0;
      
      const popularRoutes = await Trip.aggregate([
        { $group: { _id: '$routeId', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 5 },
        { $lookup: { from: 'routes', localField: '_id', foreignField: '_id', as: 'route' } }
      ]);
      
      return {
        totalTrips,
        onTimePercentage: (onTimeTrips / totalTrips * 100) || 0,
        averageDelay: trips.reduce((acc, t) => acc + (t.delayMinutes || 0), 0) / totalTrips || 0,
        totalStudents,
        attendanceRate,
        popularRoutes: popularRoutes.map(r => r.route[0])
      };
    }
  },

  Mutation: {
    // Auth mutations
    register: async (_, { input }, { io }) => {
      const { phone, email } = input;
      const normalizedEmail = String(email || '').trim().toLowerCase();

      let existingAdminVisibleUser = null;
      let firestoreAdminVisibleUser = null;
      try {
        const snapshot = await collections.users.where('email', '==', normalizedEmail).limit(1).get();
        if (!snapshot.empty) {
          firestoreAdminVisibleUser = snapshot.docs[0];
        }
      } catch (_error) {
        existingAdminVisibleUser = findLocalUserByEmail(normalizedEmail);
      }

      if (!existingAdminVisibleUser && !firestoreAdminVisibleUser) {
        existingAdminVisibleUser = findLocalUserByEmail(normalizedEmail) || findLocalUserByPhone(phone);
      }
      
      // Check if user exists
      const existingUser = await User.findOne({
        $or: [{ phone }, { email }]
      });
      
      if (existingUser) {
        throw new UserInputError('User already exists with this phone or email');
      }
      
      const user = await User.create(input);

      const adminVisiblePayload = {
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isVerified: user.isVerified,
        isActive: user.isActive,
        firebaseUid: user.firebaseUid || null,
        createdAt: user.createdAt?.toISOString ? user.createdAt.toISOString() : new Date().toISOString(),
        updatedAt: user.updatedAt?.toISOString ? user.updatedAt.toISOString() : new Date().toISOString()
      };

      try {
        if (firestoreAdminVisibleUser && firestoreAdminVisibleUser.ref) {
          await firestoreAdminVisibleUser.ref.set(adminVisiblePayload, { merge: true });
        } else {
          await collections.users.add(adminVisiblePayload);
        }
      } catch (_error) {
        if (!existingAdminVisibleUser) {
          createLocalUser(adminVisiblePayload);
        }
      }

      if (io) {
        io.emit('parent-registered', {
          user: {
            id: String(user._id),
            fullName: user.fullName,
            email: user.email,
            phone: user.phone,
            role: user.role,
            isVerified: user.isVerified,
            isActive: user.isActive,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt
          }
        });
      }
      
      // Generate verification code
      const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
      user.verificationToken = verificationCode;
      user.verificationTokenExpire = Date.now() + 10 * 60 * 1000;
      await user.save();
      
      // Send verification SMS
      await NotificationService.sendSMS({
        data: {
          phone: user.phone,
          message: `Your verification code is: ${verificationCode}`
        }
      });
      
      const token = user.generateAuthToken();
      const refreshToken = user.generateRefreshToken();
      
      return { token, refreshToken, user };
    },

    login: async (_, { input }) => {
      const { phone, password } = input;
      
      const user = await User.findOne({ phone }).select('+password');
      
      if (!user) {
        throw new UserInputError('Invalid credentials');
      }
      
      const isMatch = await user.comparePassword(password);
      
      if (!isMatch) {
        throw new UserInputError('Invalid credentials');
      }
      
      if (!user.isVerified) {
        throw new UserInputError('Please verify your phone number first');
      }
      
      user.lastLogin = new Date();
      await user.save();
      
      const token = user.generateAuthToken();
      const refreshToken = user.generateRefreshToken();
      
      return { token, refreshToken, user };
    },

    refreshToken: async (_, { token }) => {
      try {
        const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
        const user = await User.findById(decoded.id);
        
        if (!user) {
          throw new AuthenticationError('Invalid refresh token');
        }
        
        const newToken = user.generateAuthToken();
        const newRefreshToken = user.generateRefreshToken();
        
        return { token: newToken, refreshToken: newRefreshToken, user };
      } catch (error) {
        throw new AuthenticationError('Invalid refresh token');
      }
    },

    logout: async (_, __, { user }) => {
      if (!user) return true;
      
      // Remove device tokens
      await User.findByIdAndUpdate(user.id, {
        $set: { deviceTokens: [] }
      });
      
      return true;
    },

    verifyPhone: async (_, { phone, code }) => {
      const user = await User.findOne({ phone, verificationToken: code });
      
      if (!user || user.verificationTokenExpire < Date.now()) {
        throw new UserInputError('Invalid or expired verification code');
      }
      
      user.isVerified = true;
      user.verificationToken = undefined;
      user.verificationTokenExpire = undefined;
      await user.save();
      
      return true;
    },

    // Location mutations
    updateBusLocation: async (_, { busId, location }, { user, io }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      
      const bus = await Bus.findById(busId);
      if (!bus) throw new UserInputError('Bus not found');
      
      // Check if user is driver of this bus or admin
      if (bus.driverId?.toString() !== user.id && user.role !== 'admin') {
        throw new AuthenticationError('Not authorized to update this bus location');
      }
      
      const locationService = new LocationService(io);
      await locationService.processLocationUpdate(busId, location);
      
      // Publish subscription
      pubsub.publish('BUS_LOCATION_UPDATED', {
        busLocationUpdated: {
          busId,
          ...location
        }
      });
      
      return location;
    },

    startTrip: async (_, { routeId, busId }, { user, io }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      
      const route = await Route.findById(routeId);
      const bus = await Bus.findById(busId);
      
      if (!route || !bus) {
        throw new UserInputError('Route or bus not found');
      }
      
      // Create trip
      const trip = await Trip.create({
        routeId,
        busId,
        driverId: user.id,
        type: new Date().getHours() < 12 ? 'morning_pickup' : 'afternoon_pickup',
        status: 'started',
        startTime: new Date(),
        scheduledStartTime: route.schedule.morning.departure,
        scheduledEndTime: route.schedule.morning.arrival,
        checkpoints: route.stops.map((stop, index) => ({
          stopId: stop._id,
          stopName: stop.name,
          scheduledArrival: stop.estimatedTime,
          status: 'pending',
          studentsBoarded: [],
          studentsDropped: []
        }))
      });
      
      // Update bus status
      bus.status = 'on_trip';
      bus.assignedRoute = routeId;
      await bus.save();
      
      // Notify parents
      const students = await Student.find({ busId });
      for (const student of students) {
        await NotificationService.sendToUser(student.parentId, {
          title: '🚌 Bus Started Journey',
          body: `Bus ${bus.busNumber} has started its journey`,
          data: { tripId: trip._id, busId: bus._id },
          type: 'trip_start'
        });
      }
      
      // Publish subscription
      pubsub.publish('TRIP_STARTED', { tripStarted: trip });
      
      return trip;
    },

    endTrip: async (_, { tripId }, { user }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      
      const trip = await Trip.findById(tripId);
      if (!trip) throw new UserInputError('Trip not found');
      
      trip.status = 'completed';
      trip.endTime = new Date();
      await trip.save();
      
      // Update bus status
      await Bus.findByIdAndUpdate(trip.busId, {
        status: 'active',
        assignedRoute: null
      });
      
      // Generate trip summary
      const summary = {
        totalStudents: trip.attendance.length,
        present: trip.attendance.filter(a => a.pickupStatus === 'present').length,
        absent: trip.attendance.filter(a => a.pickupStatus === 'absent').length,
        duration: (trip.endTime - trip.startTime) / 1000 / 60, // minutes
        averageSpeed: trip.stats.averageSpeed
      };
      
      // Send summary to admin
      const admin = await User.findOne({ role: 'admin' });
      if (admin) {
        await NotificationService.sendToUser(admin._id, {
          title: '📊 Trip Completed',
          body: `Trip completed. Present: ${summary.present}, Absent: ${summary.absent}`,
          data: { tripId, summary },
          type: 'trip_summary'
        });
      }
      
      return trip;
    },

    recordStudentBoarding: async (_, { tripId, studentId, stopIndex, photo }, { user }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      
      const trip = await Trip.findById(tripId);
      if (!trip) throw new UserInputError('Trip not found');
      
      // Check if user is attender/driver
      if (user.role !== 'attender' && user.role !== 'driver' && user.role !== 'admin') {
        throw new AuthenticationError('Not authorized');
      }
      
      await trip.recordBoarding(studentId, stopIndex, photo);
      
      // Get student info for notification
      const student = await Student.findById(studentId).populate('parentId');
      
      // Notify parent
      if (student.parentId) {
        await NotificationService.sendToUser(student.parentId._id, {
          title: '✅ Child Boarded Bus',
          body: `${student.fullName} has boarded the bus`,
          data: { studentId, tripId, timestamp: new Date() },
          type: 'boarding'
        });
      }
      
      // Publish subscription
      pubsub.publish('STUDENT_BOARDED', {
        studentBoarded: {
          studentId,
          tripId,
          timestamp: new Date()
        }
      });
      
      return trip;
    },

    // Emergency mutations
    triggerEmergency: async (_, { tripId, type, description, location }, { user, io }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      
      const trip = await Trip.findById(tripId).populate('busId');
      if (!trip) throw new UserInputError('Trip not found');
      
      await trip.triggerEmergency(type, description, location);
      
      // Notify all admins
      const admins = await User.find({ role: 'admin' });
      for (const admin of admins) {
        await NotificationService.sendEmergencyAlert({
          data: {
            userId: admin._id,
            emergency: {
              type,
              description,
              busNumber: trip.busId.busNumber,
              location,
              timestamp: new Date()
            }
          }
        });
      }
      
      // Publish subscription
      pubsub.publish('EMERGENCY_ALERT', {
        emergencyAlert: {
          tripId,
          type,
          description,
          location,
          timestamp: new Date()
        }
      });
      
      return trip;
    },

    // Comment mutations
    commentOnDriver: async (_, { input }, { user }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      
      const { driverId, tripId, rating, comment } = input;
      
      // Check if user has a child on this trip
      const hasChild = await Student.exists({
        parentId: user.id,
        busId: (await Trip.findById(tripId)).busId
      });
      
      if (!hasChild && user.role !== 'admin') {
        throw new AuthenticationError('You can only comment on drivers of your children\'s trips');
      }
      
      const newComment = await Comment.create({
        driverId,
        parentId: user.id,
        tripId,
        rating,
        comment,
        createdAt: new Date()
      });
      
      // Publish subscription
      pubsub.publish('DRIVER_COMMENTED', {
        driverCommented: newComment
      });
      
      return newComment;
    },

    // Notification mutations
    markNotificationRead: async (_, { notificationId }, { user }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      
      const notification = await Notification.findOneAndUpdate(
        { _id: notificationId, userId: user.id },
        { read: true },
        { new: true }
      );
      
      if (!notification) {
        throw new UserInputError('Notification not found');
      }
      
      return notification;
    },

    markAllNotificationsRead: async (_, __, { user }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      
      await Notification.updateMany(
        { userId: user.id, read: false },
        { read: true }
      );
      
      return true;
    },

    // Student mutations
    addStudent: async (_, { student }, { user }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      
      // Only admin can add students, or parents adding their own
      if (user.role !== 'admin' && student.parentId !== user.id) {
        throw new AuthenticationError('Not authorized to add students');
      }
      
      const newStudent = await Student.create(student);
      
      return newStudent;
    },

    updateStudent: async (_, { id, student }, { user }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      
      const existingStudent = await Student.findById(id);
      if (!existingStudent) {
        throw new UserInputError('Student not found');
      }
      
      // Check authorization
      if (user.role !== 'admin' && existingStudent.parentId.toString() !== user.id) {
        throw new AuthenticationError('Not authorized');
      }
      
      const updatedStudent = await Student.findByIdAndUpdate(
        id,
        student,
        { new: true, runValidators: true }
      );
      
      return updatedStudent;
    },

    deleteStudent: async (_, { id }, { user }) => {
      if (!user) throw new AuthenticationError('Not authenticated');
      
      const student = await Student.findById(id);
      if (!student) {
        throw new UserInputError('Student not found');
      }
      
      // Only admin can delete students
      if (user.role !== 'admin') {
        throw new AuthenticationError('Only admins can delete students');
      }
      
      await student.remove();
      
      return true;
    }
  },

  Subscription: {
    busLocationUpdated: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(['BUS_LOCATION_UPDATED']),
        (payload, variables) => {
          return payload.busLocationUpdated.busId === variables.busId;
        }
      )
    },
    
    studentCheckIn: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(['STUDENT_BOARDED']),
        (payload, variables) => {
          return payload.studentBoarded.studentId === variables.studentId;
        }
      )
    },
    
    speedAlert: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(['SPEED_ALERT']),
        (payload, variables) => {
          return payload.speedAlert.busId === variables.busId;
        }
      )
    },
    
    driverCommented: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(['DRIVER_COMMENTED']),
        (payload, variables) => {
          return payload.driverCommented.driverId === variables.driverId;
        }
      )
    },
    
    emergencyAlert: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(['EMERGENCY_ALERT']),
        (payload, variables) => {
          return payload.emergencyAlert.tripId === variables.tripId;
        }
      )
    },
    
    etaUpdated: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(['ETA_UPDATED']),
        (payload, variables) => {
          return payload.etaUpdated.studentId === variables.studentId;
        }
      )
    }
  }
};

module.exports = resolvers;