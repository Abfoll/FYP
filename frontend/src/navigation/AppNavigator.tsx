// mobile/src/navigation/AppNavigator.tsx
import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { MaterialIcons as Icon } from '@expo/vector-icons';
import { RootState } from '../store/store';
import { hydrateAuth } from '../store/slices/authSlice';
import CommonLoginScreen from '../screens/auth/CommonLoginScreen';

import ParentHomeScreen from '../screens/parent/ParentHomeScreen';
import ParentTrackingScreen from '../screens/parent/ParentTrackingScreen';
import ParentScheduleScreen from '../screens/parent/ParentScheduleScreen';
import ParentNotificationScreen from '../screens/parent/ParentNotificationScreen';
import ParentChildrenScreen from '../screens/parent/ParentChildrenScreen';
import ParentSettingsScreen from '../screens/parent/ParentSettingsScreen';
import ParentSettingsDetailScreen from '../screens/parent/ParentSettingsDetailScreen';
import DriverHomeScreen from '../screens/driver/DriverHomeScreen';
import DriverTripScreen from '../screens/driver/DriverTripScreen';
import DriverEmergencyScreen from '../screens/driver/DriverEmergencyScreen';
import DriverAttendanceScreen from '../screens/driver/DriverAttendanceScreen';
import DriverRouteScreen from '../screens/driver/DriverRouteScreen';
import DriverCommentsScreen from '../screens/driver/DriverCommentsScreen';
import DriverProfileScreen from '../screens/driver/DriverProfileScreen';

const Stack = createStackNavigator();

const createPlaceholderScreen = (title: string, message?: string) => {
  const PlaceholderScreen = () => (
    <View style={styles.placeholderContainer}>
      <Text style={styles.placeholderTitle}>{title}</Text>
      <Text style={styles.placeholderMessage}>
        {message ?? 'This screen is not implemented in the current frontend yet.'}
      </Text>
    </View>
  );

  return PlaceholderScreen;
};

const SplashScreen = createPlaceholderScreen('Loading', 'Preparing your workspace...');
const LoginScreen = CommonLoginScreen;
const RegisterScreen = createPlaceholderScreen('Register');
const VerifyPhoneScreen = createPlaceholderScreen('Verify Phone');
const AdminHomeScreen = createPlaceholderScreen('Admin Dashboard');
const AdminUsersScreen = createPlaceholderScreen('User Management');
const AdminBusesScreen = createPlaceholderScreen('Bus Management');
const AdminRoutesScreen = createPlaceholderScreen('Route Management');
const AdminStudentsScreen = createPlaceholderScreen('Student Management');
const AdminTripsScreen = createPlaceholderScreen('Trip History');
const AdminAnalyticsScreen = createPlaceholderScreen('Analytics');
const AdminSettingsScreen = createPlaceholderScreen('Settings');

const ParentTab = createBottomTabNavigator();

type MaterialIconName = keyof typeof Icon.glyphMap;

const parentTabIcons: Record<string, MaterialIconName> = {
  ParentHome: 'home-filled',
  LiveTrack: 'my-location',
  Schedule: 'event-note',
  Notification: 'notifications-active',
  MyChildren: 'supervisor-account',
  Setting: 'settings'
};

const AuthStack = () => (
  <Stack.Navigator id="auth-stack" screenOptions={{ headerShown: false }}>
    <Stack.Screen name="Login" component={LoginScreen} />
  </Stack.Navigator>
);

const ParentTabs = () => (
  <ParentTab.Navigator
    id="parent-tabs"
    screenOptions={({ route }) => ({
      headerShown: false,
      tabBarActiveTintColor: '#0F4C81',
      tabBarInactiveTintColor: '#94A3B8',
      tabBarLabelStyle: styles.tabBarLabel,
      tabBarStyle: styles.tabBar,
      tabBarIcon: ({ color, size, focused }) => (
        <View style={[styles.tabIconWrap, focused && styles.tabIconWrapActive]}>
          <Icon name={parentTabIcons[route.name] ?? 'radio-button-unchecked'} size={size} color={color} />
        </View>
      )
    })}
  >
    <ParentTab.Screen
      name="ParentHome"
      component={ParentHomeScreen}
      options={{ tabBarLabel: 'Home' }}
    />
    <ParentTab.Screen
      name="LiveTrack"
      component={ParentTrackingScreen}
      options={{ tabBarLabel: 'Live Track' }}
    />
    <ParentTab.Screen
      name="Schedule"
      component={ParentScheduleScreen}
      options={{ tabBarLabel: 'Schedule' }}
    />
    <ParentTab.Screen
      name="Notification"
      component={ParentNotificationScreen}
      options={{ tabBarLabel: 'Notification' }}
    />
    <ParentTab.Screen
      name="MyChildren"
      component={ParentChildrenScreen}
      options={{ tabBarLabel: 'My Children' }}
    />
    <ParentTab.Screen
      name="Setting"
      component={ParentSettingsScreen}
      options={{ tabBarLabel: 'Setting' }}
    />
  </ParentTab.Navigator>
);

const ParentStack = () => (
  <Stack.Navigator id="parent-stack">
    <Stack.Screen 
      name="ParentTabs" 
      component={ParentTabs} 
      options={{ headerShown: false }}
    />
    <Stack.Screen 
      name="Tracking" 
      component={ParentTrackingScreen} 
      options={{ title: 'Live Tracking' }}
    />
    <Stack.Screen
      name="ParentSettingDetail"
      component={ParentSettingsDetailScreen}
      options={{ title: 'Setting Details' }}
    />
  </Stack.Navigator>
);

const DriverStack = () => (
  <Stack.Navigator id="driver-stack">
    <Stack.Screen 
      name="DriverHome" 
      component={DriverHomeScreen} 
      options={{ title: 'Driver Dashboard', headerShown: false }}
    />
    <Stack.Screen 
      name="Trip" 
      component={DriverTripScreen} 
      options={{ title: 'Active Trip' }}
    />
    <Stack.Screen 
      name="Attendance" 
      component={DriverAttendanceScreen} 
      options={{ title: 'Attendance' }}
    />
    <Stack.Screen 
      name="Emergency" 
      component={DriverEmergencyScreen} 
      options={{ title: 'Emergency' }}
    />
    <Stack.Screen 
      name="DriverProfile" 
      component={DriverProfileScreen} 
      options={{ title: 'Profile' }}
    />
    <Stack.Screen 
      name="Route" 
      component={DriverRouteScreen} 
      options={{ title: 'My Route' }}
    />
    <Stack.Screen 
      name="DriverComments" 
      component={DriverCommentsScreen} 
      options={{ title: 'Driver Comments' }}
    />
  </Stack.Navigator>
);

const AdminStack = () => (
  <Stack.Navigator id="admin-stack">
    <Stack.Screen 
      name="AdminHome" 
      component={AdminHomeScreen} 
      options={{ title: 'Admin Dashboard', headerShown: false }}
    />
    <Stack.Screen 
      name="Users" 
      component={AdminUsersScreen} 
      options={{ title: 'User Management' }}
    />
    <Stack.Screen 
      name="Buses" 
      component={AdminBusesScreen} 
      options={{ title: 'Bus Management' }}
    />
    <Stack.Screen 
      name="Routes" 
      component={AdminRoutesScreen} 
      options={{ title: 'Route Management' }}
    />
    <Stack.Screen 
      name="Students" 
      component={AdminStudentsScreen} 
      options={{ title: 'Student Management' }}
    />
    <Stack.Screen 
      name="Trips" 
      component={AdminTripsScreen} 
      options={{ title: 'Trip History' }}
    />
    <Stack.Screen 
      name="Analytics" 
      component={AdminAnalyticsScreen} 
      options={{ title: 'Analytics' }}
    />
    <Stack.Screen 
      name="Settings" 
      component={AdminSettingsScreen} 
      options={{ title: 'Settings' }}
    />
  </Stack.Navigator>
);

export const AppNavigator = () => {
  const dispatch = useDispatch<any>();
  const { isAuthenticated, user } = useSelector((state: RootState) => state.auth);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    const checkToken = async () => {
      await dispatch(hydrateAuth());
      setIsLoading(false);
    };

    checkToken();
  }, [dispatch]);

  if (isLoading) {
    return <SplashScreen />;
  }

  return (
    <NavigationContainer>
      {!isAuthenticated ? (
        <AuthStack />
      ) : (
        <>
          {user?.role === 'parent' && <ParentStack />}
          {user?.role === 'driver' && <DriverStack />}
          {user?.role === 'attender' && <DriverStack />}
          {user?.role === 'admin' && <AdminStack />}
        </>
      )}
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  placeholderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#FFFFFF'
  },
  placeholderTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#333333',
    marginBottom: 12
  },
  placeholderMessage: {
    fontSize: 16,
    textAlign: 'center',
    color: '#666666'
  },
  onboardingContainer: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
    backgroundColor: '#F4F7FB'
  },
  heroPanel: {
    backgroundColor: '#0C4A6E',
    borderRadius: 24,
    padding: 24,
    marginBottom: 20
  },
  heroEyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: '#BAE6FD',
    marginBottom: 10
  },
  heroTitle: {
    fontSize: 30,
    lineHeight: 38,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 12
  },
  heroSubtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: '#D7F0FF'
  },
  demoButton: {
    borderRadius: 20,
    padding: 20,
    marginBottom: 14
  },
  parentButton: {
    backgroundColor: '#FFFFFF'
  },
  driverButton: {
    backgroundColor: '#DCFCE7'
  },
  adminButton: {
    backgroundColor: '#FEF3C7'
  },
  demoButtonTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 6
  },
  demoButtonSubtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: '#4B5563'
  },
  tabBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 14,
    height: 78,
    paddingTop: 8,
    paddingBottom: 10,
    borderTopWidth: 0,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    elevation: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 20
  },
  tabBarLabel: {
    fontSize: 10,
    fontWeight: '700'
  },
  tabIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center'
  },
  tabIconWrapActive: {
    backgroundColor: '#DBEAFE'
  }
});