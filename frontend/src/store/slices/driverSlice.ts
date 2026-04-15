import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface DriverBusInfo {
  id: string;
  busNumber: string;
  assignedRoute?: string;
}

interface DriverRoute {
  id: string;
  name: string;
  zone: string;
  startPoint: string;
  endPoint: string;
  stops: string[];
  estimatedDuration: number;
}

interface AttendanceRecord {
  id: string;
  studentId: string;
  studentName: string;
  stopName: string;
  status: 'present' | 'absent';
  tripId?: string;
  timestamp: string;
}

interface DriverComment {
  id: string;
  text: string;
  category: 'general' | 'student' | 'route' | 'incident';
  tripId?: string;
  timestamp: string;
}

interface DriverStats {
  todayTrips: number;
  studentsBoarded: number;
  onTimePercentage: number;
  distance: number;
  totalCompletedTrips: number;
  onTimeTrips: number;
}

interface DriverState {
  currentTrip: any;
  busInfo: DriverBusInfo | null;
  availableRoutes: DriverRoute[];
  attendanceRecords: AttendanceRecord[];
  comments: DriverComment[];
  stats: DriverStats;
  loading: boolean;
}

const ADDIS_ABABA_ROUTES: DriverRoute[] = [
  {
    id: 'route-1',
    name: 'Bole - Megenagna - School Campus',
    zone: 'Addis Ababa',
    startPoint: 'Bole Medhanealem',
    endPoint: 'Summit International School',
    stops: ['Bole Atlas', 'Megenagna', 'CMC Roundabout', 'Summit Campus'],
    estimatedDuration: 52
  },
  {
    id: 'route-2',
    name: 'Piassa - Arat Kilo - School Campus',
    zone: 'Addis Ababa',
    startPoint: 'Piassa',
    endPoint: 'Summit International School',
    stops: ['Arat Kilo', 'Sidist Kilo', 'Mexico Square', 'Summit Campus'],
    estimatedDuration: 47
  },
  {
    id: 'route-3',
    name: 'Jemo - Saris - School Campus',
    zone: 'Addis Ababa',
    startPoint: 'Jemo 1',
    endPoint: 'Summit International School',
    stops: ['Kera', 'Saris Abo', 'Akaki Kaliti', 'Summit Campus'],
    estimatedDuration: 58
  },
  {
    id: 'route-4',
    name: 'Ayat - CMC - School Campus',
    zone: 'Addis Ababa',
    startPoint: 'Ayat Condominium',
    endPoint: 'Summit International School',
    stops: ['CMC', 'Meri Lokiya', 'Hayat Hospital', 'Summit Campus'],
    estimatedDuration: 44
  }
];

const INITIAL_STATS: DriverStats = {
  todayTrips: 0,
  studentsBoarded: 0,
  onTimePercentage: 100,
  distance: 0,
  totalCompletedTrips: 0,
  onTimeTrips: 0
};

const initialState: DriverState = {
  currentTrip: null,
  busInfo: {
    id: 'bus-1',
    busNumber: 'SB-101',
    assignedRoute: 'route-1'
  },
  availableRoutes: ADDIS_ABABA_ROUTES,
  attendanceRecords: [],
  comments: [],
  stats: INITIAL_STATS,
  loading: false
};

const driverSlice = createSlice({
  name: 'driver',
  initialState,
  reducers: {
    setCurrentTrip: (state, action: PayloadAction<any>) => {
      state.currentTrip = action.payload;
    },
    selectDriverRoute: (state, action: PayloadAction<string>) => {
      if (state.busInfo) {
        state.busInfo.assignedRoute = action.payload;
      }
    },
    syncDriverStats: (
      state,
      action: PayloadAction<Partial<Pick<DriverStats, 'todayTrips' | 'studentsBoarded' | 'onTimePercentage' | 'distance'>>>
    ) => {
      state.stats = {
        ...state.stats,
        ...action.payload
      };
    },
    startDriverTrip: (state, action: PayloadAction<{ trip?: any; routeId?: string } | undefined>) => {
      if (action.payload?.trip) {
        state.currentTrip = action.payload.trip;
      } else {
        const routeId = action.payload?.routeId ?? state.busInfo?.assignedRoute ?? state.availableRoutes[0]?.id;
        const route = state.availableRoutes.find((item) => item.id === routeId);
        state.currentTrip = {
          id: `trip-${Date.now()}`,
          type: 'morning_pickup',
          status: 'active',
          routeId,
          routeName: route?.name ?? 'Assigned Route',
          checkpoints: (route?.stops ?? []).map((stop, index) => ({
            stopId: `${routeId}-stop-${index + 1}`,
            stopName: stop,
            scheduledArrival: new Date(Date.now() + index * 10 * 60000).toISOString()
          }))
        };
      }

      state.stats.todayTrips += 1;
    },
    completeDriverTrip: (state, action: PayloadAction<{ onTime: boolean; distance?: number }>) => {
      state.currentTrip = null;
      state.stats.totalCompletedTrips += 1;
      if (action.payload.onTime) {
        state.stats.onTimeTrips += 1;
      }
      if (action.payload.distance) {
        state.stats.distance += action.payload.distance;
      }

      state.stats.onTimePercentage =
        state.stats.totalCompletedTrips === 0
          ? 100
          : Math.round((state.stats.onTimeTrips / state.stats.totalCompletedTrips) * 100);
    },
    recordAttendance: (
      state,
      action: PayloadAction<{
        studentId: string;
        studentName: string;
        stopName: string;
        status: 'present' | 'absent';
        tripId?: string;
      }>
    ) => {
      state.attendanceRecords.unshift({
        id: `${action.payload.studentId}-${Date.now()}`,
        studentId: action.payload.studentId,
        studentName: action.payload.studentName,
        stopName: action.payload.stopName,
        status: action.payload.status,
        tripId: action.payload.tripId,
        timestamp: new Date().toISOString()
      });

      if (action.payload.status === 'present') {
        state.stats.studentsBoarded += 1;
      }
    },
    addDriverComment: (
      state,
      action: PayloadAction<{
        text: string;
        category: 'general' | 'student' | 'route' | 'incident';
        tripId?: string;
      }>
    ) => {
      state.comments.unshift({
        id: `comment-${Date.now()}`,
        text: action.payload.text,
        category: action.payload.category,
        tripId: action.payload.tripId,
        timestamp: new Date().toISOString()
      });
    }
  }
});

export const {
  setCurrentTrip,
  selectDriverRoute,
  syncDriverStats,
  startDriverTrip,
  completeDriverTrip,
  recordAttendance,
  addDriverComment
} = driverSlice.actions;
export default driverSlice.reducer;