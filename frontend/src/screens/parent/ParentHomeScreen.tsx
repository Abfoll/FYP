import React, { useEffect, useState } from 'react';
import {
  Alert,
  Animated,
  Easing,
  ImageBackground,
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSelector, useDispatch } from 'react-redux';
import { MaterialIcons as Icon } from '@expo/vector-icons';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { Avatar, Badge, Button, Card, ActivityIndicator } from 'react-native-paper';
import { COLORS } from '../../config';
import { RootState } from '../../store/store';
import { fetchMyChildren, ParentChild, selectChild } from '../../store/slices/parentSlice';
import { useSocket } from '../../hooks/useSocket';
import { useTranslation } from '../../hooks/useTranslation';

const DEFAULT_AVATAR_URI = 'https://placehold.co/100x100/png';
const SCHOOL_BG_URI = 'https://images.unsplash.com/photo-1570129477492-45c003edd2be?auto=format&fit=crop&w=1800&q=80';
type MaterialIconName = keyof typeof Icon.glyphMap;

type ShortcutItem = {
  key: string;
  label: string;
  subtitle: string;
  icon: MaterialIconName;
  color: string;
  route?: string;
  phone?: string;
};

const normalizeBusKey = (value: unknown): string | null => {
  if (value === null || value === undefined) {
    return null;
  }

  const normalized = String(value).trim().toLowerCase();
  return normalized || null;
};

const SHORTCUTS: ShortcutItem[] = [
  {
    key: 'contact-school',
    label: 'Contact School',
    subtitle: '+251 11 234 5678',
    icon: 'call',
    color: '#0F4C81',
    phone: '+251112345678'
  },
  {
    key: 'request',
    label: 'Request Update',
    subtitle: 'Route, pickup, or timing request',
    icon: 'campaign',
    color: '#D97706',
    route: 'Setting'
  },
  {
    key: 'rate-driver',
    label: 'Rate Driver',
    subtitle: 'Share parent feedback',
    icon: 'star-rate',
    color: '#16A34A',
    route: 'Setting'
  },
  {
    key: 'language',
    label: 'Language',
    subtitle: 'Switch local language',
    icon: 'translate',
    color: '#7C3AED',
    route: 'Setting'
  },
  {
    key: 'safety',
    label: 'Safety Center',
    subtitle: 'Emergency + alert preferences',
    icon: 'verified-user',
    color: '#DC2626',
    route: 'Setting'
  },
  {
    key: 'support',
    label: 'Parent Support',
    subtitle: 'Help and issue reporting',
    icon: 'support-agent',
    color: '#0891B2',
    route: 'Setting'
  }
];

const ParentHomeScreen = () => {
  const navigation = useNavigation<any>();
  const dispatch = useDispatch<any>();
  const { t } = useTranslation();
  const { user } = useSelector((state: RootState) => state.auth);
  const { children, selectedChild, loading } = useSelector((state: RootState) => state.parent);
  const { unreadCount } = useSelector((state: RootState) => state.notification);
  const [refreshing, setRefreshing] = useState(false);
  const [mapRegion, setMapRegion] = useState<any>(null);
  const [latestBusLocation, setLatestBusLocation] = useState<any>(null);
  const [now, setNow] = useState(new Date());

  const pulseAnim = React.useRef(new Animated.Value(1)).current;
  const heroShiftAnim = React.useRef(new Animated.Value(12)).current;
  const heroFadeAnim = React.useRef(new Animated.Value(0)).current;
  const rightRevealAnim = React.useRef(new Animated.Value(42)).current;
  const leftRevealAnim = React.useRef(new Animated.Value(-42)).current;
  const sectionFadeAnim = React.useRef(new Animated.Value(0)).current;
  const clockRingSpinAnim = React.useRef(new Animated.Value(0)).current;

  const { emit, on, off } = useSocket();

  useEffect(() => {
    updateMapRegion();
  }, [selectedChild, latestBusLocation]);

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

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.05, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true })
      ])
    );

    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(heroShiftAnim, {
        toValue: 0,
        duration: 700,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      }),
      Animated.timing(heroFadeAnim, {
        toValue: 1,
        duration: 700,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      }),
      Animated.timing(rightRevealAnim, {
        toValue: 0,
        duration: 850,
        easing: Easing.out(Easing.exp),
        useNativeDriver: true
      }),
      Animated.timing(leftRevealAnim, {
        toValue: 0,
        duration: 850,
        easing: Easing.out(Easing.exp),
        useNativeDriver: true
      }),
      Animated.timing(sectionFadeAnim, {
        toValue: 1,
        duration: 900,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      })
    ]).start();
  }, [heroFadeAnim, heroShiftAnim, leftRevealAnim, rightRevealAnim, sectionFadeAnim]);

  useEffect(() => {
    const spinLoop = Animated.loop(
      Animated.timing(clockRingSpinAnim, {
        toValue: 1,
        duration: 7000,
        easing: Easing.linear,
        useNativeDriver: true
      })
    );

    spinLoop.start();
    return () => {
      spinLoop.stop();
      clockRingSpinAnim.setValue(0);
    };
  }, [clockRingSpinAnim]);

  const loadChildren = async () => {
    await dispatch(fetchMyChildren());
  };

  useEffect(() => {
    loadChildren();
  }, []);

  useEffect(() => {
    setupSocketListeners();

    return () => {
      cleanupSocketListeners();
    };
  }, [selectedChild?.id, selectedChild?.busId, selectedChild?.busNumber]);

  const setupSocketListeners = () => {
    on('bus-location', handleBusLocationUpdate);
    on('student-boarded', handleStudentBoarded);
    on('eta-update', handleETAUpdate);
    on('emergency-alert', handleEmergencyAlert);
  };

  const cleanupSocketListeners = () => {
    off('bus-location');
    off('student-boarded');
    off('eta-update');
    off('emergency-alert');
  };

  const handleBusLocationUpdate = (data: any) => {
    console.debug('[ParentHome] bus-location', data);
    const latitude = data?.lat ?? data?.latitude;
    const longitude = data?.lng ?? data?.lon ?? data?.longitude;

    if (typeof latitude !== 'number' || typeof longitude !== 'number') {
      return;
    }

    const nextBusLocation = {
      lat: latitude,
      lng: longitude,
      speed: data?.speed,
      temperature: data?.temperature ?? data?.busTemperature ?? null
    };

    setLatestBusLocation(nextBusLocation);

    const incomingBusKeys = [normalizeBusKey(data?.busId), normalizeBusKey(data?.busNumber)].filter(Boolean);
    const childBusKeys = [normalizeBusKey(selectedChild?.busId), normalizeBusKey(selectedChild?.busNumber)].filter(Boolean);

    const matchesSelectedChild =
      !!selectedChild &&
      incomingBusKeys.some((key) => childBusKeys.includes(key));

    if (!matchesSelectedChild) {
      return;
    }

    const nextChild = {
      ...selectedChild,
      busId: data?.busId || selectedChild.busId,
      busNumber: data?.busNumber || selectedChild.busNumber,
      busLocation: {
        ...nextBusLocation,
        speed: data?.speed ?? selectedChild.busLocation?.speed
      },
      busTemperature: data?.temperature ?? data?.busTemperature ?? selectedChild.busTemperature,
      eta: data?.eta ?? selectedChild.eta
    };

    dispatch(selectChild(nextChild));
    setMapRegion({
      latitude,
      longitude,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01
    });
  };

  const handleStudentBoarded = (data: any) => {
    if (data.studentId === selectedChild?.id) {
      Alert.alert(t('childBoarded'), t('childBoardedMessage', { name: selectedChild.fullName }), [{ text: 'OK' }]);
    }
  };

  const handleETAUpdate = (_data: any) => {};

  const handleEmergencyAlert = (data: any) => {
    if (data.tripId === selectedChild?.activeTrip) {
      Alert.alert('Emergency', 'There is an emergency on your child\'s bus.', [
        { text: 'View', onPress: () => navigation.navigate('LiveTrack') },
        { text: 'Dismiss' }
      ]);
    }
  };

  const updateMapRegion = () => {
    if (latestBusLocation) {
      setMapRegion({
        latitude: latestBusLocation.lat,
        longitude: latestBusLocation.lng,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01
      });
      return;
    }

    if (selectedChild?.busLocation) {
      setMapRegion({
        latitude: selectedChild.busLocation.lat,
        longitude: selectedChild.busLocation.lng,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01
      });
      return;
    }

    if (selectedChild?.pickupStop) {
      setMapRegion({
        latitude: selectedChild.pickupStop.location.coordinates[1],
        longitude: selectedChild.pickupStop.location.coordinates[0],
        latitudeDelta: 0.02,
        longitudeDelta: 0.02
      });
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadChildren();
    setRefreshing(false);
  };

  const handleChildSelect = (child: ParentChild) => {
    dispatch(selectChild(child));
  };

  const handleTrackPress = (child: ParentChild) => {
    handleChildSelect(child);
    navigation.navigate('LiveTrack');
  };

  const handleViewAllChildren = () => {
    navigation.navigate('MyChildren');
  };

  const handleShortcutPress = async (item: ShortcutItem) => {
    if (item.phone) {
      await Linking.openURL(`tel:${item.phone}`);
      return;
    }

    if (item.route) {
      navigation.navigate(item.route);
    }
  };

  const busSpeed = Math.round(latestBusLocation?.speed ?? selectedChild?.busLocation?.speed ?? 0);
  const busTemperature = latestBusLocation?.temperature ?? selectedChild?.busTemperature ?? 25;
  const eta = selectedChild?.eta ?? 0;
  const firstName = user?.fullName?.split(' ')[0] ?? 'Parent';
  const dateText = now.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });
  const timeText = now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const meridiemText = now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: true }).split(' ').pop() ?? '';
  const zoneText = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const clockRotate = clockRingSpinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg']
  });

  const renderBusMetric = (icon: MaterialIconName, label: string, value: string, accentColor: string) => (
    <View style={styles.metricCard}>
      <View style={[styles.metricIconWrap, { backgroundColor: accentColor + '18' }]}>
        <Icon name={icon} size={20} color={accentColor} />
      </View>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );

  const renderShortcut = (item: ShortcutItem) => (
    <TouchableOpacity key={item.key} style={styles.actionCard} onPress={() => handleShortcutPress(item)}>
      <View style={[styles.actionIconWrap, { backgroundColor: item.color + '18' }]}>
        <Icon name={item.icon} size={24} color={item.color} />
      </View>
      <Text style={styles.actionTitle}>{item.label}</Text>
      <Text style={styles.actionCaption}>{item.subtitle}</Text>
    </TouchableOpacity>
  );

  const renderChildCard = (child: ParentChild) => (
    <TouchableOpacity
      key={child.id}
      onPress={() => handleChildSelect(child)}
      style={[styles.childCard, selectedChild?.id === child.id && styles.selectedCard]}
    >
      <View style={styles.childCardHeader}>
        <Avatar.Image size={50} source={{ uri: child.photo || DEFAULT_AVATAR_URI }} />
        <View style={styles.childInfo}>
          <Text style={styles.childName}>{child.fullName}</Text>
          <Text style={styles.childClass}>{child.grade} - {child.class}</Text>
        </View>
        <Badge visible={child.status === 'on_bus'} style={styles.onBusBadge}>On Bus</Badge>
      </View>

      <View style={styles.childStatus}>
        <Icon name="directions-bus" size={16} color={COLORS.primary} />
        <Text style={styles.statusText}>{t('busETA')}: {child.eta ?? 0} min</Text>
      </View>

      <View style={styles.childMetricRow}>
        <View style={styles.childMetricChip}>
          <Icon name="speed" size={14} color="#B45309" />
          <Text style={styles.childMetricText}>{Math.round(child.busLocation?.speed ?? 0)} km/h</Text>
        </View>
        <View style={styles.childMetricChip}>
          <Icon name="thermostat" size={14} color="#DC2626" />
          <Text style={styles.childMetricText}>{child.busTemperature ?? 25}°C</Text>
        </View>
      </View>

      <Button mode="contained" onPress={() => handleTrackPress(child)} style={styles.trackButton} icon="map-marker-path">
        {t('liveTrack')}
      </Button>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <ImageBackground source={{ uri: SCHOOL_BG_URI }} style={styles.backgroundImage} blurRadius={7}>
        <View style={styles.backgroundOverlay} />
      </ImageBackground>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
      >
        <Animated.View style={[styles.heroCard, { opacity: heroFadeAnim, transform: [{ translateY: heroShiftAnim }] }]}>
          <View style={styles.heroGlowOne} />
          <View style={styles.heroGlowTwo} />
          <View style={styles.heroHeaderRow}>
            <View style={styles.heroTextWrap}>
              <Text style={styles.eyebrow}>School Bus Live</Text>
              <Text style={styles.greeting}>{t('welcome')}, {firstName}!</Text>
              <Text style={styles.subGreeting}>Monitor safety, comfort, and arrival in one modern dashboard.</Text>
            </View>
            <TouchableOpacity style={styles.profileButton} onPress={() => navigation.navigate('Setting')}>
              <Icon name="account-circle" size={22} color="#0C4A6E" />
              <Text style={styles.profileButtonText}>Profile</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.heroFooterRow}>
            <View style={styles.busBadgeCard}>
              <Icon name="directions-bus" size={20} color="#F59E0B" />
              <Text style={styles.busBadgeText}>{selectedChild?.busNumber ?? 'No bus assigned'}</Text>
            </View>
            <TouchableOpacity onPress={() => navigation.navigate('Notification')} style={styles.notificationButton}>
              <Icon name="notifications-active" size={18} color="#FFFFFF" />
              <Text style={styles.notificationText}>Alerts</Text>
              {unreadCount > 0 && <Badge style={styles.badge}>{unreadCount}</Badge>}
            </TouchableOpacity>
          </View>
        </Animated.View>

        <Animated.View style={[styles.metricsRow, { opacity: sectionFadeAnim, transform: [{ translateX: rightRevealAnim }] }]}>
          {renderBusMetric('access-time', 'ETA', `${eta} min`, '#0F766E')}
          {renderBusMetric('speed', 'Speed', `${busSpeed} km/h`, '#D97706')}
          {renderBusMetric('thermostat', 'Bus Temp', `${busTemperature}°C`, '#DC2626')}
        </Animated.View>

        <Animated.View style={{ opacity: sectionFadeAnim, transform: [{ translateX: leftRevealAnim }] }}>
          <Card style={styles.clockCard}>
            <Card.Content style={styles.clockRow}>
              <Animated.View style={[styles.clockOrbit, { transform: [{ rotate: clockRotate }] }]}>
                <View style={styles.clockOrbitDot} />
              </Animated.View>
              <Animated.View style={[styles.clockIconWrap, { transform: [{ scale: pulseAnim }] }]}> 
                <Icon name="access-time-filled" size={24} color="#0F4C81" />
              </Animated.View>
              <View style={styles.clockTextWrap}>
                <Text style={styles.clockDate}>{dateText}</Text>
                <View style={styles.clockMainRow}>
                  <Text style={styles.clockTime}>{timeText}</Text>
                  <View style={styles.meridiemPill}>
                    <Text style={styles.meridiemText}>{meridiemText}</Text>
                  </View>
                </View>
                <Text style={styles.clockZone}>{zoneText}</Text>
              </View>
            </Card.Content>
          </Card>
        </Animated.View>

        <Animated.View style={{ opacity: sectionFadeAnim, transform: [{ translateX: rightRevealAnim }] }}>
          <Card style={styles.mapCard}>
          <Card.Content>
            <View style={styles.mapHeader}>
              <View>
                <Text style={styles.mapTitle}>{selectedChild ? selectedChild.fullName : t('selectChild')}</Text>
                <Text style={styles.mapSubtitle}>{selectedChild?.pickupStop?.name ?? 'Live stop unavailable'}</Text>
              </View>
              <View style={styles.statusPill}>
                <Icon name="verified-user" size={16} color="#0F766E" />
                <Text style={styles.statusPillText}>{selectedChild?.status === 'on_bus' ? 'On route' : 'Waiting'}</Text>
              </View>
            </View>

            <View style={styles.routeRibbon}>
              <View style={styles.routeRibbonItem}>
                <Icon name="trip-origin" size={15} color="#0F4C81" />
                <Text style={styles.routeRibbonText}>{selectedChild?.pickupStop?.name ?? 'Live stop unavailable'}</Text>
              </View>
              <View style={styles.routeDivider} />
              <View style={styles.routeRibbonItem}>
                <Icon name="school" size={15} color="#16A34A" />
                <Text style={styles.routeRibbonText}>{selectedChild?.dropoffStop?.name ?? 'Live destination unavailable'}</Text>
              </View>
            </View>

            <View style={styles.mapContainer}>
              {mapRegion ? (
                <MapView style={styles.map} region={mapRegion} showsUserLocation showsMyLocationButton>
                  {(selectedChild?.busLocation || latestBusLocation) && (
                    <Marker
                      coordinate={{
                        latitude: latestBusLocation?.lat ?? selectedChild?.busLocation?.lat,
                        longitude: latestBusLocation?.lng ?? selectedChild?.busLocation?.lng
                      }}
                      title={`Bus ${selectedChild?.busNumber ?? 'Live Bus'}`}
                    >
                      <View style={styles.busMarkerWrap}>
                        <Icon name="directions-bus" size={26} color="#0C4A6E" />
                      </View>
                    </Marker>
                  )}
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
                  {(selectedChild?.busLocation || latestBusLocation) && selectedChild?.pickupStop && (
                    <Polyline
                      coordinates={[
                        {
                          latitude: latestBusLocation?.lat ?? selectedChild?.busLocation?.lat,
                          longitude: latestBusLocation?.lng ?? selectedChild?.busLocation?.lng
                        },
                        {
                          latitude: selectedChild.pickupStop.location.coordinates[1],
                          longitude: selectedChild.pickupStop.location.coordinates[0]
                        }
                      ]}
                      strokeColor="#F59E0B"
                      strokeWidth={4}
                      lineDashPattern={[1]}
                    />
                  )}
                </MapView>
              ) : (
                <View style={styles.noLocation}>
                  <Icon name="map" size={50} color={COLORS.border} />
                  <Text style={styles.noLocationText}>{t('noLocationAvailable')}</Text>
                </View>
              )}
            </View>
          </Card.Content>
          </Card>
        </Animated.View>

        <Animated.View style={[styles.childrenSection, { opacity: sectionFadeAnim, transform: [{ translateX: leftRevealAnim }] }]}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t('myChildren')} ({children.length})</Text>
            <TouchableOpacity onPress={handleViewAllChildren}>
              <Text style={styles.seeAll}>{t('seeAll')}</Text>
            </TouchableOpacity>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.childrenScroll}>
            {loading ? <ActivityIndicator style={styles.loader} /> : children.slice(0, 5).map(renderChildCard)}
          </ScrollView>
        </Animated.View>

        <Animated.View style={[styles.actionsSection, { opacity: sectionFadeAnim, transform: [{ translateX: rightRevealAnim }] }]}>
          <Text style={styles.sectionTitle}>Family shortcuts</Text>
          <Text style={styles.shortcutSubtitle}>Swipe left-right for quick tools. Bottom tab items are not repeated.</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.shortcutScroll}>
            <View style={styles.actionsGrid}>{SHORTCUTS.map(renderShortcut)}</View>
          </ScrollView>
        </Animated.View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F7FB' },
  backgroundImage: {
    ...StyleSheet.absoluteFillObject
  },
  backgroundOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(243, 247, 251, 0.83)'
  },
  content: { padding: 20, paddingBottom: 32 },
  heroCard: { backgroundColor: '#0B3C5D', borderRadius: 28, padding: 22, overflow: 'hidden', marginBottom: 18 },
  heroGlowOne: { position: 'absolute', width: 180, height: 180, borderRadius: 90, backgroundColor: '#FBBF24', opacity: 0.18, top: -60, right: -20 },
  heroGlowTwo: { position: 'absolute', width: 120, height: 120, borderRadius: 60, backgroundColor: '#38BDF8', opacity: 0.14, bottom: -30, left: -20 },
  heroHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  heroTextWrap: { flex: 1, paddingRight: 12 },
  eyebrow: { fontSize: 12, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase', color: '#BAE6FD', marginBottom: 10 },
  greeting: { fontSize: 28, fontWeight: '800', color: '#FFFFFF' },
  subGreeting: { fontSize: 15, lineHeight: 22, color: '#D9F2FF', marginTop: 10 },
  profileButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 18, paddingHorizontal: 12, paddingVertical: 10 },
  profileButtonText: { marginLeft: 6, fontSize: 13, fontWeight: '700', color: '#0C4A6E' },
  heroFooterRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20 },
  busBadgeCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  busBadgeText: { marginLeft: 8, color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  notificationButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F97316', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, position: 'relative' },
  notificationText: { marginLeft: 6, color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  badge: { position: 'absolute', top: -6, right: -6, backgroundColor: COLORS.error },
  metricsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 18 },
  metricCard: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 22, paddingVertical: 16, paddingHorizontal: 14, marginHorizontal: 4, shadowColor: '#0F172A', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.06, shadowRadius: 16, elevation: 3 },
  metricIconWrap: { width: 38, height: 38, borderRadius: 19, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  metricLabel: { fontSize: 12, color: '#64748B', marginBottom: 6 },
  metricValue: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  clockCard: { borderRadius: 22, marginBottom: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', overflow: 'hidden' },
  clockRow: { flexDirection: 'row', alignItems: 'center', position: 'relative' },
  clockOrbit: {
    position: 'absolute',
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    left: -5,
    alignItems: 'center'
  },
  clockOrbitDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: -4,
    backgroundColor: '#0EA5E9'
  },
  clockIconWrap: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#DBEAFE', marginRight: 12, marginLeft: 3 },
  clockTextWrap: { flex: 1 },
  clockMainRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  clockDate: { fontSize: 13, color: '#64748B', fontWeight: '600' },
  clockTime: { fontSize: 30, color: '#0F172A', fontWeight: '800' },
  meridiemPill: { marginLeft: 8, backgroundColor: '#E0F2FE', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 },
  meridiemText: { fontSize: 11, color: '#0C4A6E', fontWeight: '700' },
  clockZone: { marginTop: 4, fontSize: 12, color: '#64748B', fontWeight: '600' },
  mapCard: { elevation: 4, borderRadius: 24, marginBottom: 20, backgroundColor: '#FFFFFF' },
  mapHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  mapTitle: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
  mapSubtitle: { fontSize: 13, color: '#475569', marginTop: 4 },
  statusPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#ECFDF5', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16 },
  statusPillText: { marginLeft: 6, fontSize: 12, fontWeight: '700', color: '#0F766E' },
  routeRibbon: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF7E8', borderRadius: 18, padding: 12, marginBottom: 14 },
  routeRibbonItem: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  routeDivider: { width: 1, height: 20, backgroundColor: '#F5D08A', marginHorizontal: 10 },
  routeRibbonText: { marginLeft: 6, fontSize: 12, color: '#7C5A10', fontWeight: '600' },
  mapContainer: { height: 220, borderRadius: 20, overflow: 'hidden', backgroundColor: '#E8EEF5' },
  map: { flex: 1 },
  busMarkerWrap: { backgroundColor: '#FDE68A', padding: 8, borderRadius: 18, borderWidth: 2, borderColor: '#FFFFFF' },
  noLocation: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.surface },
  noLocationText: { marginTop: 10, color: COLORS.textLight },
  childrenSection: { marginBottom: 20 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  seeAll: { color: '#0F4C81', fontSize: 14, fontWeight: '700' },
  childrenScroll: { maxHeight: 240 },
  childCard: { width: 280, backgroundColor: '#FFFFFF', borderRadius: 22, padding: 18, marginRight: 15, elevation: 2, shadowColor: '#0F172A', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.07, shadowRadius: 18 },
  selectedCard: { borderWidth: 2, borderColor: '#F59E0B' },
  childCardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  childInfo: { flex: 1, marginLeft: 10 },
  childName: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  childClass: { fontSize: 12, color: '#64748B', marginTop: 2 },
  onBusBadge: { backgroundColor: '#0F4C81', color: COLORS.white },
  childStatus: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, paddingVertical: 5 },
  statusText: { marginLeft: 5, fontSize: 12, color: '#64748B' },
  childMetricRow: { flexDirection: 'row', marginBottom: 12 },
  childMetricChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8FAFC', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 8, marginRight: 8 },
  childMetricText: { marginLeft: 5, fontSize: 12, fontWeight: '600', color: '#334155' },
  trackButton: { marginTop: 5, backgroundColor: '#F59E0B' },
  loader: { marginTop: 20 },
  actionsSection: { marginTop: 6 },
  shortcutSubtitle: { marginTop: 2, marginBottom: 10, color: '#64748B', fontSize: 12 },
  shortcutScroll: { marginTop: 6 },
  actionsGrid: { flexDirection: 'row', gap: 10, paddingBottom: 4 },
  actionCard: { width: 180, backgroundColor: '#FFFFFF', borderRadius: 22, padding: 16, shadowColor: '#0F172A', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.06, shadowRadius: 16, elevation: 3 },
  actionIconWrap: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  actionTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A', marginBottom: 4 },
  actionCaption: { fontSize: 12, color: '#64748B', lineHeight: 17 }
});

export default ParentHomeScreen;
