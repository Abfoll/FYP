// mobile/src/screens/driver/DriverHomeScreen.tsx
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
  Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useSelector, useDispatch } from 'react-redux';
import { MaterialIcons as Icon } from '@expo/vector-icons';
import { Card, Button, Avatar, Badge, ActivityIndicator, Switch } from 'react-native-paper';
import * as Location from 'expo-location';
import MapView, { Marker } from 'react-native-maps';
import { COLORS } from '../../config';
import { AppDispatch, RootState } from '../../store/store';
import { useSocket } from '../../hooks/useSocket';
import { useTranslation } from '../../hooks/useTranslation';
import { checkNetworkStatus } from '../../utils/network';
import { formatTime } from '../../utils/helpers';
import api from '../../services/api';
import { startDriverTrip, syncDriverStats } from '../../store/slices/driverSlice';
import { logout } from '../../store/slices/authSlice';

type DriverLiveLocation = {
  lat: number;
  lng: number;
  speed: number;
  heading: number | null;
  accuracy: number | null;
  timestamp: Date;
  source: 'esp' | 'device';
};

const DriverHomeScreen = () => {
  const navigation = useNavigation<any>();
  const dispatch = useDispatch<AppDispatch>();
  const { t } = useTranslation();
  const { user } = useSelector((state: RootState) => state.auth);
  const { currentTrip, busInfo, stats } = useSelector((state: RootState) => state.driver);
  const [isOnline, setIsOnline] = useState(false);
  const [trackingEnabled, setTrackingEnabled] = useState(false);
  const [location, setLocation] = useState<DriverLiveLocation | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const locationSubscriptionRef = useRef<Location.LocationSubscription | null>(null);
  const startingTripRef = useRef(false);

  const { socket, emit, on, off } = useSocket();

  useEffect(() => {
    initializeDriver();
    setupSocketListeners();
    checkPermissions();

    return () => {
      stopLocationTracking();
      cleanupSocketListeners();
    };
  }, []);

  useEffect(() => {
    if (!busInfo?.id && !busInfo?.busNumber) {
      return;
    }

    const roomPayload = {
      busId: busInfo?.id,
      busNumber: busInfo?.busNumber
    };

    emit('join-bus-room', roomPayload);

    return () => {
      emit('leave-bus-room', roomPayload);
    };
  }, [busInfo?.id, busInfo?.busNumber]);

  const initializeDriver = async () => {
    try {
      const response = await api.get<{
        todayTrips: number;
        studentsBoarded: number;
        onTimePercentage: number;
        distance: number;
      }>(`/drivers/stats?busId=${busInfo?.id || 'bus01'}`);

      dispatch(syncDriverStats(response.data));
    } catch (error) {
      // Keep local defaults when backend stats are unavailable.
    }

    await checkActiveTrip();
  };

  const stopLocationTracking = async () => {
    if (locationSubscriptionRef.current) {
      locationSubscriptionRef.current.remove();
      locationSubscriptionRef.current = null;
    }
  };

  const checkPermissions = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(t('error'), t('locationError'));
    }
  };

  const startLocationTracking = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(t('error'), t('locationError'));
      return;
    }

    await stopLocationTracking();

    locationSubscriptionRef.current = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.BestForNavigation,
        timeInterval: 5000,
        distanceInterval: 10
      },
      (position) => {
        handleLocationUpdate(position);
      }
    );
  };

  const setupSocketListeners = () => {
    on('bus-location', handleBusLocationUpdate);
    on('trip-started', handleTripStarted);
    on('emergency-alert', handleEmergencyAlert);
    on('student-boarded', handleStudentBoarded);
    on('route-updated', handleRouteUpdated);
  };

  const cleanupSocketListeners = () => {
    off('bus-location');
    off('trip-started');
    off('emergency-alert');
    off('student-boarded');
    off('route-updated');
  };

  const handleBusLocationUpdate = (data) => {
    console.debug('[Driver] bus-location', data);
    const latitude = data?.lat;
    const longitude = data?.lng ?? data?.lon;

    if (typeof latitude !== 'number' || typeof longitude !== 'number') {
      return;
    }

    setLocation({
      lat: latitude,
      lng: longitude,
      speed: Number(data?.speed) || 0,
      heading: typeof data?.heading === 'number' ? data.heading : null,
      accuracy: typeof data?.accuracy === 'number' ? data.accuracy : null,
      timestamp: data?.timestamp ? new Date(data.timestamp) : new Date(),
      source: 'esp'
    });

    if (!currentTrip && busInfo?.assignedRoute) {
      void handleStartTrip({ silent: true });
    }
  };

  const handleLocationUpdate = (locationData: Location.LocationObject) => {
    const { latitude, longitude, speed, heading, accuracy } = locationData.coords;
    
    setLocation({
      lat: latitude,
      lng: longitude,
      speed: speed * 3.6, // Convert m/s to km/h
      heading,
      accuracy,
      timestamp: new Date(),
      source: 'device'
    });

    // Send location to server if tracking enabled and online
    if (trackingEnabled && isOnline) {
      emit('driver-location-update', {
        busId: busInfo?.id,
        busNumber: busInfo?.busNumber,
        driverId: user?.id,
        location: {
          lat: latitude,
          lng: longitude,
          speed: speed * 3.6,
          heading,
          timestamp: new Date()
        }
      });
    }
  };

  const checkActiveTrip = async () => {
    try {
      const response = await api.get(`/drivers/active-trip?busId=${busInfo?.id || 'bus01'}`);
      if (response.data) {
        dispatch(startDriverTrip({ trip: response.data }));
        navigation.navigate('Trip', { trip: response.data });
      }
    } catch (error) {
      console.error('Error checking active trip:', error);
    }
  };

  const handleStartTrip = async ({ silent = false }: { silent?: boolean } = {}) => {
    if (!busInfo?.assignedRoute || !busInfo?.id || currentTrip || startingTripRef.current) {
      return;
    }

    startingTripRef.current = true;

    try {
      const response = await api.post('/trips/start', {
        routeId: busInfo.assignedRoute,
        busId: busInfo.id
      });

      if (response.data) {
        dispatch(startDriverTrip({ trip: response.data, routeId: busInfo?.assignedRoute }));
        setTrackingEnabled(true);
        navigation.navigate('Trip', { trip: response.data });
      }
    } catch (error) {
      if (!silent) {
        Alert.alert(t('error'), t('tripStartError'));
      }

      // Fall back to local trip generation when backend trip endpoint is unavailable.
      const localTrip = {
        id: `trip-local-${Date.now()}`,
        type: 'morning_pickup',
        status: 'active',
        routeId: busInfo?.assignedRoute,
        routeName: 'Assigned Route',
        checkpoints: [
          {
            stopId: 'local-stop-1',
            stopName: 'Current Route Stop 1',
            scheduledArrival: new Date().toISOString()
          },
          {
            stopId: 'local-stop-2',
            stopName: 'Current Route Stop 2',
            scheduledArrival: new Date(Date.now() + 15 * 60000).toISOString()
          }
        ]
      };

      dispatch(startDriverTrip({ trip: localTrip, routeId: busInfo?.assignedRoute }));
      setTrackingEnabled(true);
      navigation.navigate('Trip', { trip: localTrip });
    } finally {
      startingTripRef.current = false;
    }
  };

  const handleTripStarted = (data) => {
    dispatch(startDriverTrip({ trip: data, routeId: data?.routeId }));
    Alert.alert(t('tripStarted'), t('tripStartedMessage'));
  };

  const handleEmergencyAlert = (data) => {
    Alert.alert(
      '🚨 ' + t('emergency'),
      data.description,
      [
        { text: t('view'), onPress: () => navigation.navigate('Emergency', { data }) },
        { text: t('dismiss') }
      ]
    );
  };

  const handleStudentBoarded = (data) => {
    dispatch(
      syncDriverStats({
        studentsBoarded: Math.max(stats.studentsBoarded, 0) + 1
      })
    );
  };

  const handleRouteUpdated = (data) => {
    Alert.alert(t('routeUpdated'), t('routeUpdatedMessage'));
  };

  const toggleTracking = async (enabled) => {
    if (enabled) {
      const networkStatus = await checkNetworkStatus();
      if (!networkStatus) {
        Alert.alert(t('error'), t('noInternetConnection'));
        return;
      }

      await startLocationTracking();
      setIsOnline(true);
      setTrackingEnabled(true);

      // Send driver online status
      emit('driver-status', {
        driverId: user?.id,
        status: 'online',
        busId: busInfo?.id
      });
    } else {
      await stopLocationTracking();
      setIsOnline(false);
      setTrackingEnabled(false);

      emit('driver-status', {
        driverId: user?.id,
        status: 'offline',
        busId: busInfo?.id
      });
    }
  };

  const handleEmergencyPress = () => {
    navigation.navigate('Emergency');
  };

  const handleViewAttendance = () => {
    navigation.navigate('Attendance');
  };

  const handleViewRoute = () => {
    navigation.navigate('Route');
  };

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await stopLocationTracking();
          setTrackingEnabled(false);
          setIsOnline(false);

          emit('driver-status', {
            driverId: user?.id,
            status: 'offline',
            busId: busInfo?.id
          });

          await dispatch(logout());
        }
      }
    ]);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      const response = await api.get<{
        todayTrips: number;
        studentsBoarded: number;
        onTimePercentage: number;
        distance: number;
      }>(`/drivers/stats?busId=${busInfo?.id || 'bus01'}`);

      dispatch(syncDriverStats(response.data));
    } catch (error) {
      // Keep local stats when backend is unavailable.
    }
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>
            {t('welcome')}, {user?.fullName?.split(' ')[0]}!
          </Text>
          <Text style={styles.busInfo}>
            {t('bus')}: {busInfo?.busNumber || 'Not Assigned'}
          </Text>
        </View>
        <View style={styles.headerIcons}>
          <TouchableOpacity onPress={handleLogout} style={styles.iconButton}>
            <Icon name="logout" size={24} color={COLORS.error} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('DriverProfile')}
            style={styles.iconButton}
          >
            <Icon name="account-circle" size={24} color={COLORS.text} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Online Status Toggle */}
      <Card style={styles.statusCard}>
        <Card.Content style={styles.statusCardContent}>
          <View style={styles.statusInfo}>
            <Icon 
              name={isOnline ? "wifi" : "wifi-off"} 
              size={24} 
              color={isOnline ? COLORS.success : COLORS.error} 
            />
            <View style={styles.statusText}>
              <Text style={styles.statusTitle}>
                {isOnline ? t('online') : t('offline')}
              </Text>
              <Text style={styles.statusSubtitle}>
                {isOnline ? t('trackingActive') : t('trackingInactive')}
              </Text>
            </View>
          </View>
          <Switch
            value={isOnline}
            onValueChange={toggleTracking}
            color={COLORS.primary}
          />
        </Card.Content>
      </Card>

      {/* Stats Cards */}
      <View style={styles.statsContainer}>
        <Card style={[styles.statCard, { backgroundColor: COLORS.primary + '20' }]}>
          <Card.Content>
            <Icon name="timeline" size={30} color={COLORS.primary} />
            <Text style={styles.statNumber}>{stats.todayTrips}</Text>
            <Text style={styles.statLabel}>{t('todayTrips')}</Text>
          </Card.Content>
        </Card>

        <Card style={[styles.statCard, { backgroundColor: COLORS.secondary + '20' }]}>
          <Card.Content>
            <Icon name="people" size={30} color={COLORS.secondary} />
            <Text style={styles.statNumber}>{stats.studentsBoarded}</Text>
            <Text style={styles.statLabel}>{t('studentsBoarded')}</Text>
          </Card.Content>
        </Card>

        <Card style={[styles.statCard, { backgroundColor: COLORS.success + '20' }]}>
          <Card.Content>
            <Icon name="access-time" size={30} color={COLORS.success} />
            <Text style={styles.statNumber}>{stats.onTimePercentage}%</Text>
            <Text style={styles.statLabel}>{t('onTime')}</Text>
          </Card.Content>
        </Card>
      </View>

      {/* Quick Actions */}
      <ScrollView 
        style={styles.actionsContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Trip Cards */}
        {currentTrip && (
          <Card style={styles.activeTripCard}>
            <Card.Content>
              <View style={styles.tripHeader}>
                <Text style={styles.tripTitle}>{t('activeTrip')}</Text>
                <Badge style={styles.activeBadge}>{t('active')}</Badge>
              </View>

              <View style={styles.tripInfo}>
                <View style={styles.tripInfoItem}>
                  <Icon name="route" size={16} color={COLORS.textLight} />
                  <Text style={styles.tripInfoText}>
                    {currentTrip.routeName}
                  </Text>
                </View>
                <View style={styles.tripInfoItem}>
                  <Icon name="access-time" size={16} color={COLORS.textLight} />
                  <Text style={styles.tripInfoText}>
                    {currentTrip.type === 'morning_pickup' ? t('morningPickup') : t('afternoonDropoff')}
                  </Text>
                </View>
              </View>

              <Button
                mode="contained"
                onPress={() => navigation.navigate('Trip', { trip: currentTrip })}
                style={styles.viewTripButton}
              >
                {t('continueTrip')}
              </Button>
            </Card.Content>
          </Card>
        )}

        {/* Action Grid */}
        <View style={styles.actionGrid}>
          <TouchableOpacity
            style={styles.gridItem}
            onPress={handleViewAttendance}
          >
            <View style={[styles.gridIcon, { backgroundColor: COLORS.primary + '20' }]}>
              <Icon name="assignment-turned-in" size={30} color={COLORS.primary} />
            </View>
            <Text style={styles.gridLabel}>{t('attendance')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.gridItem}
            onPress={handleViewRoute}
          >
            <View style={[styles.gridIcon, { backgroundColor: COLORS.secondary + '20' }]}>
              <Icon name="map" size={30} color={COLORS.secondary} />
            </View>
            <Text style={styles.gridLabel}>{t('route')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.gridItem}
            onPress={handleEmergencyPress}
          >
            <View style={[styles.gridIcon, { backgroundColor: COLORS.error + '20' }]}>
              <Icon name="warning" size={30} color={COLORS.error} />
            </View>
            <Text style={styles.gridLabel}>{t('emergency')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.gridItem}
            onPress={() => navigation.navigate('DriverComments')}
          >
            <View style={[styles.gridIcon, { backgroundColor: COLORS.warning + '20' }]}>
              <Icon name="star" size={30} color={COLORS.warning} />
            </View>
            <Text style={styles.gridLabel}>{t('feedback')}</Text>
          </TouchableOpacity>
        </View>

        {/* Location Info */}
        {location && (
          <Card style={styles.locationCard}>
            <Card.Content>
              <Text style={styles.locationTitle}>{t('currentLocation')}</Text>
              <Text style={styles.locationSourceText}>
                {location.source === 'esp' ? 'Live source: ESP tracker' : 'Live source: Driver device'}
              </Text>

              <MapView
                style={styles.liveMap}
                initialRegion={{
                  latitude: location.lat,
                  longitude: location.lng,
                  latitudeDelta: 0.01,
                  longitudeDelta: 0.01
                }}
                region={{
                  latitude: location.lat,
                  longitude: location.lng,
                  latitudeDelta: 0.01,
                  longitudeDelta: 0.01
                }}
              >
                <Marker
                  coordinate={{ latitude: location.lat, longitude: location.lng }}
                  title={busInfo?.busNumber || 'Bus'}
                  description={location.source === 'esp' ? 'Location from ESP unit' : 'Location from driver app'}
                />
              </MapView>

              <View style={styles.locationRow}>
                <Icon name="speed" size={16} color={COLORS.primary} />
                <Text style={styles.locationText}>
                  {t('speed')}: {Math.round(location.speed)} km/h
                </Text>
              </View>
              <View style={styles.locationRow}>
                <Icon name="gps-fixed" size={16} color={COLORS.primary} />
                <Text style={styles.locationText}>
                  {t('accuracy')}: {location.accuracy === null ? '--' : `±${Math.round(location.accuracy)}m`}
                </Text>
              </View>
              <View style={styles.locationRow}>
                <Icon name="access-time" size={16} color={COLORS.primary} />
                <Text style={styles.locationText}>
                  {t('updated')}: {formatTime(location.timestamp)}
                </Text>
              </View>
            </Card.Content>
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: Platform.OS === 'android' ? 26 : 18,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  greeting: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.text
  },
  busInfo: {
    fontSize: 14,
    color: COLORS.textLight,
    marginTop: 4
  },
  headerIcons: {
    flexDirection: 'row'
  },
  iconButton: {
    marginLeft: 15
  },
  statusCard: {
    margin: 20,
    marginTop: 10,
    marginBottom: 10,
    borderRadius: 12,
    elevation: 2
  },
  statusCardContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  statusInfo: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  statusText: {
    marginLeft: 10
  },
  statusTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text
  },
  statusSubtitle: {
    fontSize: 12,
    color: COLORS.textLight
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 20,
    marginBottom: 20
  },
  statCard: {
    flex: 1,
    marginHorizontal: 5,
    borderRadius: 12,
    elevation: 2
  },
  statNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.text,
    marginTop: 10
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.textLight,
    marginTop: 5
  },
  actionsContainer: {
    flex: 1,
    paddingHorizontal: 20
  },
  activeTripCard: {
    marginBottom: 20,
    borderRadius: 12,
    elevation: 2,
    backgroundColor: COLORS.primary + '10'
  },
  tripHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10
  },
  tripTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text
  },
  activeBadge: {
    backgroundColor: COLORS.success
  },
  tripInfo: {
    marginBottom: 15
  },
  tripInfoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 5
  },
  tripInfoText: {
    marginLeft: 10,
    fontSize: 14,
    color: COLORS.text
  },
  viewTripButton: {
    backgroundColor: COLORS.primary
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 20
  },
  gridItem: {
    width: '48%',
    alignItems: 'center',
    marginBottom: 15
  },
  gridIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8
  },
  gridLabel: {
    fontSize: 14,
    color: COLORS.text,
    textAlign: 'center'
  },
  locationCard: {
    marginBottom: 20,
    borderRadius: 12,
    elevation: 2
  },
  locationTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 4
  },
  locationSourceText: {
    fontSize: 12,
    color: COLORS.textLight,
    marginBottom: 10
  },
  liveMap: {
    width: '100%',
    height: 190,
    borderRadius: 10,
    marginBottom: 10
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 5
  },
  locationText: {
    marginLeft: 10,
    fontSize: 14,
    color: COLORS.textLight
  }
});

export default DriverHomeScreen;