// mobile/src/screens/driver/DriverTripScreen.tsx
import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  FlatList
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import { MaterialIcons as Icon } from '@expo/vector-icons';
import { Card, Button, Avatar, Badge, ActivityIndicator, FAB } from 'react-native-paper';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { COLORS } from '../../config';
import { RootState } from '../../store/store';
import { useSocket } from '../../hooks/useSocket';
import { useTranslation } from '../../hooks/useTranslation';
import api from '../../services/api';
import { formatTime } from '../../utils/helpers';
import { completeDriverTrip, recordAttendance, setCurrentTrip } from '../../store/slices/driverSlice';

const DEFAULT_AVATAR_URI = 'https://placehold.co/100x100/png';

const DriverTripScreen = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const { user } = useSelector((state: RootState) => state.auth);
  const { busInfo } = useSelector((state: RootState) => state.driver);
  const [trip, setTrip] = useState(route.params?.trip || null);
  const [currentStopIndex, setCurrentStopIndex] = useState(0);
  const [studentsAtStop, setStudentsAtStop] = useState([]);
  const [attendanceTaken, setAttendanceTaken] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showStudentList, setShowStudentList] = useState(false);
  const mapRef = useRef(null);
  const { socket, emit, on, off } = useSocket();

  useEffect(() => {
    if (!trip) {
      navigation.goBack();
      return;
    }

    setupSocketListeners();
    loadStopStudents();

    return () => {
      cleanupSocketListeners();
    };
  }, [trip, currentStopIndex]);

  const setupSocketListeners = () => {
    on('student-boarded', handleStudentBoarded);
    on('emergency-alert', handleEmergencyAlert);
    on('parent-message', handleParentMessage);
  };

  const cleanupSocketListeners = () => {
    off('student-boarded');
    off('emergency-alert');
    off('parent-message');
  };

  const loadStopStudents = async () => {
    if (trip.checkpoints && trip.checkpoints[currentStopIndex]) {
      const currentStop = trip.checkpoints[currentStopIndex];
      try {
        const response = await api.get<any[]>(`/stops/${currentStop.stopId}/students`);
        setStudentsAtStop(response.data);
      } catch (error) {
        console.error('Error loading stop students:', error);
      }
    }
  };

  const handleStudentBoarded = (data) => {
    if (data.tripId === trip.id) {
      setAttendanceTaken(prev => [...prev, data.studentId]);
    }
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

  const handleParentMessage = (data) => {
    Alert.alert(
      t('messageFromParent'),
      data.message,
      [
        { text: t('reply'), onPress: () => handleReplyToParent(data.parentId) },
        { text: t('dismiss') }
      ]
    );
  };

  const handleReplyToParent = (parentId) => {
    // Implement reply functionality
  };

  const handleArriveAtStop = async () => {
    try {
      setLoading(true);
      await api.post(`/trips/${trip.id}/arrive-stop`, {
        stopIndex: currentStopIndex
      });

      emit('stop-arrival', {
        busId: busInfo?.id,
        busNumber: busInfo?.busNumber,
        tripId: trip.id,
        stop: trip.checkpoints[currentStopIndex],
        nextStop: trip.checkpoints[currentStopIndex + 1]
      });

      setShowStudentList(true);
    } catch (error) {
      Alert.alert(t('error'), t('arrivalError'));
    } finally {
      setLoading(false);
    }
  };

  const handleDepartFromStop = async () => {
    try {
      setLoading(true);
      await api.post(`/trips/${trip.id}/depart-stop`, {
        stopIndex: currentStopIndex
      });

      if (currentStopIndex < trip.checkpoints.length - 1) {
        setCurrentStopIndex(prev => prev + 1);
        setShowStudentList(false);
        setAttendanceTaken([]);
        loadStopStudents();
      } else {
        // Trip completed
        handleCompleteTrip();
      }
    } catch (error) {
      Alert.alert(t('error'), t('departureError'));
    } finally {
      setLoading(false);
    }
  };

  const handleTakeAttendance = async (student) => {
    Alert.alert(
      t('takeAttendance'),
      t('confirmBoarding', { name: student.fullName }),
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('present'),
          onPress: () => markAttendance(student, 'present')
        },
        {
          text: t('absent'),
          onPress: () => markAttendance(student, 'absent')
        }
      ]
    );
  };

  const markAttendance = async (student, status) => {
    try {
      let photo = null;

      if (status === 'present') {
        photo = null;
      }

      await api.post(`/trips/${trip.id}/record-boarding`, {
        busId: busInfo?.id || 'bus-1',
        studentId: student.id,
        stopIndex: currentStopIndex,
        status,
        photo
      });

      if (status === 'present') {
        emit('student-boarded', {
          busId: busInfo?.id,
          busNumber: busInfo?.busNumber,
          tripId: trip.id,
          studentId: student.id,
          studentName: student.fullName,
          timestamp: new Date()
        });
      }

      dispatch(
        recordAttendance({
          studentId: student.id,
          studentName: student.fullName,
          stopName: currentStop?.stopName ?? 'Current Stop',
          status,
          tripId: trip.id
        })
      );

      setAttendanceTaken(prev => [...prev, student.id]);
    } catch (error) {
      dispatch(
        recordAttendance({
          studentId: student.id,
          studentName: student.fullName,
          stopName: currentStop?.stopName ?? 'Current Stop',
          status,
          tripId: trip.id
        })
      );
      setAttendanceTaken(prev => [...prev, student.id]);
    }
  };

  const handleCompleteTrip = async () => {
    Alert.alert(
      t('completeTrip'),
      t('confirmCompleteTrip'),
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('complete'),
          onPress: async () => {
            try {
                      await api.post(`/trips/${trip.id}/complete`, {
                        busId: busInfo?.id || 'bus-1',
                        onTime: true,
                        distance: 12
                      });
              emit('trip-completed', { tripId: trip.id });
                      dispatch(completeDriverTrip({ onTime: true, distance: 12 }));
                      dispatch(setCurrentTrip(null));
              navigation.goBack();
            } catch (error) {
                      dispatch(completeDriverTrip({ onTime: true, distance: 12 }));
                      dispatch(setCurrentTrip(null));
                      navigation.goBack();
            }
          }
        }
      ]
    );
  };

  const handleEmergency = () => {
    navigation.navigate('Emergency', { tripId: trip.id });
  };

  const currentStop = trip.checkpoints?.[currentStopIndex];

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Trip Header */}
      <Card style={styles.headerCard}>
        <Card.Content>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.tripType}>
                {trip.type === 'morning_pickup' ? t('morningPickup') : t('afternoonDropoff')}
              </Text>
              <Text style={styles.routeName}>{trip.routeName}</Text>
            </View>
            <Badge style={styles.tripStatus}>{trip.status}</Badge>
          </View>

          <View style={styles.progressContainer}>
            <Text style={styles.progressText}>
              {t('stopProgress', {
                current: currentStopIndex + 1,
                total: trip.checkpoints?.length
              })}
            </Text>
            <View style={styles.progressBar}>
              <View 
                style={[
                  styles.progressFill,
                  { width: `${((currentStopIndex + 1) / trip.checkpoints?.length) * 100}%` }
                ]} 
              />
            </View>
          </View>
        </Card.Content>
      </Card>

      {/* Current Stop Info */}
      {currentStop && (
        <Card style={styles.stopCard}>
          <Card.Content>
            <View style={styles.stopHeader}>
              <Icon name="location-on" size={24} color={COLORS.primary} />
              <View style={styles.stopInfo}>
                <Text style={styles.stopName}>{currentStop.stopName}</Text>
                <Text style={styles.stopSchedule}>
                  {t('scheduled')}: {formatTime(currentStop.scheduledArrival)}
                </Text>
              </View>
            </View>

            {!showStudentList ? (
              <Button
                mode="contained"
                onPress={handleArriveAtStop}
                style={styles.arriveButton}
                icon="flag-checkered"
                loading={loading}
              >
                {t('arriveAtStop')}
              </Button>
            ) : (
              <>
                <Text style={styles.studentListTitle}>
                  {t('studentsAtStop')} ({studentsAtStop.length})
                </Text>

                <FlatList
                  data={studentsAtStop}
                  keyExtractor={(item) => item.id}
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      style={[
                        styles.studentItem,
                        attendanceTaken.includes(item.id) && styles.studentItemTaken
                      ]}
                      onPress={() => handleTakeAttendance(item)}
                      disabled={attendanceTaken.includes(item.id)}
                    >
                      <Avatar.Image
                        size={40}
                        source={{ uri: item.photo || DEFAULT_AVATAR_URI }}
                      />
                      <View style={styles.studentInfo}>
                        <Text style={styles.studentName}>{item.fullName}</Text>
                        <Text style={styles.studentClass}>
                          {item.grade} - {item.class}
                        </Text>
                      </View>
                      {attendanceTaken.includes(item.id) ? (
                        <Icon name="check-circle" size={24} color={COLORS.success} />
                      ) : (
                        <Icon name="radio-button-unchecked" size={24} color={COLORS.border} />
                      )}
                    </TouchableOpacity>
                  )}
                  style={styles.studentList}
                />

                {attendanceTaken.length === studentsAtStop.length && (
                  <Button
                    mode="contained"
                    onPress={handleDepartFromStop}
                    style={styles.departButton}
                    icon="arrow-forward"
                  >
                    {currentStopIndex === trip.checkpoints.length - 1 
                      ? t('completeTrip') 
                      : t('nextStop')}
                  </Button>
                )}
              </>
            )}
          </Card.Content>
        </Card>
      )}

      {/* Emergency FAB */}
      <FAB
        style={styles.emergencyFab}
        icon="alert"
        color={COLORS.white}
        onPress={handleEmergency}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  headerCard: {
    margin: 20,
    marginBottom: 10,
    borderRadius: 12,
    elevation: 4
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15
  },
  tripType: {
    fontSize: 14,
    color: COLORS.textLight
  },
  routeName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginTop: 4
  },
  tripStatus: {
    backgroundColor: COLORS.primary
  },
  progressContainer: {
    marginTop: 10
  },
  progressText: {
    fontSize: 12,
    color: COLORS.textLight,
    marginBottom: 5
  },
  progressBar: {
    height: 8,
    backgroundColor: COLORS.border,
    borderRadius: 4,
    overflow: 'hidden'
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary
  },
  stopCard: {
    margin: 20,
    marginTop: 10,
    borderRadius: 12,
    elevation: 4
  },
  stopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20
  },
  stopInfo: {
    marginLeft: 10,
    flex: 1
  },
  stopName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text
  },
  stopSchedule: {
    fontSize: 12,
    color: COLORS.textLight,
    marginTop: 2
  },
  arriveButton: {
    backgroundColor: COLORS.success,
    marginTop: 10
  },
  studentListTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 10
  },
  studentList: {
    maxHeight: 300
  },
  studentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  studentItemTaken: {
    opacity: 0.5
  },
  studentInfo: {
    flex: 1,
    marginLeft: 10
  },
  studentName: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.text
  },
  studentClass: {
    fontSize: 12,
    color: COLORS.textLight,
    marginTop: 2
  },
  departButton: {
    backgroundColor: COLORS.primary,
    marginTop: 20
  },
  emergencyFab: {
    position: 'absolute',
    margin: 16,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.error
  }
});

export default DriverTripScreen;