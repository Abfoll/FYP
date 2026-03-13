// mobile/src/store/store.ts
import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import busReducer from './slices/busSlice';
import tripReducer from './slices/tripSlice';
import studentReducer from './slices/studentSlice';
import notificationReducer from './slices/notificationSlice';
import parentReducer from './slices/parentSlice';
import driverReducer from './slices/driverSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    bus: busReducer,
    trip: tripReducer,
    student: studentReducer,
    notification: notificationReducer,
    parent: parentReducer,
    driver: driverReducer
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
      immutableCheck: false
    })
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;