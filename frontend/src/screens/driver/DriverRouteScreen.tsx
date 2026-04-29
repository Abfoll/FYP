import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSelector, useDispatch } from 'react-redux';
import { Card } from 'react-native-paper';
import { MaterialIcons as Icon } from '@expo/vector-icons';
import { COLORS } from '../../config';
import { RootState } from '../../store/store';
import { selectDriverRoute } from '../../store/slices/driverSlice';
import api from '../../services/api';

const DriverRouteScreen = () => {
  const dispatch = useDispatch();
  const { availableRoutes, busInfo } = useSelector((state: RootState) => state.driver);

  const setRoute = async (routeId: string) => {
    dispatch(selectDriverRoute(routeId));
    try {
      await api.put('/drivers/route', {
        busId: busInfo?.id || 'bus01',
        routeId
      });
    } catch (error) {
      // Keep local selection when backend persistence is unavailable.
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.pageTitle}>Choose Route</Text>
      <Text style={styles.pageSubtitle}>Addis Ababa routes are available for your bus assignment.</Text>

      {availableRoutes.map((route) => {
        const isSelected = busInfo?.assignedRoute === route.id;

        return (
          <Card key={route.id} style={[styles.routeCard, isSelected && styles.routeCardSelected]}>
            <Card.Content>
              <View style={styles.headerRow}>
                <View style={styles.headerTextWrap}>
                  <Text style={styles.routeName}>{route.name}</Text>
                  <Text style={styles.routeMeta}>Zone: {route.zone}</Text>
                </View>
                {isSelected && (
                  <View style={styles.selectedBadge}>
                    <Icon name="check-circle" size={16} color={COLORS.white} />
                    <Text style={styles.selectedText}>Active</Text>
                  </View>
                )}
              </View>

              <View style={styles.infoRow}>
                <Icon name="trip-origin" size={16} color={COLORS.primary} />
                <Text style={styles.infoText}>Start: {route.startPoint}</Text>
              </View>

              <View style={styles.infoRow}>
                <Icon name="flag" size={16} color={COLORS.secondary} />
                <Text style={styles.infoText}>End: {route.endPoint}</Text>
              </View>

              <View style={styles.infoRow}>
                <Icon name="schedule" size={16} color={COLORS.warning} />
                <Text style={styles.infoText}>Estimated duration: {route.estimatedDuration} min</Text>
              </View>

              <Text style={styles.stopTitle}>Stops</Text>
              {route.stops.map((stop, index) => (
                <View key={`${route.id}-${stop}`} style={styles.stopRow}>
                  <View style={styles.stopIndex}>
                    <Text style={styles.stopIndexText}>{index + 1}</Text>
                  </View>
                  <Text style={styles.stopText}>{stop}</Text>
                </View>
              ))}

              {!isSelected && (
                <TouchableOpacity
                  style={styles.chooseButton}
                  onPress={() => setRoute(route.id)}
                >
                  <Text style={styles.chooseButtonText}>Set as driver route</Text>
                </TouchableOpacity>
              )}
            </Card.Content>
          </Card>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background
  },
  content: {
    padding: 16,
    paddingBottom: 24
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text
  },
  pageSubtitle: {
    marginTop: 6,
    color: COLORS.textLight,
    marginBottom: 12
  },
  routeCard: {
    marginBottom: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  routeCardSelected: {
    borderColor: COLORS.primary,
    backgroundColor: '#EAF8FC'
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  headerTextWrap: {
    flex: 1,
    marginRight: 10
  },
  routeName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text
  },
  routeMeta: {
    color: COLORS.textLight,
    marginTop: 3,
    fontSize: 12
  },
  selectedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.success,
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 14
  },
  selectedText: {
    marginLeft: 4,
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 12
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8
  },
  infoText: {
    marginLeft: 8,
    color: COLORS.text,
    fontSize: 13
  },
  stopTitle: {
    marginTop: 14,
    marginBottom: 8,
    color: COLORS.text,
    fontWeight: '700'
  },
  stopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8
  },
  stopIndex: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
    alignItems: 'center'
  },
  stopIndexText: {
    color: COLORS.text,
    fontWeight: '700',
    fontSize: 12
  },
  stopText: {
    marginLeft: 8,
    color: COLORS.textLight
  },
  chooseButton: {
    marginTop: 14,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    alignItems: 'center',
    paddingVertical: 10
  },
  chooseButtonText: {
    color: COLORS.white,
    fontWeight: '700'
  }
});

export default DriverRouteScreen;
