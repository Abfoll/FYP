// mobile/src/config/index.ts
import { NativeModules } from 'react-native';
import Constants from 'expo-constants';

const LOCAL_API_BASE_URL = 'http://localhost:5000';

function normalizeHost(hostLike: string | null | undefined): string | null {
  if (!hostLike || typeof hostLike !== 'string') {
    return null;
  }

  const host = hostLike.split(':')[0]?.trim();
  if (!host || host === 'localhost' || host === '127.0.0.1') {
    return null;
  }

  return host;
}

function getRuntimeHostBaseUrl(): string | null {
  const expoHostUri = (Constants.expoConfig as any)?.hostUri as string | undefined;
  const expoGoDebuggerHost = (Constants.expoGoConfig as any)?.debuggerHost as string | undefined;
  const manifestDebuggerHost = (Constants.manifest as any)?.debuggerHost as string | undefined;
  const manifest2Host = (Constants.manifest2 as any)?.extra?.expoClient?.hostUri as string | undefined;
  const scriptURL = NativeModules?.SourceCode?.scriptURL as string | undefined;

  const host =
    normalizeHost(expoHostUri) ||
    normalizeHost(expoGoDebuggerHost) ||
    normalizeHost(manifestDebuggerHost) ||
    normalizeHost(manifest2Host) ||
    (() => {
      if (!scriptURL || typeof scriptURL !== 'string') {
        return null;
      }

      try {
        const parsed = new URL(scriptURL);
        return normalizeHost(parsed.host);
      } catch (_error) {
        return null;
      }
    })();

  return host ? `http://${host}:5000` : null;
}

const API_BASE_URL =
  (() => {
    const envBaseUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

    if (envBaseUrl) {
      try {
        const parsed = new URL(envBaseUrl);
        const isLocalHost = ['localhost', '127.0.0.1', '0.0.0.0'].includes(parsed.hostname);

        if (!isLocalHost && typeof window !== 'undefined') {
          return LOCAL_API_BASE_URL;
        }

        return envBaseUrl;
      } catch (_error) {
        return typeof window !== 'undefined' ? LOCAL_API_BASE_URL : envBaseUrl;
      }
    }

    return getRuntimeHostBaseUrl() || LOCAL_API_BASE_URL;
  })();

export const API_CONFIG = {
  BASE_URL: API_BASE_URL,
  SOCKET_URL: API_BASE_URL,
  GRAPHQL_URL: `${API_BASE_URL}/graphql`,
  GOOGLE_MAPS_API_KEY: 'YOUR_GOOGLE_MAPS_API_KEY',
  MAP_STYLE: 'https://maps.googleapis.com/maps/api/js?key=YOUR_KEY&libraries=places',
  TIMEOUT: 30000,
  RETRY_ATTEMPTS: 3
};

export const NOTIFICATION_CONFIG = {
  CHANNEL_ID: 'school-bus-tracker',
  CHANNEL_NAME: 'School Bus Tracker',
  CHANNEL_DESCRIPTION: 'Notifications for bus tracking updates',
  SOUND: 'default',
  VIBRATE: true,
  PRIORITY: 'high'
};

export const COLORS = {
  primary: '#0086AA',
  secondary: '#009688',
  accent: '#FF6B6B',
  background: '#FFFFFF',
  surface: '#F5F5F5',
  text: '#333333',
  textLight: '#666666',
  border: '#E0E0E0',
  error: '#F44336',
  success: '#4CAF50',
  warning: '#FFC107',
  info: '#2196F3',
  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent'
};

export const ETHIOPIAN_CITIES = [
  'Addis Ababa',
  'Adama',
  'Bahir Dar',
  'Gondar',
  'Mekelle',
  'Hawassa',
  'Jimma',
  'Dire Dawa',
  'Dessie',
  'Jijiga'
];

export const SUB_CITIES = {
  'Addis Ababa': [
    'Addis Ketema',
    'Akaky Kaliti',
    'Arada',
    'Bole',
    'Gullele',
    'Kirkos',
    'Kolfe Keranio',
    'Lideta',
    'Nifas Silk-Lafto',
    'Yeka'
  ]
};