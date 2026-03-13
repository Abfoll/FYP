import { createSlice } from '@reduxjs/toolkit';

const studentSlice = createSlice({
  name: 'student',
  initialState: {
    items: [],
    loading: false
  },
  reducers: {}
});

export default studentSlice.reducer;