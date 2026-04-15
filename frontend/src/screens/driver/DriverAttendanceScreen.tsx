import React, { useMemo, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { useSelector, useDispatch } from 'react-redux';
import { Card, SegmentedButtons } from 'react-native-paper';
import { MaterialIcons as Icon } from '@expo/vector-icons';
import { COLORS } from '../../config';
import { RootState } from '../../store/store';
import { recordAttendance } from '../../store/slices/driverSlice';
import api from '../../services/api';

type AttendanceStatusFilter = 'all' | 'present' | 'absent';

type Student = {
  id: string;
  fullName: string;
  grade: string;
};

const ROUTE_STUDENTS: Record<string, Student[]> = {
  'route-1': [
    { id: 'st-101', fullName: 'Abel Tadesse', grade: 'Grade 4A' },
    { id: 'st-102', fullName: 'Saron Bekele', grade: 'Grade 3B' },
    { id: 'st-103', fullName: 'Nati Elias', grade: 'Grade 5A' }
  ],
  'route-2': [
    { id: 'st-201', fullName: 'Mimi Girma', grade: 'Grade 2A' },
    { id: 'st-202', fullName: 'Nahom Kebede', grade: 'Grade 4B' },
    { id: 'st-203', fullName: 'Dani Solomon', grade: 'Grade 1A' }
  ],
  'route-3': [
    { id: 'st-301', fullName: 'Liya Negash', grade: 'Grade 6A' },
    { id: 'st-302', fullName: 'Henok Desta', grade: 'Grade 5B' },
    { id: 'st-303', fullName: 'Ruth Yosef', grade: 'Grade 3A' }
  ],
  'route-4': [
    { id: 'st-401', fullName: 'Betelhem Fikru', grade: 'Grade 4C' },
    { id: 'st-402', fullName: 'Bereket Hailu', grade: 'Grade 2B' },
    { id: 'st-403', fullName: 'Eden Wolde', grade: 'Grade 1C' }
  ]
};

const DriverAttendanceScreen = () => {
  const dispatch = useDispatch();
  const { attendanceRecords, busInfo, currentTrip } = useSelector((state: RootState) => state.driver);
  const [statusFilter, setStatusFilter] = useState<AttendanceStatusFilter>('all');

  const selectedRoute = busInfo?.assignedRoute ?? 'route-1';
  const students = ROUTE_STUDENTS[selectedRoute] ?? [];

  const todaysRecords = useMemo(() => {
    const today = new Date().toDateString();
    return attendanceRecords.filter((record) => new Date(record.timestamp).toDateString() === today);
  }, [attendanceRecords]);

  const filteredRecords = useMemo(() => {
    if (statusFilter === 'all') {
      return todaysRecords;
    }

    return todaysRecords.filter((record) => record.status === statusFilter);
  }, [todaysRecords, statusFilter]);

  const markStudent = async (student: Student, status: 'present' | 'absent') => {
    const payload = {
      busId: busInfo?.id || 'bus-1',
      studentId: student.id,
      studentName: student.fullName,
      stopName: currentTrip?.checkpoints?.[0]?.stopName ?? 'Current Stop',
      status,
      tripId: currentTrip?.id
    };

    dispatch(
      recordAttendance(payload)
    );

    try {
      await api.post('/drivers/attendance', payload);
    } catch (error) {
      // Keep local attendance when backend persistence is unavailable.
    }
  };

  const latestStudentStatus = (studentId: string) => {
    return todaysRecords.find((record) => record.studentId === studentId)?.status;
  };

  return (
    <View style={styles.container}>
      <Card style={styles.summaryCard}>
        <Card.Content>
          <Text style={styles.title}>Student Attendance</Text>
          <Text style={styles.subtitle}>Mark attendance for each student on this route.</Text>

          <View style={styles.quickStats}>
            <View style={styles.statPill}>
              <Icon name="groups" size={16} color={COLORS.primary} />
              <Text style={styles.statText}>Students: {students.length}</Text>
            </View>
            <View style={styles.statPill}>
              <Icon name="check-circle" size={16} color={COLORS.success} />
              <Text style={styles.statText}>
                Present: {todaysRecords.filter((item) => item.status === 'present').length}
              </Text>
            </View>
            <View style={styles.statPill}>
              <Icon name="cancel" size={16} color={COLORS.error} />
              <Text style={styles.statText}>
                Absent: {todaysRecords.filter((item) => item.status === 'absent').length}
              </Text>
            </View>
          </View>
        </Card.Content>
      </Card>

      <Text style={styles.sectionTitle}>Mark Students</Text>
      <FlatList
        data={students}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => {
          const status = latestStudentStatus(item.id);
          return (
            <Card style={styles.studentCard}>
              <Card.Content style={styles.studentRow}>
                <View style={styles.studentInfo}>
                  <Text style={styles.studentName}>{item.fullName}</Text>
                  <Text style={styles.studentGrade}>{item.grade}</Text>
                </View>

                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    style={[styles.markButton, styles.presentButton]}
                    onPress={() => markStudent(item, 'present')}
                  >
                    <Text style={styles.markButtonText}>Present</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.markButton, styles.absentButton]}
                    onPress={() => markStudent(item, 'absent')}
                  >
                    <Text style={styles.markButtonText}>Absent</Text>
                  </TouchableOpacity>
                </View>
              </Card.Content>

              {status && (
                <View style={styles.statusBadge}>
                  <Icon
                    name={status === 'present' ? 'check-circle' : 'cancel'}
                    size={14}
                    color={status === 'present' ? COLORS.success : COLORS.error}
                  />
                  <Text style={styles.statusText}>Latest: {status}</Text>
                </View>
              )}
            </Card>
          );
        }}
        ListHeaderComponent={<Text style={styles.sectionTitle}>Today Records</Text>}
        ListFooterComponent={
          <View style={styles.recordsContainer}>
            <SegmentedButtons
              value={statusFilter}
              onValueChange={(value) => setStatusFilter(value as AttendanceStatusFilter)}
              buttons={[
                { value: 'all', label: 'All' },
                { value: 'present', label: 'Present' },
                { value: 'absent', label: 'Absent' }
              ]}
            />

            {filteredRecords.map((record) => (
              <View key={record.id} style={styles.recordItem}>
                <View>
                  <Text style={styles.recordName}>{record.studentName}</Text>
                  <Text style={styles.recordMeta}>
                    {record.stopName} - {new Date(record.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.recordStatus,
                    record.status === 'present' ? styles.presentText : styles.absentText
                  ]}
                >
                  {record.status}
                </Text>
              </View>
            ))}

            {filteredRecords.length === 0 && (
              <Text style={styles.emptyText}>No attendance records yet for this filter.</Text>
            )}
          </View>
        }
        contentContainerStyle={styles.listContent}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    padding: 16
  },
  summaryCard: {
    borderRadius: 12,
    marginBottom: 12,
    elevation: 2
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text
  },
  subtitle: {
    marginTop: 6,
    color: COLORS.textLight
  },
  quickStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12
  },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    paddingVertical: 6,
    paddingHorizontal: 10
  },
  statText: {
    marginLeft: 6,
    color: COLORS.text,
    fontWeight: '600'
  },
  sectionTitle: {
    marginTop: 8,
    marginBottom: 10,
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text
  },
  listContent: {
    paddingBottom: 30
  },
  studentCard: {
    marginBottom: 10,
    borderRadius: 10
  },
  studentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  studentInfo: {
    flex: 1,
    marginRight: 10
  },
  studentName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text
  },
  studentGrade: {
    fontSize: 13,
    color: COLORS.textLight,
    marginTop: 2
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8
  },
  markButton: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8
  },
  presentButton: {
    backgroundColor: COLORS.success
  },
  absentButton: {
    backgroundColor: COLORS.error
  },
  markButtonText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 12
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 8
  },
  statusText: {
    marginLeft: 6,
    color: COLORS.textLight,
    fontSize: 12,
    textTransform: 'capitalize'
  },
  recordsContainer: {
    marginTop: 6,
    marginBottom: 20,
    gap: 10
  },
  recordItem: {
    padding: 12,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  recordName: {
    color: COLORS.text,
    fontWeight: '700'
  },
  recordMeta: {
    color: COLORS.textLight,
    marginTop: 2,
    fontSize: 12
  },
  recordStatus: {
    textTransform: 'capitalize',
    fontWeight: '700'
  },
  presentText: {
    color: COLORS.success
  },
  absentText: {
    color: COLORS.error
  },
  emptyText: {
    textAlign: 'center',
    color: COLORS.textLight,
    paddingVertical: 10
  }
});

export default DriverAttendanceScreen;
