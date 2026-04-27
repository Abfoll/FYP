// mobile/src/store/slices/authSlice.ts
import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../../services/api';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { firebaseAuth } from '../../services/firebase';

const AUTH_STORAGE_KEYS = {
  token: 'token',
  refreshToken: 'refreshToken',
  user: 'authUser'
};

const FIREBASE_LOGIN_TIMEOUT_MS = 6000;

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, errorMessage: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => reject(new Error(errorMessage)), timeoutMs);
    })
  ]);
}

function getFirebaseErrorMessage(error: any): string {
  const code = error?.code || '';

  if (code === 'auth/invalid-credential' || code === 'auth/invalid-email' || code === 'auth/user-not-found' || code === 'auth/wrong-password') {
    return 'Invalid email or password';
  }

  if (code === 'auth/network-request-failed') {
    return 'Network error. Please check your internet connection and try again.';
  }

  return error?.message || 'Unable to sign in. Please try again.';
}

function getAuthErrorMessage(error: any): string {
  const message = error?.response?.data?.message || error?.message;

  if (!message) {
    return 'Unable to sign in. Please check your connection and try again.';
  }

  if (typeof message === 'string' && message.toLowerCase() === 'login failed') {
    return 'Unable to sign in. Please check your connection and try again.';
  }

  return message;
}

interface User {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  role: 'admin' | 'driver' | 'parent' | 'attender';
  profileImage?: string;
  language: 'am' | 'en' | 'om' | 'ti';
  isVerified?: boolean;
}

interface LoginResponse {
  success: boolean;
  token: string;
  refreshToken: string | null;
  user: User;
}

interface AuthState {
  user: User | null;
  token: string | null;
  refreshToken: string | null;
  isLoading: boolean;
  error: string | null;
  isAuthenticated: boolean;
}

const initialState: AuthState = {
  user: null,
  token: null,
  refreshToken: null,
  isLoading: false,
  error: null,
  isAuthenticated: false
};

export const login = createAsyncThunk(
  'auth/login',
  async ({ email, password }: { email: string; password: string }, { rejectWithValue }) => {
    try {
      const normalizedEmail = email.trim().toLowerCase();
      let response;

      try {
        response = await api.post<LoginResponse>('/auth/demo-login', {
          email: normalizedEmail,
          password
        });
      } catch (demoError: any) {
        const status = demoError?.response?.status;
        const demoMessage = demoError?.response?.data?.message;

        // If demo endpoint responded, return that message directly.
        // Fall back to Firebase only when backend is unreachable (no HTTP status).
        if (typeof status === 'number') {
          if (status === 401) {
            return rejectWithValue(demoMessage || 'Invalid email or password');
          }

          if (status === 0) {
            return rejectWithValue(
              demoMessage ||
                'Unable to reach backend API. Check server status and API URL in frontend/src/config/index.ts.'
            );
          }

          return rejectWithValue(demoMessage || 'Unable to login with demo account right now.');
        }

        try {
          const credential = await withTimeout(
            signInWithEmailAndPassword(firebaseAuth, normalizedEmail, password),
            FIREBASE_LOGIN_TIMEOUT_MS,
            'Firebase login timed out'
          );
          const idToken = await credential.user.getIdToken();
          response = await api.post<LoginResponse>('/auth/firebase-login', { idToken });
        } catch (firebaseError: any) {
          return rejectWithValue(getFirebaseErrorMessage(firebaseError));
        }
      }

      const { token, refreshToken, user } = response.data;

      // Store tokens
      await AsyncStorage.setItem(AUTH_STORAGE_KEYS.token, token);
      if (refreshToken) {
        await AsyncStorage.setItem(AUTH_STORAGE_KEYS.refreshToken, refreshToken);
      } else {
        await AsyncStorage.removeItem(AUTH_STORAGE_KEYS.refreshToken);
      }
      await AsyncStorage.setItem(AUTH_STORAGE_KEYS.user, JSON.stringify(user));

      return { token, refreshToken, user };
    } catch (error: any) {
      return rejectWithValue(getAuthErrorMessage(error));
    }
  }
);

export const hydrateAuth = createAsyncThunk('auth/hydrate', async () => {
  const [token, refreshToken, userString] = await Promise.all([
    AsyncStorage.getItem(AUTH_STORAGE_KEYS.token),
    AsyncStorage.getItem(AUTH_STORAGE_KEYS.refreshToken),
    AsyncStorage.getItem(AUTH_STORAGE_KEYS.user)
  ]);

  if (!token || !userString) {
    return null;
  }

  try {
    return {
      token,
      refreshToken,
      user: JSON.parse(userString) as User
    };
  } catch (_error) {
    await AsyncStorage.multiRemove([
      AUTH_STORAGE_KEYS.token,
      AUTH_STORAGE_KEYS.refreshToken,
      AUTH_STORAGE_KEYS.user
    ]);
    return null;
  }
});

export const register = createAsyncThunk(
  'auth/register',
  async (userData: any, { rejectWithValue }) => {
    try {
      const response = await api.post('/auth/register', userData);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Registration failed');
    }
  }
);

export const verifyPhone = createAsyncThunk(
  'auth/verifyPhone',
  async ({ phone, code }: { phone: string; code: string }, { rejectWithValue }) => {
    try {
      const response = await api.post('/auth/verify-phone', { phone, code });
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Verification failed');
    }
  }
);

export const logout = createAsyncThunk('auth/logout', async () => {
  try {
    await signOut(firebaseAuth);
  } catch (_error) {
    // Ignore local Firebase sign-out failures and continue with local cleanup.
  }

  await Promise.all([
    AsyncStorage.removeItem(AUTH_STORAGE_KEYS.token),
    AsyncStorage.removeItem(AUTH_STORAGE_KEYS.refreshToken),
    AsyncStorage.removeItem(AUTH_STORAGE_KEYS.user)
  ]);

  // Local sign-out should always succeed even if backend logout fails.
  try {
    await api.post('/auth/logout');
  } catch (_error) {
    // Ignore server/network failures and proceed with local logout.
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setUser: (state, action: PayloadAction<User>) => {
      state.user = action.payload;
      state.isAuthenticated = true;
    },
    clearError: (state) => {
      state.error = null;
    },
    updateLanguage: (state, action: PayloadAction<'am' | 'en' | 'om' | 'ti'>) => {
      if (state.user) {
        state.user.language = action.payload;
      }
    }
  },
  extraReducers: (builder) => {
    builder
      // Login
      .addCase(login.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.isLoading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
        state.refreshToken = action.payload.refreshToken;
        state.isAuthenticated = true;
      })
      .addCase(login.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      // Hydrate local auth session
      .addCase(hydrateAuth.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(hydrateAuth.fulfilled, (state, action) => {
        state.isLoading = false;
        if (!action.payload) {
          return;
        }

        state.user = action.payload.user;
        state.token = action.payload.token;
        state.refreshToken = action.payload.refreshToken;
        state.isAuthenticated = true;
      })
      .addCase(hydrateAuth.rejected, (state) => {
        state.isLoading = false;
      })
      // Register
      .addCase(register.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(register.fulfilled, (state) => {
        state.isLoading = false;
      })
      .addCase(register.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      // Verify Phone
      .addCase(verifyPhone.fulfilled, (state) => {
        if (state.user) {
          state.user.isVerified = true;
        }
      })
      // Logout
      .addCase(logout.fulfilled, (state) => {
        state.user = null;
        state.token = null;
        state.refreshToken = null;
        state.isAuthenticated = false;
      })
      .addCase(logout.rejected, (state) => {
        // Keep app behavior predictable: clear local auth state even when thunk rejects.
        state.user = null;
        state.token = null;
        state.refreshToken = null;
        state.isAuthenticated = false;
      });
  }
});

export const { setUser, clearError, updateLanguage } = authSlice.actions;
export default authSlice.reducer;