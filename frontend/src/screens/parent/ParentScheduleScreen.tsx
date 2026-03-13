import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons as Icon } from '@expo/vector-icons';
import { useSelector } from 'react-redux';
import { Card, Chip } from 'react-native-paper';
import { RootState } from '../../store/store';

const todayRoutes = [
  { id: 'r1', route: 'Bole Atlas -> School Gate', time: '07:25 AM', status: 'In progress' },
  { id: 'r2', route: 'School Gate -> Bole Atlas', time: '03:35 PM', status: 'Upcoming' }
];

const nextRoutes = [
  { id: 'n1', route: 'Bole Atlas -> School Gate', day: 'Tomorrow', time: '07:20 AM' },
  { id: 'n2', route: 'Bole Atlas -> School Gate', day: 'Friday', time: '07:20 AM' }
];

const pastRoutes = [
  { id: 'p1', route: 'Bole Atlas -> School Gate', date: 'Mon, Mar 10', status: 'Completed' },
  { id: 'p2', route: 'School Gate -> Bole Atlas', date: 'Sun, Mar 09', status: 'Completed' }
];

const ParentScheduleScreen = () => {
  const { selectedChild } = useSelector((state: RootState) => state.parent);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerBlock}>
        <Text style={styles.title}>Route Schedule</Text>
        <Text style={styles.subtitle}>
          {selectedChild ? `For ${selectedChild.fullName}` : 'Track upcoming and past school bus routes'}
        </Text>
      </View>

      <Card style={styles.summaryCard}>
        <Card.Content style={styles.summaryRow}>
          <View style={styles.summaryItem}>
            <Icon name="route" size={20} color="#0F4C81" />
            <Text style={styles.summaryLabel}>Active Route</Text>
            <Text style={styles.summaryValue}>{selectedChild?.busNumber ?? 'SB-101'}</Text>
          </View>
          <View style={styles.summaryItem}>
            <Icon name="access-time" size={20} color="#D97706" />
            <Text style={styles.summaryLabel}>Next Pickup</Text>
            <Text style={styles.summaryValue}>07:20 AM</Text>
          </View>
          <View style={styles.summaryItem}>
            <Icon name="near-me" size={20} color="#16A34A" />
            <Text style={styles.summaryLabel}>Stop</Text>
            <Text style={styles.summaryValue}>{selectedChild?.pickupStop?.name ?? 'Bole Atlas'}</Text>
          </View>
        </Card.Content>
      </Card>

      <Text style={styles.sectionTitle}>Today Routes</Text>
      {todayRoutes.map((item) => (
        <Card key={item.id} style={styles.routeCard}>
          <Card.Content>
            <View style={styles.rowBetween}>
              <Text style={styles.routeTitle}>{item.route}</Text>
              <Chip compact>{item.status}</Chip>
            </View>
            <Text style={styles.metaText}>{item.time}</Text>
          </Card.Content>
        </Card>
      ))}

      <Text style={styles.sectionTitle}>Next Routes</Text>
      {nextRoutes.map((item) => (
        <Card key={item.id} style={styles.routeCard}>
          <Card.Content>
            <View style={styles.rowBetween}>
              <Text style={styles.routeTitle}>{item.route}</Text>
              <Text style={styles.dayBadge}>{item.day}</Text>
            </View>
            <Text style={styles.metaText}>{item.time}</Text>
          </Card.Content>
        </Card>
      ))}

      <Text style={styles.sectionTitle}>Past Routes</Text>
      {pastRoutes.map((item) => (
        <Card key={item.id} style={styles.routeCard}>
          <Card.Content>
            <View style={styles.rowBetween}>
              <Text style={styles.routeTitle}>{item.route}</Text>
              <Text style={styles.doneBadge}>{item.status}</Text>
            </View>
            <Text style={styles.metaText}>{item.date}</Text>
          </Card.Content>
        </Card>
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F7FB' },
  content: { padding: 18, paddingBottom: 120 },
  headerBlock: { marginBottom: 14 },
  title: { fontSize: 28, fontWeight: '800', color: '#0F172A' },
  subtitle: { marginTop: 6, color: '#64748B', fontSize: 14 },
  summaryCard: { borderRadius: 20, marginBottom: 16 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  summaryItem: { flex: 1, alignItems: 'center' },
  summaryLabel: { marginTop: 6, color: '#64748B', fontSize: 11 },
  summaryValue: { marginTop: 4, color: '#0F172A', fontSize: 12, fontWeight: '700', textAlign: 'center' },
  sectionTitle: { marginTop: 10, marginBottom: 8, fontSize: 18, fontWeight: '800', color: '#0F172A' },
  routeCard: { borderRadius: 18, marginBottom: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  routeTitle: { color: '#0F172A', fontWeight: '700', flex: 1, paddingRight: 8 },
  metaText: { marginTop: 6, color: '#64748B' },
  dayBadge: { backgroundColor: '#DBEAFE', color: '#1D4ED8', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, overflow: 'hidden', fontSize: 12, fontWeight: '700' },
  doneBadge: { backgroundColor: '#DCFCE7', color: '#166534', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, overflow: 'hidden', fontSize: 12, fontWeight: '700' }
});

export default ParentScheduleScreen;
