import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

const ParentTrackingScreen = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.eyebrow}>Live Tracking</Text>
      <Text style={styles.title}>Web preview unavailable</Text>
      <Text style={styles.message}>
        Live map tracking depends on native map components. Open this screen in the mobile app
        to view the bus location, route, and stop markers.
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
    maxWidth: 520,
    fontSize: 16,
    lineHeight: 24,
    color: '#475569',
    textAlign: 'center'
  }
});

export default ParentTrackingScreen;