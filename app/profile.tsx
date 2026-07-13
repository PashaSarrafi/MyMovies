import { Link } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAccountStore } from '../src/context/account-store';
import { useWatchlistStore } from '../src/context/watchlist-store';
import { countItems, splitGenres, type CountItem } from '../src/lib/tmdb';

const GENDER_OPTIONS = [
  'Woman',
  'Man',
  'Non-binary',
  'Another identity',
  'Prefer not to say',
];

function RankedList({
  items,
  emptyMessage,
}: {
  items: CountItem[];
  emptyMessage: string;
}) {
  if (items.length === 0) {
    return <Text style={styles.emptyText}>{emptyMessage}</Text>;
  }

  return items.slice(0, 5).map((item, index) => (
    <View key={item.name} style={styles.rankRow}>
      <Text style={styles.rankNumber}>{index + 1}</Text>
      <View style={styles.rankTextContainer}>
        <Text style={styles.rankTitle}>{item.name}</Text>
        <Text style={styles.rankSubtitle}>
          Selected {item.count} time{item.count !== 1 ? 's' : ''}
        </Text>
      </View>
    </View>
  ));
}

export default function ProfileScreen() {
  const {
    email,
    profile,
    profileSyncMessage,
    saveProfile,
    syncProfile,
    signOut,
  } = useAccountStore();
  const { watchlist, isLoaded } = useWatchlistStore();

  const [displayName, setDisplayName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<string | null>(null);
  const [formMessage, setFormMessage] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;

    setDisplayName(profile.displayName);
    setAge(profile.age == null ? '' : String(profile.age));
    setGender(profile.gender);
  }, [profile]);

  const watchedMovies = useMemo(
    () => watchlist.filter((movie) => movie.status === 'watched'),
    [watchlist]
  );

  const highlyRatedMovies = useMemo(
    () =>
      watchedMovies.filter(
        (movie) => movie.userRating != null && movie.userRating >= 8
      ),
    [watchedMovies]
  );

  const moviesToAnalyze =
    highlyRatedMovies.length > 0 ? highlyRatedMovies : watchedMovies;

  const topHighlights = useMemo(
    () =>
      countItems(
        moviesToAnalyze.flatMap((movie) => movie.highlights ?? [])
      ),
    [moviesToAnalyze]
  );

  const topGenres = useMemo(
    () =>
      countItems(
        moviesToAnalyze.flatMap((movie) => splitGenres(movie.genre))
      ),
    [moviesToAnalyze]
  );

  const topRatedMovies = useMemo(
    () =>
      [...watchedMovies]
        .filter((movie) => movie.userRating != null)
        .sort((a, b) => (b.userRating ?? 0) - (a.userRating ?? 0))
        .slice(0, 5),
    [watchedMovies]
  );

  const mainHighlight = topHighlights[0]?.name;
  const mainGenre = topGenres[0]?.name;

  async function handleSaveProfile() {
    const parsedAge = age.trim() ? Number(age) : null;

    if (
      parsedAge != null &&
      (!Number.isInteger(parsedAge) || parsedAge < 13 || parsedAge > 120)
    ) {
      setFormMessage('Enter an age from 13 to 120, or leave it blank.');
      return;
    }

    setSaving(true);
    setFormMessage('');

    await saveProfile({
      displayName: displayName.trim(),
      age: parsedAge,
      gender,
    });

    setSaving(false);
  }

  function confirmSignOut() {
    Alert.alert(
      'Sign Out',
      'Your offline movie data will stay on this device for your next sign-in.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign Out', style: 'destructive', onPress: signOut },
      ]
    );
  }

  if (!isLoaded) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.emptyText}>Loading your profile...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Profile</Text>
      <Text style={styles.subtitle}>
        Your account, recommendation preferences, and movie taste in one place.
      </Text>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Account</Text>
        <Text style={styles.label}>Email</Text>
        <Text style={styles.accountValue}>{email}</Text>

        <Text style={styles.label}>Display name</Text>
        <TextInput
          style={styles.input}
          value={displayName}
          onChangeText={setDisplayName}
          placeholder="Display name"
          placeholderTextColor="#6b7280"
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Recommendation Preferences</Text>
        <Text style={styles.privacyText}>
          Age and gender are optional. They are only used to help personalize
          your movie recommendations and are never shown publicly. You can
          change or remove them at any time.
        </Text>

        <Text style={styles.label}>Age (optional)</Text>
        <TextInput
          style={styles.input}
          value={age}
          onChangeText={setAge}
          placeholder="Age"
          placeholderTextColor="#6b7280"
          keyboardType="number-pad"
          maxLength={3}
        />

        <Text style={styles.label}>Gender (optional)</Text>
        <View style={styles.chipRow}>
          {GENDER_OPTIONS.map((option) => {
            const selected = gender === option;

            return (
              <Pressable
                key={option}
                style={[styles.chip, selected && styles.selectedChip]}
                onPress={() => setGender(selected ? null : option)}
              >
                <Text
                  style={[
                    styles.chipText,
                    selected && styles.selectedChipText,
                  ]}
                >
                  {option}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {formMessage ? (
          <Text style={styles.formMessage}>{formMessage}</Text>
        ) : null}

        <Pressable
          style={[styles.primaryButton, saving && styles.disabledButton]}
          onPress={handleSaveProfile}
          disabled={saving}
        >
          <Text style={styles.primaryButtonText}>
            {saving ? 'Saving...' : 'Save Profile'}
          </Text>
        </Pressable>

        {profileSyncMessage ? (
          <Pressable onPress={syncProfile}>
            <Text style={styles.syncText}>{profileSyncMessage} Tap to retry.</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>Your Taste Profile</Text>
        {watchedMovies.length === 0 ? (
          <Text style={styles.summaryText}>
            Start rating watched movies and selecting highlights to build your
            taste profile.
          </Text>
        ) : mainHighlight && mainGenre ? (
          <Text style={styles.summaryText}>
            You seem to enjoy {mainGenre} movies where{' '}
            {mainHighlight.toLowerCase()} stands out.
          </Text>
        ) : mainGenre ? (
          <Text style={styles.summaryText}>
            You seem to enjoy {mainGenre} movies.
          </Text>
        ) : (
          <Text style={styles.summaryText}>
            Add highlights to your watched movies to make this profile more
            personal.
          </Text>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Top Highlights</Text>
        <RankedList
          items={topHighlights}
          emptyMessage="No highlights selected yet."
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Top Genres</Text>
        <RankedList items={topGenres} emptyMessage="No genre data yet." />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Highest Rated Movies</Text>
        {topRatedMovies.length === 0 ? (
          <Text style={styles.emptyText}>
            Rate watched movies to see your favorites here.
          </Text>
        ) : (
          topRatedMovies.map((movie, index) => (
            <View key={movie.id} style={styles.rankRow}>
              <Text style={styles.rankNumber}>{index + 1}</Text>
              <View style={styles.rankTextContainer}>
                <Text style={styles.rankTitle}>{movie.title}</Text>
                <Text style={styles.rankSubtitle}>
                  {movie.userRating}/10 • {movie.genre}
                </Text>
              </View>
            </View>
          ))
        )}

        <Link href="/recommendations" asChild>
          <Pressable style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Find Recommendations</Text>
          </Pressable>
        </Link>
      </View>

      <Pressable style={styles.signOutButton} onPress={confirmSignOut}>
        <Text style={styles.signOutText}>Sign Out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212' },
  content: { padding: 20, paddingBottom: 48 },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#121212',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: '#ffffff', fontSize: 30, fontWeight: '800', marginBottom: 8 },
  subtitle: {
    color: '#9ca3af',
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 20,
  },
  card: {
    backgroundColor: '#1f2937',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
  },
  summaryCard: {
    backgroundColor: '#172554',
    borderWidth: 1,
    borderColor: '#2563eb',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 12,
  },
  label: { color: '#d1d5db', fontSize: 13, fontWeight: '700', marginBottom: 7 },
  accountValue: { color: '#ffffff', fontSize: 16, marginBottom: 18 },
  input: {
    color: '#ffffff',
    fontSize: 16,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 16,
  },
  privacyText: {
    color: '#9ca3af',
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 18,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 },
  chip: {
    backgroundColor: '#374151',
    borderWidth: 1,
    borderColor: '#4b5563',
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginRight: 8,
    marginBottom: 8,
  },
  selectedChip: { backgroundColor: '#2563eb', borderColor: '#60a5fa' },
  chipText: { color: '#d1d5db', fontSize: 13, fontWeight: '600' },
  selectedChipText: { color: '#ffffff' },
  formMessage: { color: '#fbbf24', fontSize: 13, marginBottom: 10 },
  primaryButton: {
    backgroundColor: '#2563eb',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 6,
  },
  disabledButton: { backgroundColor: '#4b5563' },
  primaryButtonText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  syncText: {
    color: '#9ca3af',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 10,
  },
  summaryTitle: { color: '#ffffff', fontSize: 20, fontWeight: '700', marginBottom: 8 },
  summaryText: { color: '#dbeafe', fontSize: 15, lineHeight: 22 },
  rankRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  rankNumber: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#374151',
    color: '#ffffff',
    textAlign: 'center',
    textAlignVertical: 'center',
    fontSize: 15,
    fontWeight: '700',
    marginRight: 12,
  },
  rankTextContainer: { flex: 1 },
  rankTitle: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  rankSubtitle: { color: '#9ca3af', fontSize: 13, marginTop: 3 },
  emptyText: { color: '#9ca3af', fontSize: 15, lineHeight: 22 },
  signOutButton: {
    borderWidth: 1,
    borderColor: '#7f1d1d',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  signOutText: { color: '#f87171', fontSize: 15, fontWeight: '700' },
});
