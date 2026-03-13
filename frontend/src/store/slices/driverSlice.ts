import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface DriverBusInfo {
  id: string;
  busNumber: string;
  assignedRoute?: string;
}

interface DriverState {
  currentTrip: any;
  busInfo: DriverBusInfo | null;
  loading: boolean;
}

const initialState: DriverState = {
  currentTrip: null,
  busInfo: {
    id: 'bus-1',
    busNumber: 'SB-101',
    assignedRoute: 'route-1'
  },
  loading: false
};

const driverSlice = createSlice({
  name: 'driver',
  initialState,
  reducers: {
    setCurrentTrip: (state, action: PayloadAction<any>) => {
      state.currentTrip = action.payload;
    }
  }
});

export const { setCurrentTrip } = driverSlice.actions;
export default driverSlice.reducer;