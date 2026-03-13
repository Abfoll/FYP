import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSelector } from 'react-redux';
import { Card, Avatar, Chip } from 'react-native-paper';
import { MaterialIcons as Icon } from '@expo/vector-icons';
import { RootState } from '../../store/store';

const DEFAULT_AVATAR_URI = 'https://placehold.co/100x100/png';

const ParentChildrenScreen = () => {
  const { children } = useSelector((state: RootState) => state.parent);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>My Children</Text>
      <Text style={styles.subtitle}>Student profile, class, bus, and live commute status.</Text>

      {children.map((child) => (
        <Card key={child.id} style={styles.card}>
          <Card.Content>
            <View style={styles.headerRow}>
              <Avatar.Image size={52} source={{ uri: child.photo || DEFAULT_AVATAR_URI }} />
              <View style={styles.infoWrap}>
                <Text style={styles.name}>{child.fullName}</Text>
                <Text style={styles.meta}>{child.grade} • {child.class}</Text>
                <Text style={styles.meta}>Bus: {child.busNumber ?? 'N/A'}</Text>
              </View>
              <Chip compact style={styles.statusChip}>{child.status.replace('_', ' ')}</Chip>
            </View>

            <View style={styles.metricsRow}>
              <View style={styles.metricItem}>
                <Icon name="access-time" size={18} color="#0F4C81" />
                <Text style={styles.metricText}>ETA {child.eta ?? 0} min</Text>
              </View>
              <View style={styles.metricItem}>
                <Icon name="speed" size={18} color="#D97706" />
                <Text style={styles.metricText}>{Math.round(child.busLocation?.speed ?? 0)} km/h</Text>
              </View>
              <View style={styles.metricItem}>
                <Icon name="thermostat" size={18} color="#DC2626" />
                <Text style={styles.metricText}>{child.busTemperature ?? 25}°C</Text>
              </View>
            </View>
          </Card.Content>
        </Card>
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F7FB' },
  content: { padding: 18, paddingBottom: 120 },
  title: { fontSize: 28, fontWeight: '800', color: '#0F172A' },
  subtitle: { marginTop: 6, color: '#64748B', marginBottom: 12 },
  card: { borderRadius: 18, marginBottom: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center' },
  infoWrap: { flex: 1, marginLeft: 12 },
  name: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  meta: { marginTop: 2, color: '#64748B', fontSize: 12 },
  statusChip: { backgroundColor: '#DBEAFE' },
  metricsRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  metricItem: { flexDirection: 'row', alignItems: 'center' },
  metricText: { marginLeft: 6, color: '#334155', fontWeight: '600', fontSize: 12 }
});

export default ParentChildrenScreen;
