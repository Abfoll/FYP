import { createSlice } from '@reduxjs/toolkit';

const tripSlice = createSlice({
  name: 'trip',
  initialState: {
    items: [],
    currentTrip: null,
    loading: false
  },
  reducers: {}
});

export default tripSlice.reducer;