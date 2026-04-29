import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import api from '../../services/api';

export interface ParentChild {
  id: string;
  fullName: string;
  grade: string;
  class: string;
  photo?: string;
  status: 'on_bus' | 'at_school' | 'at_home';
  eta?: number;
  busTemperature?: number;
  busId?: string;
  busNumber?: string;
  activeTrip?: string;
  busLocation?: {
    lat: number;
    lng: number;
    speed?: number;
  };
  pickupStop?: {
    name: string;
    location: {
      coordinates: [number, number];
    };
  };
  dropoffStop?: {
    name: string;
    location: {
      coordinates: [number, number];
    };
  };
}

type RawBusLocation =
  | {
      lat?: number;
      lng?: number;
      lon?: number;
      speed?: number;
    }
  | {
      coordinates?: [number, number];
      speed?: number;
    }
  | null
  | undefined;

const normalizeBusLocation = (busLocation: RawBusLocation): ParentChild['busLocation'] => {
  if (!busLocation) {
    return undefined;
  }

  if ('coordinates' in busLocation && Array.isArray(busLocation.coordinates)) {
    const [lng, lat] = busLocation.coordinates;
    if (typeof lat === 'number' && typeof lng === 'number') {
      return {
        lat,
        lng,
        speed: typeof busLocation.speed === 'number' ? busLocation.speed : undefined
      };
    }

    return undefined;
  }

  const lat = 'lat' in busLocation ? busLocation.lat : undefined;
  const lng = 'lng' in busLocation ? busLocation.lng : 'lon' in busLocation ? busLocation.lon : undefined;
  if (typeof lat !== 'number' || typeof lng !== 'number') {
    return undefined;
  }

  return {
    lat,
    lng,
    speed: typeof busLocation.speed === 'number' ? busLocation.speed : undefined
  };
};

const normalizeParentChild = (child: ParentChild): ParentChild => ({
  ...child,
  busLocation: normalizeBusLocation(child.busLocation as RawBusLocation)
});

interface ParentState {
  children: ParentChild[];
  selectedChild: ParentChild | null;
  loading: boolean;
  error: string | null;
}

const demoChildren: ParentChild[] = [
  {
    id: 'child-1',
    fullName: 'Sara Bekele',
    grade: 'Grade 4',
    class: 'Blue',
    status: 'on_bus',
    eta: 12,
    busTemperature: 26,
    busId: 'bus01',
    busNumber: 'bus01',
    activeTrip: 'trip-1',
  }
];

const initialState: ParentState = {
  children: [],
  selectedChild: null,
  loading: false,
  error: null
};

export const fetchMyChildren = createAsyncThunk('parent/fetchMyChildren', async () => {
  try {
    const response = await api.get<{ success: boolean; children: ParentChild[] }>('/parents/children');
    return (response.data.children || []).map(normalizeParentChild);
  } catch (_error) {
    return demoChildren.map(normalizeParentChild);
  }
});

const parentSlice = createSlice({
  name: 'parent',
  initialState,
  reducers: {
    selectChild: (state, action: PayloadAction<ParentChild>) => {
      state.selectedChild = action.payload;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchMyChildren.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchMyChildren.fulfilled, (state, action) => {
        state.loading = false;
        state.children = action.payload.map(normalizeParentChild);
        state.selectedChild = state.selectedChild
          ? normalizeParentChild(state.selectedChild)
          : action.payload[0]
            ? normalizeParentChild(action.payload[0])
            : null;
      })
      .addCase(fetchMyChildren.rejected, (state) => {
        state.loading = false;
        state.error = 'Unable to load children';
      });
  }
});

export const { selectChild } = parentSlice.actions;
export default parentSlice.reducer;