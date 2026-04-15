import React, { useMemo, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { useSelector, useDispatch } from 'react-redux';
import { Card } from 'react-native-paper';
import { MaterialIcons as Icon } from '@expo/vector-icons';
import { COLORS } from '../../config';
import { RootState } from '../../store/store';
import { addDriverComment } from '../../store/slices/driverSlice';
import api from '../../services/api';

type CommentCategory = 'general' | 'student' | 'route' | 'incident';

const CATEGORIES: { key: CommentCategory; label: string; icon: string }[] = [
  { key: 'general', label: 'General', icon: 'notes' },
  { key: 'student', label: 'Student', icon: 'groups' },
  { key: 'route', label: 'Route', icon: 'map' },
  { key: 'incident', label: 'Incident', icon: 'report-problem' }
];

const DriverCommentsScreen = () => {
  const dispatch = useDispatch();
  const { comments, currentTrip, busInfo } = useSelector((state: RootState) => state.driver);
  const [draft, setDraft] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CommentCategory>('general');

  const todayComments = useMemo(() => {
    const today = new Date().toDateString();
    return comments.filter((comment) => new Date(comment.timestamp).toDateString() === today);
  }, [comments]);

  const submitComment = async () => {
    const trimmed = draft.trim();
    if (!trimmed) {
      return;
    }

    dispatch(
      addDriverComment({
        text: trimmed,
        category: selectedCategory,
        tripId: currentTrip?.id
      })
    );

    try {
      await api.post('/drivers/comments', {
        busId: busInfo?.id || 'bus-1',
        text: trimmed,
        category: selectedCategory,
        tripId: currentTrip?.id
      });
    } catch (error) {
      // Keep local comment timeline when backend persistence fails.
    }

    setDraft('');
  };

  return (
    <View style={styles.container}>
      <Card style={styles.composeCard}>
        <Card.Content>
          <Text style={styles.title}>Driver Comments</Text>
          <Text style={styles.subtitle}>Add comments for route status, students, and incidents.</Text>

          <View style={styles.categoryRow}>
            {CATEGORIES.map((category) => {
              const selected = category.key === selectedCategory;
              return (
                <TouchableOpacity
                  key={category.key}
                  style={[styles.categoryChip, selected && styles.categoryChipSelected]}
                  onPress={() => setSelectedCategory(category.key)}
                >
                  <Icon
                    name={category.icon as any}
                    size={14}
                    color={selected ? COLORS.white : COLORS.text}
                  />
                  <Text style={[styles.categoryText, selected && styles.categoryTextSelected]}>
                    {category.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TextInput
            style={styles.textInput}
            value={draft}
            onChangeText={setDraft}
            multiline
            numberOfLines={4}
            placeholder="Write your driver comment here..."
            placeholderTextColor={COLORS.textLight}
          />

          <TouchableOpacity style={styles.submitButton} onPress={submitComment}>
            <Text style={styles.submitButtonText}>Save Comment</Text>
          </TouchableOpacity>
        </Card.Content>
      </Card>

      <View style={styles.summaryRow}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Today</Text>
          <Text style={styles.summaryValue}>{todayComments.length}</Text>
        </View>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Total</Text>
          <Text style={styles.summaryValue}>{comments.length}</Text>
        </View>
      </View>

      <FlatList
        data={comments}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <Card style={styles.commentCard}>
            <Card.Content>
              <View style={styles.commentHeader}>
                <Text style={styles.commentCategory}>{item.category}</Text>
                <Text style={styles.commentTime}>
                  {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </View>
              <Text style={styles.commentText}>{item.text}</Text>
              {item.tripId && <Text style={styles.tripRef}>Trip: {item.tripId}</Text>}
            </Card.Content>
          </Card>
        )}
        ListEmptyComponent={<Text style={styles.emptyText}>No comments saved yet.</Text>}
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
  composeCard: {
    borderRadius: 12,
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
  categoryRow: {
    marginTop: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  categoryChip: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    paddingVertical: 6,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center'
  },
  categoryChipSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary
  },
  categoryText: {
    marginLeft: 4,
    color: COLORS.text,
    fontWeight: '600',
    fontSize: 12
  },
  categoryTextSelected: {
    color: COLORS.white
  },
  textInput: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    minHeight: 100,
    textAlignVertical: 'top',
    color: COLORS.text
  },
  submitButton: {
    marginTop: 10,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    alignItems: 'center',
    paddingVertical: 12
  },
  submitButtonText: {
    color: COLORS.white,
    fontWeight: '700'
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
    marginBottom: 10
  },
  summaryItem: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    alignItems: 'center',
    paddingVertical: 12
  },
  summaryLabel: {
    color: COLORS.textLight,
    fontSize: 12
  },
  summaryValue: {
    marginTop: 4,
    color: COLORS.text,
    fontWeight: '700',
    fontSize: 18
  },
  listContent: {
    paddingBottom: 20
  },
  commentCard: {
    marginBottom: 10,
    borderRadius: 10
  },
  commentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  commentCategory: {
    textTransform: 'capitalize',
    color: COLORS.primary,
    fontWeight: '700'
  },
  commentTime: {
    color: COLORS.textLight,
    fontSize: 12
  },
  commentText: {
    marginTop: 6,
    color: COLORS.text,
    lineHeight: 20
  },
  tripRef: {
    marginTop: 8,
    color: COLORS.textLight,
    fontSize: 12
  },
  emptyText: {
    textAlign: 'center',
    color: COLORS.textLight,
    marginTop: 40
  }
});

export default DriverCommentsScreen;
