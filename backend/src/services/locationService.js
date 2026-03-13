// backend/src/services/locationService.js
const redisClient = require('../config/redis');
const Bus = require('../models/Bus');
const Trip = require('../models/Trip');
const NotificationService = require('./notificationService');
const logger = require('../utils/logger');

class LocationService {
  constructor(io) {
    this.io = io;
    this.activeTrips = new Map();
    this.speedAlerts = new Map();
    this.geofences = new Map();
  }

  // Process incoming location update
  async processLocationUpdate(busId, locationData) {
    try {
      const { lat, lng, speed, heading, accuracy, timestamp } = locationData;

      // Update bus location in database
      const bus = await Bus.findByIdAndUpdate(busId, {
        'currentLocation.coordinates': [lng, lat],
        'currentLocation.speed': speed,
        'currentLocation.heading': heading,
        'currentLocation.accuracy': accuracy,
        'currentLocation.updatedAt': timestamp || new Date()
      }, { new: true }).populate('assignedRoute');

      if (!bus) {
        logger.error(`Bus ${busId} not found`);
        return;
      }

      // Cache location in Redis (for quick access)
      await redisClient.geoadd('bus:locations', lng, lat, busId.toString());
      await redisClient.setex(`bus:${busId}:lastLocation`, 60, JSON.stringify({
        lat, lng, speed, heading, timestamp
      }));

      // Check for active trip
      const activeTrip = await Trip.findOne({
        busId,
        status: { $in: ['started', 'in_progress'] }
      }).populate('routeId');

      if (activeTrip) {
        await this.processTripLocation(activeTrip, bus, locationData);
      }

      // Broadcast to all subscribers
      this.broadcastLocation(busId, {
        busId,
        lat, lng, speed, heading,
        busNumber: bus.busNumber,
        timestamp
      });

      // Check for speed alerts
      await this.checkSpeedAlerts(bus, speed);

      // Check for geofence events
      await this.checkGeofences(bus, lat, lng);

      return { bus, activeTrip };
    } catch (error) {
      logger.error('Location processing error:', error);
      throw error;
    }
  }

  // Process location within active trip
  async processTripLocation(trip, bus, locationData) {
    const { lat, lng, speed } = locationData;

    // Add location update to trip
    await trip.addLocationUpdate(lat, lng, speed, locationData.heading);

    // Check if near any upcoming stops
    const currentRoute = trip.routeId;
    const nextStopIndex = trip.currentStop;

    if (nextStopIndex < currentRoute.stops.length) {
      const nextStop = currentRoute.stops[nextStopIndex];
      const distance = this.calculateDistance(
        lat, lng,
        nextStop.location.coordinates[1],
        nextStop.location.coordinates[0]
      );

      // If within 100 meters of stop
      if (distance <= 100 && trip.checkpoints[nextStopIndex].status === 'pending') {
        // Mark as arrived
        trip.checkpoints[nextStopIndex].actualArrival = new Date();
        trip.checkpoints[nextStopIndex].status = 'arrived';
        await trip.save();

        // Notify parents of students at this stop
        const studentsAtStop = nextStop.students || [];
        for (const studentId of studentsAtStop) {
          this.io.to(`student-${studentId}`).emit('bus-arriving', {
            stopName: nextStop.name,
            busNumber: bus.busNumber,
            estimatedArrival: new Date()
          });
        }

        // Send push notifications
        await NotificationService.sendStopArrivalNotification(
          studentsAtStop,
          nextStop.name,
          bus.busNumber
        );
      }
    }

    // Update ETA for all parents
    this.updateETAs(trip, bus);
  }

  // Broadcast location to subscribers
  broadcastLocation(busId, locationData) {
    // To specific bus channel
    this.io.to(`bus-${busId}`).emit('location-update', locationData);

    // To parents tracking this bus
    this.io.to(`tracking-${busId}`).emit('bus-location', locationData);
  }

  // Check for speed alerts
  async checkSpeedAlerts(bus, speed) {
    const speedLimit = 60; // km/h in city
    const busId = bus._id.toString();

    if (speed > speedLimit) {
      const now = Date.now();
      const lastAlert = this.speedAlerts.get(busId) || 0;

      // Only alert every 5 minutes to avoid spam
      if (now - lastAlert > 5 * 60 * 1000) {
        this.speedAlerts.set(busId, now);

        // Send alert to admin
        await NotificationService.sendSpeedAlert({
          busNumber: bus.busNumber,
          speed,
          location: bus.currentLocation.coordinates,
          timestamp: new Date()
        });

        // Emit socket event
        this.io.to('admin').emit('speed-alert', {
          busId: bus._id,
          busNumber: bus.busNumber,
          speed,
          timestamp: new Date()
        });
      }
    }
  }

  // Check geofence events
  async checkGeofences(bus, lat, lng) {
    // School geofences
    const schoolGeofences = await this.getSchoolGeofences(bus.schoolId);

    for (const geofence of schoolGeofences) {
      const inside = this.isPointInPolygon(
        { lat, lng },
        geofence.boundaries
      );

      const key = `geofence:${bus._id}:${geofence._id}`;
      const wasInside = await redisClient.get(key);

      if (inside && !wasInside) {
        // Entered geofence
        await redisClient.setex(key, 3600, '1');
        this.io.to(`school-${bus.schoolId}`).emit('bus-entered', {
          busNumber: bus.busNumber,
          geofence: geofence.name,
          timestamp: new Date()
        });

        // If it's school geofence, mark arrival/departure
        if (geofence.type === 'school') {
          await this.handleSchoolGeofence(bus, 'enter');
        }
      } else if (!inside && wasInside) {
        // Exited geofence
        await redisClient.del(key);
        this.io.to(`school-${bus.schoolId}`).emit('bus-exited', {
          busNumber: bus.busNumber,
          geofence: geofence.name,
          timestamp: new Date()
        });

        if (geofence.type === 'school') {
          await this.handleSchoolGeofence(bus, 'exit');
        }
      }
    }
  }

  // Update ETAs for all parents
  async updateETAs(trip, bus) {
    const students = trip.attendance.map(a => a.studentId);
    
    for (const studentId of students) {
      const student = await Student.findById(studentId).populate('parentId');
      if (!student) continue;

      // Calculate ETA based on current location and route
      const eta = this.calculateETA(
        bus.currentLocation.coordinates,
        student.dropoffStop.location.coordinates,
        bus.currentLocation.speed
      );

      // Send to parent
      this.io.to(`parent-${student.parentId._id}`).emit('eta-update', {
        studentId: student._id,
        studentName: student.fullName,
        eta,
        busNumber: bus.busNumber
      });

      // Cache ETA
      await redisClient.setex(
        `eta:${studentId}`,
        60,
        JSON.stringify({ eta, timestamp: new Date() })
      );
    }
  }

  // Calculate distance between two points (Haversine formula)
  calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = lat1 * Math.PI/180;
    const φ2 = lat2 * Math.PI/180;
    const Δφ = (lat2-lat1) * Math.PI/180;
    const Δλ = (lon2-lon1) * Math.PI/180;

    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

    return R * c; // Distance in meters
  }

  // Calculate ETA in minutes
  calculateETA(startCoords, endCoords, currentSpeed) {
    const distance = this.calculateDistance(
      startCoords[1], startCoords[0],
      endCoords[1], endCoords[0]
    );

    const speed = currentSpeed || 30; // Default 30 km/h
    const timeInHours = distance / 1000 / speed;
    return Math.round(timeInHours * 60); // Return minutes
  }

  // Check if point is inside polygon
  isPointInPolygon(point, polygon) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i][0], yi = polygon[i][1];
      const xj = polygon[j][0], yj = polygon[j][1];

      const intersect = ((yi > point.lng) !== (yj > point.lng))
          && (point.lat < (xj - xi) * (point.lng - yi) / (yj - yi) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  // Get school geofences from cache/db
  async getSchoolGeofences(schoolId) {
    const cached = await redisClient.get(`geofences:${schoolId}`);
    if (cached) {
      return JSON.parse(cached);
    }

    // Fetch from database (simplified)
    const geofences = [{
      _id: 'school_boundary',
      name: 'School Premises',
      type: 'school',
      boundaries: [
        [38.763611, 9.022736], // Example coordinates for Addis Ababa
        [38.773611, 9.032736],
        [38.783611, 9.022736],
        [38.773611, 9.012736]
      ]
    }];

    await redisClient.setex(`geofences:${schoolId}`, 3600, JSON.stringify(geofences));
    return geofences;
  }

  // Handle school geofence events
  async handleSchoolGeofence(bus, event) {
    const trip = await Trip.findOne({
      busId: bus._id,
      status: { $in: ['started', 'in_progress'] }
    });

    if (!trip) return;

    if (event === 'enter') {
      // If morning dropoff, mark as arrived at school
      if (trip.type === 'morning_dropoff') {
        trip.status = 'completed';
        trip.endTime = new Date();
        await trip.save();

        // Notify all parents
        for (const attendance of trip.attendance) {
          this.io.to(`parent-${attendance.studentId}`).emit('child-arrived-school', {
            studentId: attendance.studentId,
            timestamp: new Date()
          });
        }
      }
    } else if (event === 'exit') {
      // If afternoon pickup, bus left school
      if (trip.type === 'afternoon_pickup') {
        // Notify parents
        for (const attendance of trip.attendance) {
          this.io.to(`parent-${attendance.studentId}`).emit('bus-left-school', {
            studentId: attendance.studentId,
            timestamp: new Date()
          });
        }
      }
    }
  }
}

module.exports = LocationService;