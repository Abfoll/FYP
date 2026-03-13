// mobile/src/config/index.ts
export const API_CONFIG = {
  BASE_URL: 'http://192.168.1.100:5000', // Replace with your backend IP
  SOCKET_URL: 'http://192.168.1.100:5000',
  GRAPHQL_URL: 'http://192.168.1.100:5000/graphql',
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