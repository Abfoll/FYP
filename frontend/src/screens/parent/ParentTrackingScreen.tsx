// mobile/src/screens/parent/ParentTrackingScreen.tsx
import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  Alert,
  ScrollView
} from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { useDispatch, useSelector } from 'react-redux';
import { MaterialIcons as Icon } from '@expo/vector-icons';
import { Card, Button, Avatar, Chip, ActivityIndicator } from 'react-native-paper';
import { COLORS } from '../../config';
import { RootState } from '../../store/store';
import { fetchMyChildren, selectChild } from '../../store/slices/parentSlice';
import { useSocket } from '../../hooks/useSocket';
import { formatTime, formatDistance } from '../../utils/helpers';
import { useTranslation } from '../../hooks/useTranslation';

const { width, height } = Dimensions.get('window');
const DEFAULT_AVATAR_URI = 'https://placehold.co/100x100/png';

const normalizeBusKey = (value: unknown): string | null => {
  if (value === null || value === undefined) {
    return null;
  }

  const normalized = String(value).trim().toLowerCase();
  return normalized || null;
};

const ParentTrackingScreen = ({ navigation, route }) => {
  const dispatch = useDispatch<any>();
  const { t } = useTranslation();
  const { selectedChild, children } = useSelector((state: RootState) => state.parent);
  const [trackingData, setTrackingData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [routeCoordinates, setRouteCoordinates] = useState([]);
  const [currentStop, setCurrentStop] = useState(null);
  const [nextStop, setNextStop] = useState(null);
  const mapRef = useRef(null);
  const { socket, emit, on, off } = useSocket();
  const liveBusLocation = trackingData?.busLocation || selectedChild?.busLocation || null;

  useEffect(() => {
    if (!selectedChild && children.length > 0) {
      dispatch(selectChild(children[0]));
      return;
    }

    if (!selectedChild && children.length === 0) {
      dispatch(fetchMyChildren());
      return;
    }

    fetchTrackingData();
    setupSocketListeners();

    return () => {
      cleanupSocketListeners();
    };
  }, [selectedChild, children.length]);

  useEffect(() => {
    if (!selectedChild?.busId && !selectedChild?.busNumber) {
      return;
    }

    const roomPayload = {
      busId: selectedChild?.busId,
      busNumber: selectedChild?.busNumber
    };

    emit('join-bus-room', roomPayload);

    return () => {
      emit('leave-bus-room', roomPayload);
    };
  }, [selectedChild?.busId, selectedChild?.busNumber]);

  const fetchTrackingData = async () => {
    try {
      // Fetch tracking data from API
      setLoading(false);
    } catch (error) {
      console.error('Error fetching tracking data:', error);
    }
  };

  const setupSocketListeners = () => {
    on('bus-location', handleBusLocationUpdate);
    on('eta-update', handleETAUpdate);
    on('stop-arrival', handleStopArrival);
    on('student-boarded', handleStudentBoarded);
  };

  const cleanupSocketListeners = () => {
    off('bus-location');
    off('eta-update');
    off('stop-arrival');
    off('student-boarded');
  };

  const handleBusLocationUpdate = (data) => {
    console.debug('[ParentTracking] bus-location', data);
    const latitude = data?.lat ?? data?.latitude;
    const longitude = data?.lng ?? data?.lon ?? data?.longitude;

    if (typeof latitude !== 'number' || typeof longitude !== 'number') {
      return;
    }

    setTrackingData(prev => ({
      ...prev,
      busNumber: data?.busNumber || prev?.busNumber,
      busId: data?.busId || prev?.busId,
      busLocation: {
        lat: latitude,
        lng: longitude,
        speed: data?.speed ?? prev?.busLocation?.speed
      },
      busTemperature: data?.temperature ?? data?.busTemperature ?? prev?.busTemperature
    }));

    const incomingBusKeys = [normalizeBusKey(data?.busId), normalizeBusKey(data?.busNumber)].filter(Boolean);
    const childBusKeys = [normalizeBusKey(selectedChild?.busId), normalizeBusKey(selectedChild?.busNumber)].filter(Boolean);

    if (selectedChild && incomingBusKeys.some((key) => childBusKeys.includes(key))) {
      dispatch(
        selectChild({
          ...selectedChild,
          busId: data?.busId || selectedChild.busId,
          busNumber: data?.busNumber || selectedChild.busNumber,
          busLocation: {
            lat: latitude,
            lng: longitude,
            speed: data?.speed ?? selectedChild.busLocation?.speed
          },
          busTemperature: data?.temperature ?? data?.busTemperature ?? selectedChild.busTemperature,
          eta: data?.eta ?? selectedChild.eta
        })
      );
    }

    // Update route polyline
    setRouteCoordinates(prev => [...prev, {
      latitude,
      longitude
    }]);

    // Center map on bus
    if (mapRef.current) {
      mapRef.current.animateToRegion({
        latitude,
        longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01
      }, 1000);
    }
  };

  const handleETAUpdate = (data) => {
    setTrackingData(prev => ({
      ...prev,
      eta: data.eta
    }));
  };

  const handleStopArrival = (data) => {
    setCurrentStop(data.stop);
    setNextStop(data.nextStop);
    
    // Show notification
    Alert.alert(
      t('busArriving'),
      t('busArrivingAtStop', { stop: data.stop.name }),
      [{ text: 'OK' }]
    );
  };

  const handleStudentBoarded = (data) => {
    if (data.studentId === selectedChild?.id) {
      Alert.alert(
        t('childBoarded'),
        t('childBoardedMessage', { name: selectedChild.fullName }),
        [{ text: 'OK' }]
      );
    }
  };

  const handleEmergencyPress = () => {
    Alert.alert(
      t('emergency'),
      t('emergencyConfirmation'),
      [
        { text: t('cancel'), style: 'cancel' },
        { 
          text: t('callEmergency'),
          style: 'destructive',
          onPress: () => {
            // Trigger emergency
            socket.emit('trigger-emergency', {
              tripId: trackingData?.tripId,
              type: 'parent_concern',
              description: t('parentEmergencyMessage')
            });
          }
        }
      ]
    );
  };

  const handleContactDriver = () => {
    Alert.alert(
      t('contactDriver'),
      t('callDriverQuestion'),
      [
        { text: t('cancel') },
        { text: t('call'), onPress: () => {
          // Implement call functionality
        }}
      ]
    );
  };

  const handleContactAdmin = () => {
    Alert.alert(
      t('contactAdmin'),
      t('messageAdminQuestion'),
      [
        { text: t('cancel') },
        { text: t('message'), onPress: () => {
          navigation.navigate('Request', { type: 'admin' });
        }}
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Map */}
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_GOOGLE}
        initialRegion={{
          latitude: liveBusLocation?.lat || selectedChild?.busLocation?.lat || 9.022736,
          longitude: liveBusLocation?.lng || selectedChild?.busLocation?.lng || 38.763611,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05
        }}
        showsUserLocation
        showsMyLocationButton
        showsTraffic
      >
        {/* Bus Marker */}
        {liveBusLocation && (
          <Marker
            coordinate={{
              latitude: liveBusLocation.lat,
              longitude: liveBusLocation.lng
            }}
            title={`Bus ${trackingData?.busNumber || selectedChild?.busNumber || 'Live Bus'}`}
          >
            <View style={styles.busMarker}>
              <Icon name="directions-bus" size={30} color={COLORS.white} />
            </View>
          </Marker>
        )}

        {/* Pickup Stop Marker */}
        {selectedChild?.pickupStop && (
          <Marker
            coordinate={{
              latitude: selectedChild.pickupStop.location.coordinates[1],
              longitude: selectedChild.pickupStop.location.coordinates[0]
            }}
            title={selectedChild.pickupStop.name}
            pinColor={COLORS.secondary}
          />
        )}

        {/* Dropoff Stop Marker */}
        {selectedChild?.dropoffStop && (
          <Marker
            coordinate={{
              latitude: selectedChild.dropoffStop.location.coordinates[1],
              longitude: selectedChild.dropoffStop.location.coordinates[0]
            }}
            title={selectedChild.dropoffStop.name}
            pinColor={COLORS.success}
          />
        )}

        {/* Route Polyline */}
        {routeCoordinates.length > 0 && (
          <Polyline
            coordinates={routeCoordinates}
            strokeColor={COLORS.primary}
            strokeWidth={4}
            lineDashPattern={[1]}
          />
        )}

        {/* Current Stop Marker */}
        {currentStop && (
          <Marker
            coordinate={{
              latitude: currentStop.location.coordinates[1],
              longitude: currentStop.location.coordinates[0]
            }}
            title={currentStop.name}
          >
            <View style={styles.currentStopMarker}>
              <Icon name="flag" size={20} color={COLORS.white} />
            </View>
          </Marker>
        )}
      </MapView>

      {/* Tracking Info Card */}
      <Card style={styles.infoCard}>
        <Card.Content>
          {/* Child Info */}
          <View style={styles.childInfoContainer}>
            <Avatar.Image
              size={50}
              source={{ uri: selectedChild?.photo || DEFAULT_AVATAR_URI }}
            />
            <View style={styles.childInfo}>
              <Text style={styles.childName}>{selectedChild?.fullName}</Text>
              <Text style={styles.childClass}>
                {selectedChild?.grade} - {selectedChild?.class}
              </Text>
            </View>
            <Chip
              icon="check-circle"
              mode="outlined"
              selectedColor={COLORS.success}
              style={styles.statusChip}
            >
              {selectedChild?.status === 'on_bus' ? t('onBus') : t('atSchool')}
            </Chip>
          </View>

          {/* Bus Info */}
          <View style={styles.busInfo}>
            <View style={styles.busInfoItem}>
              <Icon name="directions-bus" size={20} color={COLORS.primary} />
              <Text style={styles.busInfoText}>
                {trackingData?.busNumber || selectedChild?.busNumber}
              </Text>
            </View>
            <View style={styles.busInfoItem}>
              <Icon name="speed" size={20} color={COLORS.primary} />
              <Text style={styles.busInfoText}>
                {trackingData?.busLocation?.speed || selectedChild?.busLocation?.speed || 0} km/h
              </Text>
            </View>
            <View style={styles.busInfoItem}>
              <Icon name="thermostat" size={20} color={COLORS.primary} />
              <Text style={styles.busInfoText}>
                {trackingData?.busTemperature || selectedChild?.busTemperature || 25}°C
              </Text>
            </View>
            <View style={styles.busInfoItem}>
              <Icon name="access-time" size={20} color={COLORS.primary} />
              <Text style={styles.busInfoText}>
                {trackingData?.eta || selectedChild?.eta} min
              </Text>
            </View>
          </View>

          {/* Next Stop */}
          {nextStop && (
            <View style={styles.nextStopContainer}>
              <Text style={styles.nextStopLabel}>{t('nextStop')}:</Text>
              <Text style={styles.nextStopName}>{nextStop.name}</Text>
              <Text style={styles.nextStopTime}>
                {t('estimatedArrival')}: {formatTime(nextStop.estimatedTime)}
              </Text>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.actionButtons}>
            <Button
              mode="contained"
              onPress={handleEmergencyPress}
              style={[styles.actionButton, styles.emergencyButton]}
              icon="alert"
              labelStyle={styles.emergencyButtonText}
            >
              {t('emergency')}
            </Button>
            <Button
              mode="outlined"
              onPress={handleContactDriver}
              style={styles.actionButton}
              icon="phone"
            >
              {t('driver')}
            </Button>
            <Button
              mode="outlined"
              onPress={handleContactAdmin}
              style={styles.actionButton}
              icon="email"
            >
              {t('admin')}
            </Button>
          </View>
        </Card.Content>
      </Card>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  map: {
    width,
    height: height * 0.6
  },
  busMarker: {
    backgroundColor: COLORS.primary,
    padding: 8,
    borderRadius: 25,
    borderWidth: 2,
    borderColor: COLORS.white
  },
  currentStopMarker: {
    backgroundColor: COLORS.warning,
    padding: 8,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: COLORS.white
  },
  infoCard: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    elevation: 10
  },
  childInfoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15
  },
  childInfo: {
    flex: 1,
    marginLeft: 10
  },
  childName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text
  },
  childClass: {
    fontSize: 14,
    color: COLORS.textLight,
    marginTop: 2
  },
  statusChip: {
    backgroundColor: COLORS.surface
  },
  busInfo: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    flexWrap: 'wrap',
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    padding: 15,
    marginBottom: 15
  },
  busInfoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 4,
    minWidth: '45%'
  },
  busInfoText: {
    marginLeft: 5,
    fontSize: 14,
    color: COLORS.text
  },
  nextStopContainer: {
    backgroundColor: COLORS.primary + '10',
    borderRadius: 10,
    padding: 15,
    marginBottom: 15
  },
  nextStopLabel: {
    fontSize: 12,
    color: COLORS.textLight,
    marginBottom: 5
  },
  nextStopName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.primary
  },
  nextStopTime: {
    fontSize: 12,
    color: COLORS.textLight,
    marginTop: 5
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between'
  },
  actionButton: {
    flex: 1,
    marginHorizontal: 5
  },
  emergencyButton: {
    backgroundColor: COLORS.error
  },
  emergencyButtonText: {
    color: COLORS.white
  }
});

export default ParentTrackingScreen;