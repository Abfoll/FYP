// backend/src/models/Trip.js
const mongoose = require('mongoose');

const tripSchema = new mongoose.Schema({
  routeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Route',
    required: true
  },
  busId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Bus',
    required: true
  },
  driverId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  attenderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  type: {
    type: String,
    enum: ['morning_pickup', 'morning_dropoff', 'afternoon_pickup', 'afternoon_dropoff'],
    required: true
  },
  status: {
    type: String,
    enum: ['scheduled', 'started', 'in_progress', 'completed', 'cancelled', 'delayed'],
    default: 'scheduled'
  },
  startTime: Date,
  endTime: Date,
  scheduledStartTime: {
    type: Date,
    required: true
  },
  scheduledEndTime: {
    type: Date,
    required: true
  },
  delayMinutes: {
    type: Number,
    default: 0
  },
  delayReason: String,
  currentStop: {
    type: Number,
    default: 0
  },
  locationUpdates: [{
    coordinates: {
      lat: Number,
      lng: Number
    },
    speed: Number,
    heading: Number,
    temperature: Number,
    timestamp: {
      type: Date,
      default: Date.now
    }
  }],
  checkpoints: [{
    stopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Route.stop'
    },
    stopName: String,
    scheduledArrival: Date,
    actualArrival: Date,
    actualDeparture: Date,
    studentsBoarded: [{
      studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student'
      },
      timestamp: Date,
      photo: String // Optional photo evidence
    }],
    studentsDropped: [{
      studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student'
      },
      timestamp: Date,
      photo: String // Optional photo evidence
    }],
    status: {
      type: String,
      enum: ['pending', 'arrived', 'departed', 'skipped'],
      default: 'pending'
    }
  }],
  attendance: [{
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student'
    },
    pickupStatus: {
      type: String,
      enum: ['present', 'absent', 'late'],
      default: 'absent'
    },
    dropoffStatus: {
      type: String,
      enum: ['completed', 'not_completed'],
      default: 'not_completed'
    },
    pickupTime: Date,
    dropoffTime: Date,
    pickupPhoto: String,
    dropoffPhoto: String,
    notes: String
  }],
  emergencyEvents: [{
    type: {
      type: String,
      enum: ['sos', 'accident', 'breakdown', 'medical', 'traffic', 'weather', 'other']
    },
    description: String,
    location: {
      lat: Number,
      lng: Number
    },
    timestamp: {
      type: Date,
      default: Date.now
    },
    resolvedAt: Date,
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    notifiedUsers: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }]
  }],
  driverComments: [{
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    rating: {
      type: Number,
      min: 1,
      max: 5
    },
    comment: String,
    timestamp: {
      type: Date,
      default: Date.now
    },
    isPublic: {
      type: Boolean,
      default: true
    }
  }],
  stats: {
    totalStudents: Number,
    boardedCount: Number,
    droppedCount: Number,
    absentCount: Number,
    lateCount: Number,
    totalDistance: Number,
    averageSpeed: Number,
    maxSpeed: Number,
    fuelConsumed: Number
  },
  lastDestination: {
    stopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Route.stop'
    },
    stopName: String,
    coordinates: {
      lat: Number,
      lng: Number
    },
    arrivedAt: Date,
    departedAt: Date,
    studentsBoarded: Number,
    studentsDropped: Number
  ,
    // Optional route estimates computed between bus and a provided destination/parent
    routeEstimates: {
      shortest: {
        distanceMeters: Number,
        durationSeconds: Number,
        summary: String,
        polyline: String
      },
      longest: {
        distanceMeters: Number,
        durationSeconds: Number,
        summary: String,
        polyline: String
      },
      all: [{
        distanceMeters: Number,
        durationSeconds: Number,
        summary: String,
        polyline: String
      }]
    }
  },
  destinationHistory: [{
    stopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Route.stop'
    },
    stopName: String,
    coordinates: {
      lat: Number,
      lng: Number
    },
    arrivedAt: Date,
    departedAt: Date,
    studentsBoarded: [{
      studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student'
      },
      timestamp: Date
    }],
    studentsDropped: [{
      studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student'
      },
      timestamp: Date
    }]
  }]
}, {
  timestamps: true
});

// Index for efficient querying
tripSchema.index({ busId: 1, type: 1, scheduledStartTime: -1 });
tripSchema.index({ driverId: 1, status: 1 });
tripSchema.index({ 'locationUpdates.timestamp': 1 });

// Middleware to update bus status
tripSchema.pre('save', async function(next) {
  if (this.isNew) {
    // Update bus status to on_trip
    await mongoose.model('Bus').findByIdAndUpdate(this.busId, {
      status: 'on_trip'
    });
  }
  next();
});

// Method to add location update
tripSchema.methods.addLocationUpdate = function(lat, lng, speed, heading, temperature = null) {
  this.locationUpdates.push({
    coordinates: { lat, lng },
    speed,
    heading,
    temperature,
    timestamp: new Date()
  });
  
  // Update stats
  if (speed > (this.stats.maxSpeed || 0)) {
    this.stats.maxSpeed = speed;
  }
  
  return this.save();
};

// Method to record student boarding
tripSchema.methods.recordBoarding = async function(studentId, stopIndex, photo) {
  const checkpoint = this.checkpoints[stopIndex];
  const attendanceRecord = this.attendance.find(a => 
    a.studentId.toString() === studentId.toString()
  );
  
  if (attendanceRecord) {
    attendanceRecord.pickupStatus = 'present';
    attendanceRecord.pickupTime = new Date();
    attendanceRecord.pickupPhoto = photo;
  } else {
    this.attendance.push({
      studentId,
      pickupStatus: 'present',
      pickupTime: new Date(),
      pickupPhoto: photo
    });
  }
  
  checkpoint.studentsBoarded.push({
    studentId,
    timestamp: new Date(),
    photo
  });
  
  // Update stats
  this.stats.boardedCount = this.attendance.filter(a => a.pickupStatus === 'present').length;
  
  // Emit socket event
  const io = require('../socket').getIO();
  io.to(`parent-${studentId}`).emit('student-boarded', {
    studentId,
    tripId: this._id,
    timestamp: new Date()
  });
  
  return this.save();
};

// Method to start emergency
tripSchema.methods.triggerEmergency = async function(type, description, location) {
  const emergency = {
    type,
    description,
    location,
    timestamp: new Date()
  };
  
  this.emergencyEvents.push(emergency);
  this.status = 'delayed';
  
  // Notify admin and parents
  const bus = await mongoose.model('Bus').findById(this.busId).populate('schoolId');
  const school = bus.schoolId;
  
  const adminIds = school.adminIds || [];
  const affectedParents = await mongoose.model('Student')
    .find({ _id: { $in: this.attendance.map(a => a.studentId) } })
    .distinct('parentId');
  
  const notifyUserIds = [...adminIds, ...affectedParents];
  
  emergency.notifiedUsers = notifyUserIds;
  
  // Queue notifications
  const notificationQueue = require('../queues/notificationQueue');
  for (const userId of notifyUserIds) {
    await notificationQueue.add('send-emergency-alert', {
      userId,
      emergency: {
        type,
        description,
        busNumber: bus.busNumber,
        location,
        timestamp: new Date()
      }
    });
  }
  
  return this.save();
};

module.exports = mongoose.model('Trip', tripSchema);