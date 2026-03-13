import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { MaterialIcons as Icon } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import { Avatar, Button, Card, Chip } from 'react-native-paper';
import { RootState } from '../../store/store';
import { logout } from '../../store/slices/authSlice';

const DEFAULT_AVATAR_URI = 'https://placehold.co/100x100/png';

type DetailKey =
  | 'profile'
  | 'children'
  | 'request'
  | 'rate'
  | 'language'
  | 'safety'
  | 'notification'
  | 'logout';

const DETAIL_META: Record<DetailKey, { title: string; subtitle: string; icon: keyof typeof Icon.glyphMap }> = {
  profile: {
    title: 'Profile Details',
    subtitle: 'Manage your parent account information and identity details.',
    icon: 'account-circle'
  },
  children: {
    title: 'My Children',
    subtitle: 'Detailed profiles, school route and live commute health stats.',
    icon: 'supervisor-account'
  },
  request: {
    title: 'Request Center',
    subtitle: 'Submit route, pickup, and schedule requests to the school.',
    icon: 'campaign'
  },
  rate: {
    title: 'Rate Driver',
    subtitle: 'Share feedback about safety, professionalism, and communication.',
    icon: 'star-rate'
  },
  language: {
    title: 'Language and Region',
    subtitle: 'Pick your preferred language and display region settings.',
    icon: 'language'
  },
  safety: {
    title: 'Safety Preferences',
    subtitle: 'Set alerts for speed, route changes, and emergency response.',
    icon: 'security'
  },
  notification: {
    title: 'Notification Preferences',
    subtitle: 'Choose which alerts are important and when to stay quiet.',
    icon: 'notifications-active'
  },
  logout: {
    title: 'Logout',
    subtitle: 'Sign out from this device and return to onboarding safely.',
    icon: 'logout'
  }
};

const ParentSettingsDetailScreen = ({ route, navigation }: any) => {
  const section = (route?.params?.section ?? 'profile') as DetailKey;
  const meta = DETAIL_META[section] ?? DETAIL_META.profile;

  const dispatch = useDispatch<any>();
  const { user } = useSelector((state: RootState) => state.auth);
  const { children } = useSelector((state: RootState) => state.parent);

  const [isSaving, setIsSaving] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [requestType, setRequestType] = useState('Route Change');
  const [requestMessage, setRequestMessage] = useState('Please update my pickup stop to Bole Medhanialem from Monday.');
  const [rating, setRating] = useState(4);
  const [ratingComment, setRatingComment] = useState('The driver is kind and always updates us on delays.');
  const [language, setLanguage] = useState('Amharic');
  const [region, setRegion] = useState('Ethiopia (GMT+3)');
  const [safetyPrefs, setSafetyPrefs] = useState('Notify for overspeed above 45 km/h, sudden stop, and route deviation.');
  const [notificationPrefs, setNotificationPrefs] = useState('Emergency, boarding, drop-off, and delay alerts with sound enabled.');

  const childCountText = useMemo(() => {
    if (!children.length) {
      return 'No linked children yet';
    }

    return `${children.length} child${children.length > 1 ? 'ren' : ''} linked`;
  }, [children]);

  const initials = (user?.fullName ?? 'Parent User')
    .split(' ')
    .map((part: string) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const languageOptions = ['Amharic', 'Oromifaa', 'Somali', 'Tigrinya', 'Sidamu Afoo', 'Wolayttatto'];

  const simulateSave = async (message: string) => {
    try {
      setIsSaving(true);
      await new Promise((resolve) => setTimeout(resolve, 450));
      Alert.alert('Saved', message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          try {
            setIsLoggingOut(true);
            await dispatch(logout());
          } finally {
            setIsLoggingOut(false);
          }
        }
      }
    ]);
  };

  const renderProfile = () => (
    <Card style={styles.card}>
      <Card.Content>
        <View style={styles.profileHero}>
          <Avatar.Text size={60} label={initials} style={styles.profileAvatar} labelStyle={styles.profileAvatarText} />
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{user?.fullName ?? 'Parent User'}</Text>
            <Text style={styles.profileRole}>Parent Account</Text>
            <View style={styles.verifiedPill}>
              <Icon name="verified-user" size={14} color="#0F766E" />
              <Text style={styles.verifiedText}>Verified</Text>
            </View>
          </View>
        </View>

        <View style={styles.detailBox}>
          <Text style={styles.detailLabel}>Email</Text>
          <Text style={styles.detailValue}>{user?.email ?? 'parent@example.com'}</Text>
        </View>
        <View style={styles.detailBox}>
          <Text style={styles.detailLabel}>Phone</Text>
          <Text style={styles.detailValue}>{user?.phone ?? '+251900000000'}</Text>
        </View>
        <View style={styles.detailBox}>
          <Text style={styles.detailLabel}>Linked Children</Text>
          <Text style={styles.detailValue}>{childCountText}</Text>
        </View>
      </Card.Content>
    </Card>
  );

  const renderChildren = () => (
    <View>
      {children.map((child) => (
        <Card key={child.id} style={styles.card}>
          <Card.Content>
            <View style={styles.childHeader}>
              <Avatar.Image size={52} source={{ uri: child.photo || DEFAULT_AVATAR_URI }} />
              <View style={styles.childHeaderText}>
                <Text style={styles.childName}>{child.fullName}</Text>
                <Text style={styles.childSub}>{child.grade} - {child.class}</Text>
                <Text style={styles.childSub}>Bus {child.busNumber ?? 'N/A'}</Text>
              </View>
              <Chip compact style={styles.statusChip}>{child.status.replace('_', ' ')}</Chip>
            </View>

            <View style={styles.childrenMetricRow}>
              <View style={styles.metricCard}><Icon name="access-time" size={16} color="#0F4C81" /><Text style={styles.metricText}>ETA {child.eta ?? 0} min</Text></View>
              <View style={styles.metricCard}><Icon name="speed" size={16} color="#D97706" /><Text style={styles.metricText}>{Math.round(child.busLocation?.speed ?? 0)} km/h</Text></View>
              <View style={styles.metricCard}><Icon name="thermostat" size={16} color="#DC2626" /><Text style={styles.metricText}>{child.busTemperature ?? 25} C</Text></View>
            </View>

            <Button
              mode="contained"
              style={styles.primaryButton}
              buttonColor="#0F4C81"
              onPress={() => navigation.navigate('ParentTabs', { screen: 'LiveTrack' })}
            >
              Open Live Track
            </Button>
          </Card.Content>
        </Card>
      ))}

      {children.length === 0 && (
        <Card style={styles.card}>
          <Card.Content>
            <Text style={styles.emptyText}>No child profiles found yet.</Text>
          </Card.Content>
        </Card>
      )}
    </View>
  );

  const renderRequest = () => (
    <Card style={styles.card}>
      <Card.Content>
        <Text style={styles.inputLabel}>Request Type</Text>
        <TextInput value={requestType} onChangeText={setRequestType} style={styles.input} />
        <Text style={styles.inputLabel}>Request Details</Text>
        <TextInput value={requestMessage} onChangeText={setRequestMessage} multiline style={[styles.input, styles.textArea]} />
        <Button loading={isSaving} disabled={isSaving} mode="contained" style={styles.primaryButton} buttonColor="#0F4C81" onPress={() => simulateSave('Your request was sent to school administration.')}>Send Request</Button>
      </Card.Content>
    </Card>
  );

  const renderRate = () => (
    <Card style={styles.card}>
      <Card.Content>
        <Text style={styles.inputLabel}>How was today&apos;s trip?</Text>
        <View style={styles.starRow}>
          {[1, 2, 3, 4, 5].map((star) => (
            <TouchableOpacity key={star} onPress={() => setRating(star)}>
              <Icon name={star <= rating ? 'star' : 'star-border'} size={34} color="#F59E0B" />
            </TouchableOpacity>
          ))}
        </View>
        <TextInput value={ratingComment} onChangeText={setRatingComment} multiline style={[styles.input, styles.textArea]} />
        <Button loading={isSaving} disabled={isSaving} mode="contained" style={styles.primaryButton} buttonColor="#0F4C81" onPress={() => simulateSave(`Thanks. Your ${rating}-star feedback was submitted.`)}>Submit Rating</Button>
      </Card.Content>
    </Card>
  );

  const renderLanguage = () => (
    <Card style={styles.card}>
      <Card.Content>
        <Text style={styles.inputLabel}>Preferred Language</Text>
        <View style={styles.chipWrap}>
          {languageOptions.map((option) => (
            <Chip
              key={option}
              selected={language === option}
              onPress={() => setLanguage(option)}
              style={[styles.languageChip, language === option && styles.languageChipActive]}
              textStyle={language === option ? styles.languageChipTextActive : styles.languageChipText}
            >
              {option}
            </Chip>
          ))}
        </View>

        <Text style={styles.inputLabel}>Region / Timezone</Text>
        <TextInput value={region} onChangeText={setRegion} style={styles.input} />

        <Button loading={isSaving} disabled={isSaving} mode="contained" style={styles.primaryButton} buttonColor="#0F4C81" onPress={() => simulateSave(`Language set to ${language}. Region updated.`)}>Save Language and Region</Button>
      </Card.Content>
    </Card>
  );

  const renderSafety = () => (
    <Card style={styles.card}>
      <Card.Content>
        <Text style={styles.inputLabel}>Safety Rules</Text>
        <TextInput value={safetyPrefs} onChangeText={setSafetyPrefs} multiline style={[styles.input, styles.textArea]} />
        <Button loading={isSaving} disabled={isSaving} mode="contained" style={styles.primaryButton} buttonColor="#0F4C81" onPress={() => simulateSave('Safety preferences updated successfully.')}>Save Safety Preferences</Button>
      </Card.Content>
    </Card>
  );

  const renderNotification = () => (
    <Card style={styles.card}>
      <Card.Content>
        <Text style={styles.inputLabel}>Notification Rules</Text>
        <TextInput value={notificationPrefs} onChangeText={setNotificationPrefs} multiline style={[styles.input, styles.textArea]} />
        <Button loading={isSaving} disabled={isSaving} mode="contained" style={styles.primaryButton} buttonColor="#0F4C81" onPress={() => simulateSave('Notification preferences saved.')}>Save Notification Preferences</Button>
      </Card.Content>
    </Card>
  );

  const renderLogout = () => (
    <Card style={styles.card}>
      <Card.Content>
        <View style={styles.logoutIconWrap}>
          <Icon name="logout" size={34} color="#DC2626" />
        </View>
        <Text style={styles.logoutTitle}>Ready to sign out?</Text>
        <Text style={styles.logoutSub}>This will end your session on this device.</Text>

        <Button
          mode="contained"
          buttonColor="#DC2626"
          textColor="#FFFFFF"
          style={styles.primaryButton}
          loading={isLoggingOut}
          disabled={isLoggingOut}
          onPress={handleLogout}
        >
          {isLoggingOut ? 'Logging out...' : 'Logout Now'}
        </Button>
      </Card.Content>
    </Card>
  );

  const renderSection = () => {
    if (section === 'profile') return renderProfile();
    if (section === 'children') return renderChildren();
    if (section === 'request') return renderRequest();
    if (section === 'rate') return renderRate();
    if (section === 'language') return renderLanguage();
    if (section === 'safety') return renderSafety();
    if (section === 'notification') return renderNotification();
    return renderLogout();
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <View style={styles.heroIconWrap}>
          <Icon name={meta.icon} size={22} color="#0F4C81" />
        </View>
        <View style={styles.heroTextWrap}>
          <Text style={styles.title}>{meta.title}</Text>
          <Text style={styles.subtitle}>{meta.subtitle}</Text>
        </View>
      </View>

      {renderSection()}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F7FB' },
  content: { padding: 18, paddingBottom: 120 },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    marginBottom: 12
  },
  heroIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#DBEAFE'
  },
  heroTextWrap: { marginLeft: 10, flex: 1 },
  title: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
  subtitle: { marginTop: 4, color: '#64748B', lineHeight: 18 },
  card: { borderRadius: 18, marginBottom: 12 },
  profileHero: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 16,
    padding: 12,
    marginBottom: 12
  },
  profileAvatar: { backgroundColor: '#0F4C81' },
  profileAvatarText: { color: '#FFFFFF', fontWeight: '800' },
  profileInfo: { marginLeft: 12, flex: 1 },
  profileName: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  profileRole: { marginTop: 3, color: '#64748B', fontWeight: '600' },
  verifiedPill: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#ECFDF5',
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 4
  },
  verifiedText: { marginLeft: 5, color: '#0F766E', fontWeight: '700', fontSize: 11 },
  detailBox: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 10,
    marginBottom: 8
  },
  detailLabel: { fontSize: 11, color: '#64748B', textTransform: 'uppercase', fontWeight: '700' },
  detailValue: { marginTop: 4, fontSize: 14, color: '#0F172A', fontWeight: '700' },
  childHeader: { flexDirection: 'row', alignItems: 'center' },
  childHeaderText: { flex: 1, marginLeft: 10 },
  childName: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  childSub: { marginTop: 2, fontSize: 12, color: '#64748B' },
  statusChip: { backgroundColor: '#DBEAFE' },
  childrenMetricRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  metricCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 8
  },
  metricText: { marginLeft: 5, color: '#334155', fontWeight: '600', fontSize: 12 },
  inputLabel: { color: '#475569', marginBottom: 6, marginTop: 8, fontWeight: '700' },
  input: {
    borderWidth: 1,
    borderColor: '#D1D9E6',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF'
  },
  textArea: { minHeight: 96, textAlignVertical: 'top' },
  starRow: { flexDirection: 'row', marginVertical: 6 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 2 },
  languageChip: { marginRight: 8, marginBottom: 8, backgroundColor: '#FFFFFF', borderColor: '#CBD5E1' },
  languageChipActive: { backgroundColor: '#DBEAFE' },
  languageChipText: { color: '#334155', fontSize: 12 },
  languageChipTextActive: { color: '#1D4ED8', fontSize: 12, fontWeight: '700' },
  primaryButton: { marginTop: 12, borderRadius: 12 },
  logoutIconWrap: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEE2E2',
    alignSelf: 'center'
  },
  logoutTitle: { textAlign: 'center', marginTop: 12, fontSize: 18, fontWeight: '800', color: '#111827' },
  logoutSub: { textAlign: 'center', marginTop: 6, color: '#64748B' },
  emptyText: { color: '#64748B', textAlign: 'center', paddingVertical: 8 }
});

export default ParentSettingsDetailScreen;
