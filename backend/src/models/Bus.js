const mongoose = require('mongoose');

const busSchema = new mongoose.Schema({
  busNumber: {
    type: String,
    required: [true, 'Please provide bus number'],
    unique: true,
    uppercase: true,
    trim: true
  },
  plateNumber: {
    type: String,
    required: [true, 'Please provide plate number'],
    unique: true,
    uppercase: true,
    trim: true
  },
  schoolId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'School',
    required: true
  },
  driverId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  attenderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  capacity: {
    type: Number,
    required: true,
    min: [10, 'Capacity must be at least 10'],
    max: [100, 'Capacity cannot exceed 100']
  },
  model: String,
  year: Number,
  features: {
    hasAC: { type: Boolean, default: false },
    hasGPS: { type: Boolean, default: true },
    hasCCTV: { type: Boolean, default: false },
    hasTemperatureSensor: { type: Boolean, default: false },
    hasEmergencyButton: { type: Boolean, default: true },
    hasSpeedGovernor: { type: Boolean, default: false }
  },
  status: {
    type: String,
    enum: ['active', 'maintenance', 'inactive', 'on_trip'],
    default: 'active'
  },
  currentLocation: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point'
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true,
      index: '2dsphere'
    },
    speed: Number,
    heading: Number,
    accuracy: Number,
    updatedAt: {
      type: Date,
      default: Date.now
    }
  },
  lastMaintenance: Date,
  nextMaintenance: Date,
  mileage: {
    type: Number,
    default: 0
  },
  fuelLevel: {
    type: Number,
    min: 0,
    max: 100,
    default: 100
  },
  assignedRoute: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Route'
  },
  currentStudents: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student'
  }],
  emergencyContacts: [{
    name: String,
    phone: String,
    relationship: String
  }],
  documents: {
    insurance: {
      number: String,
      expiryDate: Date
    },
    registration: {
      number: String,
      expiryDate: Date
    },
    fitness: {
      number: String,
      expiryDate: Date
    }
  }
}, {
  timestamps: true
});

// Index for geospatial queries
busSchema.index({ 'currentLocation.coordinates': '2dsphere' });

// Method to update location
busSchema.methods.updateLocation = function(lat, lng, speed, heading) {
  this.currentLocation.coordinates = [lng, lat];
  this.currentLocation.speed = speed;
  this.currentLocation.heading = heading;
  this.currentLocation.updatedAt = new Date();
  
  return this.save();
};

// Method to check if bus is on route
busSchema.methods.isOnRoute = function(route) {
  if (!this.currentLocation.coordinates) return false;
  
  const busPoint = {
    latitude: this.currentLocation.coordinates[1],
    longitude: this.currentLocation.coordinates[0]
  };
  
  // Check if bus is within 100 meters of any route stop
  return route.stops.some(stop => {
    const distance = geolib.getDistance(
      busPoint,
      { latitude: stop.location.coordinates[1], longitude: stop.location.coordinates[0] }
    );
    return distance <= 100;
  });
};

module.exports = mongoose.model('Bus', busSchema);