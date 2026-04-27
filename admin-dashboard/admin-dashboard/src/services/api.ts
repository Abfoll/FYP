import axios from 'axios';
import { firebaseAuth } from './firebase';

const baseURL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
const TOKEN_KEY = 'adminToken';
const USER_KEY = 'adminUser';
const REFRESH_TOKEN_KEY = 'adminRefreshToken';

export const api = axios.create({
  baseURL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json'
  }
});

api.interceptors.request.use(async (config) => {
  let token = localStorage.getItem(TOKEN_KEY);

  if (firebaseAuth.currentUser) {
    token = await firebaseAuth.currentUser.getIdToken();
    localStorage.setItem(TOKEN_KEY, token);
  }

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
    }

    return Promise.reject(error);
  }
);
