// mobile/src/screens/driver/DriverEmergencyScreen.tsx
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  TextInput
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { MaterialIcons as Icon } from '@expo/vector-icons';
import { Card, Button, RadioButton } from 'react-native-paper';
import * as Location from 'expo-location';
import { COLORS } from '../../config';
import { useSocket } from '../../hooks/useSocket';
import { useTranslation } from '../../hooks/useTranslation';
import api from '../../services/api';

type MaterialIconName = keyof typeof Icon.glyphMap;

const EMERGENCY_TYPES = [
  { id: 'accident', icon: 'car-crash' as MaterialIconName, label: 'accident', color: COLORS.error },
  { id: 'breakdown', icon: 'settings' as MaterialIconName, label: 'breakdown', color: COLORS.warning },
  { id: 'medical', icon: 'medical-services' as MaterialIconName, label: 'medicalEmergency', color: COLORS.error },
  { id: 'traffic', icon: 'traffic' as MaterialIconName, label: 'trafficJam', color: COLORS.warning },
  { id: 'weather', icon: 'cloud' as MaterialIconName, label: 'badWeather', color: COLORS.info },
  { id: 'security', icon: 'security' as MaterialIconName, label: 'securityThreat', color: COLORS.error },
  { id: 'other', icon: 'help' as MaterialIconName, label: 'other', color: COLORS.textLight }
];

const DriverEmergencyScreen = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { t } = useTranslation();
  const { socket, emit } = useSocket();
  const [selectedType, setSelectedType] = useState(null);
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState(null);
  const [loading, setLoading] = useState(false);

  const getCurrentLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(t('error'), t('locationError'));
        return null;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High
      });

      const coords = {
        lat: position.coords.latitude,
        lng: position.coords.longitude
      };

      setLocation(coords);
      return coords;
    } catch (error) {
      Alert.alert(t('error'), t('locationError'));
      return null;
    }
  };

  const handleSendEmergency = async () => {
    if (!selectedType) {
      Alert.alert(t('error'), t('selectEmergencyType'));
      return;
    }

    if (!description.trim()) {
      Alert.alert(t('error'), t('enterDescription'));
      return;
    }

    const currentLocation = location || await getCurrentLocation();

    setLoading(true);

    try {
      const emergencyData = {
        type: selectedType,
        description: description.trim(),
        location: currentLocation,
        tripId: route.params?.tripId,
        timestamp: new Date()
      };

      // Send via socket
      emit('trigger-emergency', emergencyData);

      // Also send via API
      await api.post('/emergency', emergencyData);

      Alert.alert(
        t('emergencySent'),
        t('emergencySentMessage'),
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (error) {
      Alert.alert(t('error'), t('emergencySendError'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Card style={styles.card}>
        <Card.Content>
          <Text style={styles.title}>{t('emergencySOS')}</Text>
          <Text style={styles.subtitle}>{t('selectEmergencyType')}</Text>

          <View style={styles.typesGrid}>
            {EMERGENCY_TYPES.map((type) => (
              <TouchableOpacity
                key={type.id}
                style={[
                  styles.typeItem,
                  selectedType === type.id && styles.typeItemSelected,
                  { borderColor: type.color }
                ]}
                onPress={() => setSelectedType(type.id)}
              >
                <Icon name={type.icon} size={30} color={type.color} />
                <Text style={styles.typeLabel}>{t(type.label)}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TextInput
            style={styles.input}
            placeholder={t('describeEmergency')}
            placeholderTextColor={COLORS.textLight}
            multiline
            numberOfLines={4}
            value={description}
            onChangeText={setDescription}
          />

          <View style={styles.locationContainer}>
            <Icon name="location-on" size={20} color={COLORS.primary} />
            <Text style={styles.locationText}>
              {location 
                ? `${location.lat.toFixed(6)}, ${location.lng.toFixed(6)}`
                : t('locationNotAvailable')}
            </Text>
            <TouchableOpacity onPress={getCurrentLocation}>
              <Icon name="gps-fixed" size={20} color={COLORS.primary} />
            </TouchableOpacity>
          </View>

          <Button
            mode="contained"
            onPress={handleSendEmergency}
            style={styles.sendButton}
            loading={loading}
            icon="alert"
          >
            {t('sendEmergency')}
          </Button>

          <Button
            mode="outlined"
            onPress={() => navigation.goBack()}
            style={styles.cancelButton}
          >
            {t('cancel')}
          </Button>
        </Card.Content>
      </Card>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background
  },
  card: {
    margin: 20,
    borderRadius: 12,
    elevation: 4
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.error,
    textAlign: 'center',
    marginBottom: 10
  },
  subtitle: {
    fontSize: 16,
    color: COLORS.textLight,
    textAlign: 'center',
    marginBottom: 20
  },
  typesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 20
  },
  typeItem: {
    width: '48%',
    padding: 15,
    borderWidth: 2,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10
  },
  typeItemSelected: {
    backgroundColor: COLORS.primary + '10',
    borderWidth: 3
  },
  typeLabel: {
    marginTop: 10,
    fontSize: 14,
    color: COLORS.text,
    textAlign: 'center'
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    padding: 15,
    fontSize: 16,
    textAlignVertical: 'top',
    marginBottom: 20,
    color: COLORS.text
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    padding: 15,
    borderRadius: 8,
    marginBottom: 20
  },
  locationText: {
    flex: 1,
    marginLeft: 10,
    fontSize: 14,
    color: COLORS.text
  },
  sendButton: {
    backgroundColor: COLORS.error,
    marginBottom: 10,
    paddingVertical: 8
  },
  cancelButton: {
    borderColor: COLORS.border
  }
});

export default DriverEmergencyScreen;