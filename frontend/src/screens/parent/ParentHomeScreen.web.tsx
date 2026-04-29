import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

const ParentHomeScreen = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.eyebrow}>Parent Home</Text>
      <Text style={styles.title}>Map previews are mobile-only</Text>
      <Text style={styles.message}>
        The parent dashboard is available on web, but the live map preview requires the native
        app. Use a phone or emulator to open the tracking experience.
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

export default ParentHomeScreen;