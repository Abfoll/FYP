import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { firebaseAuth } from './firebase';
import { api } from './api';

const STORAGE_KEYS = {
  token: 'adminToken',
  refreshToken: 'adminRefreshToken',
  user: 'adminUser'
};

export interface AdminUser {
  _id?: string;
  id?: string;
  fullName: string;
  email: string;
  role: 'admin' | 'driver' | 'parent' | 'attender';
  isVerified?: boolean;
  isActive?: boolean;
}

interface LoginResponse {
  success: boolean;
  token: string;
  refreshToken: string | null;
  user: AdminUser;
}

export async function loginAdminWithEmail(email: string, password: string): Promise<AdminUser> {
  const normalizedEmail = email.trim().toLowerCase();
  let token: string;
  let refreshToken: string | null;
  let user: AdminUser;

  try {
    const credential = await signInWithEmailAndPassword(firebaseAuth, normalizedEmail, password);
    const idToken = await credential.user.getIdToken();
    const response = await api.post<LoginResponse>('/auth/firebase-login', { idToken });
    ({ token, refreshToken, user } = response.data);
  } catch (_firebaseError) {
    const response = await api.post<LoginResponse>('/auth/demo-login', {
      email: normalizedEmail,
      password
    });
    ({ token, refreshToken, user } = response.data);
  }

  if (user.role !== 'admin') {
    await signOut(firebaseAuth);
    throw new Error('Only admin accounts can access this dashboard.');
  }

  localStorage.setItem(STORAGE_KEYS.token, token);
  if (refreshToken) {
    localStorage.setItem(STORAGE_KEYS.refreshToken, refreshToken);
  } else {
    localStorage.removeItem(STORAGE_KEYS.refreshToken);
  }
  localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(user));

  return user;
}

export async function logoutAdmin() {
  try {
    await signOut(firebaseAuth);
  } catch (_error) {
    // Ignore local sign-out failures and continue cleanup.
  }

  localStorage.removeItem(STORAGE_KEYS.token);
  localStorage.removeItem(STORAGE_KEYS.refreshToken);
  localStorage.removeItem(STORAGE_KEYS.user);

  try {
    await api.post('/auth/logout');
  } catch (_error) {
    // Ignore backend logout errors.
  }
}

export function getAuthToken() {
  return localStorage.getItem(STORAGE_KEYS.token);
}

export function getAdminUser(): AdminUser | null {
  const userJson = localStorage.getItem(STORAGE_KEYS.user);
  if (!userJson) {
    return null;
  }

  try {
    return JSON.parse(userJson) as AdminUser;
  } catch (_error) {
    return null;
  }
}

export function isAdminAuthenticated() {
  const token = getAuthToken();
  const user = getAdminUser();
  return Boolean(token && user && user.role === 'admin');
}
