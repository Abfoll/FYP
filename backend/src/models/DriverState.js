const mongoose = require('mongoose');

const attendanceRecordSchema = new mongoose.Schema({
  studentId: String,
  studentName: String,
  stopName: String,
  status: {
    type: String,
    enum: ['present', 'absent'],
    required: true
  },
  tripId: String,
  timestamp: {
    type: Date,
    default: Date.now
  }
}, { _id: false });

const commentSchema = new mongoose.Schema({
  text: String,
  category: {
    type: String,
    enum: ['general', 'student', 'route', 'incident'],
    default: 'general'
  },
  tripId: String,
  timestamp: {
    type: Date,
    default: Date.now
  }
}, { _id: false });

const driverStateSchema = new mongoose.Schema({
  busId: {
    type: String,
    required: true,
    unique: true
  },
  assignedRoute: {
    type: String,
    default: 'route-1'
  },
  currentTrip: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  },
  stats: {
    todayTrips: { type: Number, default: 0 },
    studentsBoarded: { type: Number, default: 0 },
    onTimePercentage: { type: Number, default: 100 },
    distance: { type: Number, default: 0 },
    totalCompletedTrips: { type: Number, default: 0 },
    onTimeTrips: { type: Number, default: 0 }
  },
  attendanceRecords: {
    type: [attendanceRecordSchema],
    default: []
  },
  comments: {
    type: [commentSchema],
    default: []
  }
}, { timestamps: true });

module.exports = mongoose.model('DriverState', driverStateSchema);
