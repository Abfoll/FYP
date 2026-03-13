// backend/src/graphql/schema.js
const { gql } = require('apollo-server-express');

const typeDefs = gql`
  type User {
    id: ID!
    fullName: String!
    email: String!
    phone: String!
    role: UserRole!
    profileImage: String
    language: Language!
    isActive: Boolean!
    createdAt: String!
    updatedAt: String!
    students: [Student]
    bus: Bus
  }

  enum UserRole {
    admin
    driver
    parent
    attender
  }

  enum Language {
    am
    en
    om
    ti
  }

  type Bus {
    id: ID!
    busNumber: String!
    plateNumber: String!
    schoolId: ID!
    driverId: ID
    capacity: Int!
    status: BusStatus!
    currentLocation: Location
    assignedRoute: Route
    driver: User
  }

  enum BusStatus {
    active
    maintenance
    inactive
    on_trip
  }

  type Location {
    type: String!
    coordinates: [Float]!
    speed: Float
    heading: Float
    updatedAt: String
  }

  type Route {
    id: ID!
    name: String!
    schoolId: ID!
    busId: ID
    stops: [Stop!]!
    schedule: Schedule!
    status: String!
  }

  type Stop {
    id: ID!
    name: String!
    location: Location!
    estimatedTime: String
    students: [Student!]
    arrivalTime: String
  }

  type Schedule {
    morning: TimeSlot!
    afternoon: TimeSlot!
  }

  type TimeSlot {
    departure: String!
    arrival: String!
  }

  type Student {
    id: ID!
    fullName: String!
    grade: String!
    class: String!
    schoolId: ID!
    parentId: ID!
    busId: ID
    pickupStop: Stop
    dropoffStop: Stop
    emergencyContacts: [EmergencyContact!]
    photo: String
    medicalInfo: String
  }

  type EmergencyContact {
    name: String!
    phone: String!
    relationship: String!
  }

  type Trip {
    id: ID!
    routeId: ID!
    busId: ID!
    driverId: ID!
    type: TripType!
    status: TripStatus!
    startTime: String
    endTime: String
    delayMinutes: Int
    currentStop: Int
    checkpoints: [Checkpoint!]!
    attendance: [Attendance!]!
    emergencyEvents: [EmergencyEvent!]!
  }

  enum TripType {
    morning_pickup
    morning_dropoff
    afternoon_pickup
    afternoon_dropoff
  }

  enum TripStatus {
    scheduled
    started
    in_progress
    completed
    cancelled
    delayed
  }

  type Checkpoint {
    stopId: ID!
    stopName: String!
    scheduledArrival: String
    actualArrival: String
    actualDeparture: String
    studentsBoarded: [StudentCheck!]!
    studentsDropped: [StudentCheck!]!
    status: String!
  }

  type StudentCheck {
    studentId: ID!
    timestamp: String!
    photo: String
  }

  type Attendance {
    studentId: ID!
    pickupStatus: String!
    dropoffStatus: String!
    pickupTime: String
    dropoffTime: String
  }

  type EmergencyEvent {
    type: String!
    description: String!
    location: Location!
    timestamp: String!
    resolvedAt: String
  }

  type Notification {
    id: ID!
    userId: ID!
    type: String!
    title: String!
    body: String!
    data: String
    read: Boolean!
    createdAt: String!
  }

  type Comment {
    id: ID!
    driverId: ID!
    parentId: ID!
    tripId: ID!
    rating: Int!
    comment: String
    createdAt: String!
  }

  type TrackingInfo {
    bus: Bus!
    trip: Trip!
    student: Student!
    currentLocation: Location!
    eta: Int!
    status: String!
  }

  type Analytics {
    totalTrips: Int!
    onTimePercentage: Float!
    averageDelay: Float!
    totalStudents: Int!
    attendanceRate: Float!
    popularRoutes: [Route!]!
  }

  type AuthPayload {
    token: String!
    refreshToken: String!
    user: User!
  }

  input RegisterInput {
    fullName: String!
    email: String!
    phone: String!
    password: String!
    role: UserRole!
  }

  input LoginInput {
    phone: String!
    password: String!
  }

  input LocationInput {
    lat: Float!
    lng: Float!
    speed: Float
    heading: Float
    accuracy: Float
    timestamp: String
  }

  input CommentInput {
    driverId: ID!
    tripId: ID!
    rating: Int!
    comment: String
  }

  type Query {
    # User queries
    me: User
    user(id: ID!): User
    users(role: UserRole, limit: Int, page: Int): [User!]!
    
    # Bus queries
    buses(status: BusStatus, schoolId: ID): [Bus!]!
    bus(id: ID!): Bus
    busLocation(id: ID!): Location
    
    # Route queries
    routes(schoolId: ID!): [Route!]!
    route(id: ID!): Route
    
    # Student queries
    students(parentId: ID, busId: ID, class: String): [Student!]!
    student(id: ID!): Student
    
    # Trip queries
    activeTrips: [Trip!]!
    trip(id: ID!): Trip
    tripHistory(busId: ID, startDate: String, endDate: String): [Trip!]!
    
    # Parent queries
    myChildren: [Student!]!
    childTracking(studentId: ID!): TrackingInfo!
    
    # Driver queries
    driverComments(driverId: ID!, page: Int): [Comment!]!
    driverRating(driverId: ID!): Float!
    
    # Analytics
    analytics(timeframe: String!): Analytics!
  }

  type Mutation {
    # Auth mutations
    register(input: RegisterInput!): AuthPayload!
    login(input: LoginInput!): AuthPayload!
    refreshToken(token: String!): AuthPayload!
    logout: Boolean!
    verifyPhone(phone: String!, code: String!): Boolean!
    
    # Location mutations
    updateBusLocation(busId: ID!, location: LocationInput!): Location!
    startTrip(routeId: ID!, busId: ID!): Trip!
    endTrip(tripId: ID!): Trip!
    recordStudentBoarding(tripId: ID!, studentId: ID!, stopIndex: Int!, photo: String): Trip!
    recordStudentDropoff(tripId: ID!, studentId: ID!, stopIndex: Int!, photo: String): Trip!
    
    # Emergency mutations
    triggerEmergency(tripId: ID!, type: String!, description: String!, location: LocationInput!): Trip!
    resolveEmergency(tripId: ID!, emergencyIndex: Int!): Trip!
    
    # Comment mutations
    commentOnDriver(input: CommentInput!): Comment!
    
    # Notification mutations
    markNotificationRead(notificationId: ID!): Notification!
    markAllNotificationsRead: Boolean!
    
    # Student mutations
    addStudent(student: StudentInput!): Student!
    updateStudent(id: ID!, student: StudentInput!): Student!
    deleteStudent(id: ID!): Boolean!
  }

  type Subscription {
    busLocationUpdated(busId: ID!): Location!
    studentCheckIn(studentId: ID!): StudentCheck!
    speedAlert(busId: ID!): SpeedAlert!
    driverCommented(driverId: ID!): Comment!
    emergencyAlert(tripId: ID!): EmergencyEvent!
    etaUpdated(studentId: ID!): ETAUpdate!
  }

  type SpeedAlert {
    busId: ID!
    busNumber: String!
    speed: Float!
    location: Location!
    timestamp: String!
  }

  type ETAUpdate {
    studentId: ID!
    eta: Int!
    busId: ID!
    location: Location!
    timestamp: String!
  }
`;

module.exports = typeDefs;