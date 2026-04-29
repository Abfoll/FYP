import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons as Icon } from '@expo/vector-icons';
import { Card, Chip } from 'react-native-paper';

const notifications = [
  { id: 'n1', type: 'arrival', title: 'Live bus update', message: 'The bus location was updated from Firebase RTDB.', time: '2 min ago', icon: 'directions-bus' as const },
  { id: 'n2', type: 'safety', title: 'Speed normalized', message: 'Driver reduced speed to safe range.', time: '12 min ago', icon: 'speed' as const },
  { id: 'n3', type: 'update', title: 'Temperature update', message: 'Bus cabin temperature is 26°C.', time: '24 min ago', icon: 'thermostat' as const }
];

const ParentNotificationScreen = () => {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Notifications</Text>
      <Text style={styles.subtitle}>All school-bus alerts in one place with safety-first priority.</Text>

      <View style={styles.filterRow}>
        <Chip selected>All</Chip>
        <Chip>Safety</Chip>
        <Chip>Route</Chip>
        <Chip>Message</Chip>
      </View>

      {notifications.map((item) => (
        <Card key={item.id} style={styles.card}>
          <Card.Content style={styles.cardContent}>
            <View style={styles.iconWrap}>
              <Icon name={item.icon} size={20} color="#0F4C81" />
            </View>
            <View style={styles.contentWrap}>
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={styles.cardMessage}>{item.message}</Text>
              <Text style={styles.cardTime}>{item.time}</Text>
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
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  card: { borderRadius: 18, marginBottom: 10 },
  cardContent: { flexDirection: 'row' },
  iconWrap: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#DBEAFE', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  contentWrap: { flex: 1 },
  cardTitle: { fontWeight: '700', color: '#0F172A' },
  cardMessage: { marginTop: 4, color: '#475569' },
  cardTime: { marginTop: 6, color: '#94A3B8', fontSize: 12 }
});

export default ParentNotificationScreen;
