import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const APP_VERSION = '1.2.0';

export default function Index() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>MyMovies</Text>
      <Text style={styles.subtitle}>My movie tracker app</Text>
      <Text style={styles.version}>Version {APP_VERSION}</Text>

      <Link href="/search" asChild>
        <Pressable style={styles.button}>
          <Text style={styles.buttonText}>Search Movies</Text>
        </Pressable>
      </Link>

      <Link href="/watchlist" asChild>
        <Pressable style={styles.button}>
          <Text style={styles.buttonText}>My Movies</Text>
        </Pressable>
      </Link>

      <Link href="/recommendations" asChild>
        <Pressable style={styles.button}>
          <Text style={styles.buttonText}>Taste Profile</Text>
        </Pressable>
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    color: '#ffffff',
    fontSize: 36,
    fontWeight: '700',
    marginBottom: 10,
  },
  subtitle: {
    color: '#d1d5db',
    fontSize: 18,
    marginBottom: 8,
  },
  version: {
    color: '#6b7280',
    fontSize: 13,
    marginBottom: 24,
  },
  button: {
    backgroundColor: '#1f2937',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#374151',
    marginBottom: 12,
    minWidth: 220,
    alignItems: 'center',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});