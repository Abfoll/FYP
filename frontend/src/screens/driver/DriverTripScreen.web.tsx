import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

const DriverTripScreen = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.eyebrow}>Active Trip</Text>
      <Text style={styles.title}>Route map unavailable on web</Text>
      <Text style={styles.message}>
        Trip control and live map features rely on native map components. Open the driver app on a
        mobile device to use them.
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#F8FAFC'
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: '#0F4C81',
    marginBottom: 10
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 12,
    textAlign: 'center'
  },
  message: {
    maxWidth: 560,
    fontSize: 16,
    lineHeight: 24,
    color: '#475569',
    textAlign: 'center'
  }
});

export default DriverTripScreen;