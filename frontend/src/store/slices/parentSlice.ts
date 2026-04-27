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
    busId: 'bus-1',
    busNumber: 'SB-101',
    activeTrip: 'trip-1',
    busLocation: {
      lat: 9.0301,
      lng: 38.7619,
      speed: 24
    },
    pickupStop: {
      name: 'Bole Atlas',
      location: {
        coordinates: [38.763611, 9.022736]
      }
    },
    dropoffStop: {
      name: 'School Gate',
      location: {
        coordinates: [38.7712, 9.0374]
      }
    }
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
    return response.data.children || [];
  } catch (_error) {
    return demoChildren;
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
        state.children = action.payload;
        state.selectedChild = state.selectedChild ?? action.payload[0] ?? null;
      })
      .addCase(fetchMyChildren.rejected, (state) => {
        state.loading = false;
        state.error = 'Unable to load children';
      });
  }
});

export const { selectChild } = parentSlice.actions;
export default parentSlice.reducer;