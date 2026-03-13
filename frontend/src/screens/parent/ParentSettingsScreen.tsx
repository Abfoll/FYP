import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons as Icon } from '@expo/vector-icons';
import { Card } from 'react-native-paper';

type SettingItem = {
  key: string;
  title: string;
  subtitle: string;
  icon: keyof typeof Icon.glyphMap;
  isDanger?: boolean;
};

const SETTINGS_ITEMS: SettingItem[] = [
  { key: 'profile', title: 'Profile', subtitle: 'Account identity and contact info', icon: 'account-circle' },
  { key: 'children', title: 'My Children', subtitle: 'Student details and transport status', icon: 'supervisor-account' },
  { key: 'request', title: 'Request', subtitle: 'Route and pickup requests to school', icon: 'campaign' },
  { key: 'rate', title: 'Rate Driver', subtitle: 'Submit trip service feedback', icon: 'star-rate' },
  { key: 'language', title: 'Language and Region', subtitle: 'Select language and timezone behavior', icon: 'language' },
  { key: 'safety', title: 'Safety Preferences', subtitle: 'Emergency and overspeed alert controls', icon: 'security' },
  { key: 'notification', title: 'Notification Preferences', subtitle: 'Choose alert channels and quiet hours', icon: 'notifications-active' },
  { key: 'logout', title: 'Logout', subtitle: 'Sign out from this device', icon: 'logout', isDanger: true }
];

const ParentSettingsScreen = ({ navigation }: any) => {
  const handleOpen = (section: string) => {
    navigation.navigate('ParentSettingDetail', { section });
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Settings</Text>
      <Text style={styles.subtitle}>Tap any feature to open its own page.</Text>

      <Card style={styles.card}>
        <Card.Content>
          {SETTINGS_ITEMS.map((item) => (
            <TouchableOpacity key={item.key} style={styles.optionRow} onPress={() => handleOpen(item.key)}>
              <View style={[styles.iconWrap, item.isDanger && styles.iconWrapDanger]}>
                <Icon
                  name={item.icon}
                  size={20}
                  color={item.isDanger ? '#DC2626' : '#0F4C81'}
                />
              </View>

              <View style={styles.optionTextWrap}>
                <Text style={[styles.optionTitle, item.isDanger && styles.optionTitleDanger]}>{item.title}</Text>
                <Text style={styles.optionSubtitle}>{item.subtitle}</Text>
              </View>

              <Icon name="chevron-right" size={20} color="#94A3B8" />
            </TouchableOpacity>
          ))}
        </Card.Content>
      </Card>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F7FB' },
  content: { padding: 18, paddingBottom: 120 },
  title: { fontSize: 28, fontWeight: '800', color: '#0F172A' },
  subtitle: { marginTop: 6, marginBottom: 12, color: '#64748B' },
  card: { borderRadius: 18 },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F7'
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#DBEAFE',
    marginRight: 10
  },
  iconWrapDanger: {
    backgroundColor: '#FEE2E2'
  },
  optionTextWrap: { flex: 1 },
  optionTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  optionTitleDanger: { color: '#B91C1C' },
  optionSubtitle: { marginTop: 2, fontSize: 12, color: '#64748B' }
});

export default ParentSettingsScreen;
