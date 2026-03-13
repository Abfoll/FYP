import { createSlice } from '@reduxjs/toolkit';

const busSlice = createSlice({
  name: 'bus',
  initialState: {
    items: [],
    selectedBus: null,
    loading: false
  },
  reducers: {}
});

export default busSlice.reducer;