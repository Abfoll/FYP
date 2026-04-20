import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '../../store/store';
import { clearError, login } from '../../store/slices/authSlice';

const CommonLoginScreen = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { isLoading, error } = useSelector((state: RootState) => state.auth);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const onSubmit = async () => {
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      setFormError('Email and password are required.');
      return;
    }

    setFormError(null);
    dispatch(clearError());
    await dispatch(login({ email: normalizedEmail, password }));
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.headerBlock}>
          <Text style={styles.eyebrow}>School Bus System</Text>
          <Text style={styles.title}>Unified Login</Text>
          <Text style={styles.subtitle}>
            Admin, parent, and driver accounts all sign in with email.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Email address</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            placeholder="admin@gmail.com, parent@gmail.com, driver@gmail.com"
            placeholderTextColor="#94A3B8"
            style={styles.input}
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="Enter your password"
            placeholderTextColor="#94A3B8"
            style={styles.input}
          />

          {(formError || error) && <Text style={styles.errorText}>{formError || error}</Text>}

          <TouchableOpacity
            style={[styles.submitButton, isLoading && styles.submitButtonDisabled]}
            onPress={onSubmit}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.submitText}>Sign In</Text>
            )}
          </TouchableOpacity>

          <Text style={styles.note}>
            Demo login: admin@gmail.com/admin1234, parent@gmail.com/parent1234,
            driver@gmail.com/driver1234.
          </Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC'
  },
  container: {
    flex: 1,
    paddingHorizontal: 24,
    paddingVertical: 28,
    justifyContent: 'center'
  },
  headerBlock: {
    marginBottom: 22
  },
  eyebrow: {
    fontSize: 12,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: '#0E7490',
    fontWeight: '700'
  },
  title: {
    marginTop: 8,
    fontSize: 34,
    fontWeight: '800',
    color: '#0F172A'
  },
  subtitle: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 22,
    color: '#334155'
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0'
  },
  label: {
    fontSize: 13,
    color: '#1E293B',
    fontWeight: '700',
    marginBottom: 8,
    marginTop: 8
  },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    height: 48,
    paddingHorizontal: 14,
    fontSize: 15,
    color: '#0F172A'
  },
  errorText: {
    marginTop: 12,
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '600'
  },
  submitButton: {
    marginTop: 18,
    height: 50,
    borderRadius: 14,
    backgroundColor: '#0F4C81',
    alignItems: 'center',
    justifyContent: 'center'
  },
  submitButtonDisabled: {
    opacity: 0.75
  },
  submitText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700'
  },
  note: {
    marginTop: 14,
    color: '#475569',
    lineHeight: 20,
    fontSize: 13
  }
});

export default CommonLoginScreen;
