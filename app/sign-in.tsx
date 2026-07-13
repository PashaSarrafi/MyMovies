import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAccountStore } from '../src/context/account-store';

export default function SignInScreen() {
  const { signIn, signUp, isConfigured } = useAccountStore();
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  async function submit() {
    if (!email.trim() || !password) {
      setMessage('Enter your email and password.');
      return;
    }

    if (mode === 'signUp' && !displayName.trim()) {
      setMessage('Enter the name you want shown in your profile.');
      return;
    }

    if (password.length < 8) {
      setMessage('Use a password with at least 8 characters.');
      return;
    }

    setLoading(true);
    setMessage('');

    const result =
      mode === 'signIn'
        ? await signIn(email, password)
        : await signUp(email, password, displayName);

    if (result.error) {
      setMessage(result.error);
    } else if (result.needsEmailConfirmation) {
      setMessage('Check your email to confirm your account, then sign in.');
      setMode('signIn');
    }

    setLoading(false);
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.brand}>MyMovies</Text>
          <Text style={styles.title}>
            {mode === 'signIn' ? 'Welcome back' : 'Create your account'}
          </Text>
          <Text style={styles.subtitle}>
            Your movie list stays on this device for offline access. Your
            account and profile preferences sync through Supabase when a
            connection is available.
          </Text>

          {!isConfigured && (
            <View style={styles.configCard}>
              <Text style={styles.configTitle}>Supabase setup required</Text>
              <Text style={styles.configText}>
                Add EXPO_PUBLIC_SUPABASE_URL and
                EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY to your .env file, then
                restart Expo.
              </Text>
            </View>
          )}

          {mode === 'signUp' && (
            <TextInput
              style={styles.input}
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Display name"
              placeholderTextColor="#6b7280"
              autoCapitalize="words"
            />
          )}

          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="Email"
            placeholderTextColor="#6b7280"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />

          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="Password"
            placeholderTextColor="#6b7280"
            secureTextEntry
            autoCapitalize="none"
            onSubmitEditing={submit}
          />

          {message ? <Text style={styles.message}>{message}</Text> : null}

          <Pressable
            style={[styles.primaryButton, !isConfigured && styles.disabled]}
            onPress={submit}
            disabled={loading || !isConfigured}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.primaryButtonText}>
                {mode === 'signIn' ? 'Sign In' : 'Create Account'}
              </Text>
            )}
          </Pressable>

          <Pressable
            style={styles.switchButton}
            onPress={() => {
              setMode(mode === 'signIn' ? 'signUp' : 'signIn');
              setMessage('');
            }}
          >
            <Text style={styles.switchText}>
              {mode === 'signIn'
                ? 'New to MyMovies? Create an account'
                : 'Already have an account? Sign in'}
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: '#121212' },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  brand: {
    color: '#60a5fa',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 12,
  },
  title: {
    color: '#ffffff',
    fontSize: 32,
    fontWeight: '800',
    marginBottom: 10,
  },
  subtitle: {
    color: '#9ca3af',
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 24,
  },
  configCard: {
    backgroundColor: '#422006',
    borderColor: '#a16207',
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },
  configTitle: { color: '#fef3c7', fontSize: 16, fontWeight: '700' },
  configText: { color: '#fde68a', fontSize: 13, lineHeight: 19, marginTop: 5 },
  input: {
    color: '#ffffff',
    fontSize: 16,
    backgroundColor: '#1f2937',
    borderColor: '#374151',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 12,
  },
  message: {
    color: '#fbbf24',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  primaryButton: {
    backgroundColor: '#2563eb',
    borderRadius: 12,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { backgroundColor: '#4b5563' },
  primaryButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  switchButton: { paddingVertical: 18, alignItems: 'center' },
  switchText: { color: '#60a5fa', fontSize: 14, fontWeight: '600' },
});
