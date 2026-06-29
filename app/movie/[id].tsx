import { useLocalSearchParams } from 'expo-router';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useWatchlistStore } from '../../src/context/watchlist-store';

export default function MovieDetailsScreen() {
  const { id, title, year, genre, rating, description, posterPath } =
    useLocalSearchParams();

  const { watchlist, addMovie, addWatchedMovie } = useWatchlistStore();

  const movieId = String(id);

  const existingMovie = watchlist.find((movie) => movie.id === movieId);

  const posterPathText = Array.isArray(posterPath)
    ? posterPath[0]
    : posterPath;

  const posterUrl = posterPathText
    ? `https://image.tmdb.org/t/p/w500${posterPathText}`
    : null;

  const movieToSave = {
    id: movieId,
    title: String(title),
    year: String(year),
    genre: String(genre),
    rating: String(rating),
    description: String(description),
    posterPath: posterPathText || null,
  };

  function handleAddToPlanToWatch() {
    addMovie(movieToSave);

    Alert.alert('Added', `${title} was added to your plan-to-watch list.`);
  }

  function handleAddToWatched() {
    addWatchedMovie(movieToSave);

    Alert.alert('Added', `${title} was added to your watched movies.`);
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {posterUrl ? (
        <Image source={{ uri: posterUrl }} style={styles.poster} />
      ) : (
        <View style={styles.posterPlaceholder}>
          <Text style={styles.posterPlaceholderText}>No Poster</Text>
        </View>
      )}

      <Text style={styles.title}>{title}</Text>

      <Text style={styles.info}>
        {year} • {genre}
      </Text>

      <Text style={styles.rating}>Community Rating: {rating}/10</Text>

      {existingMovie ? (
        <View style={styles.savedBadge}>
          <Text style={styles.savedBadgeText}>
            Currently saved as:{' '}
            {existingMovie.status === 'watched' ? 'Watched' : 'Plan to Watch'}
          </Text>
        </View>
      ) : null}

      <Text style={styles.sectionTitle}>Description</Text>
      <Text style={styles.description}>{description}</Text>

      <Pressable
        style={[
          styles.button,
          existingMovie?.status === 'watchlist' && styles.disabledButton,
        ]}
        onPress={handleAddToPlanToWatch}
        disabled={existingMovie?.status === 'watchlist'}
      >
        <Text style={styles.buttonText}>
          {existingMovie?.status === 'watchlist'
            ? 'Already in Plan to Watch'
            : 'Add to Plan to Watch'}
        </Text>
      </Pressable>

      <Pressable
        style={[
          styles.watchedButton,
          existingMovie?.status === 'watched' && styles.disabledButton,
        ]}
        onPress={handleAddToWatched}
        disabled={existingMovie?.status === 'watched'}
      >
        <Text style={styles.buttonText}>
          {existingMovie?.status === 'watched'
            ? 'Already Watched'
            : 'Add to Watched'}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  content: {
    padding: 24,
    paddingBottom: 40,
  },
  poster: {
    width: 180,
    height: 270,
    borderRadius: 14,
    alignSelf: 'center',
    marginBottom: 24,
    backgroundColor: '#374151',
  },
  posterPlaceholder: {
    width: 180,
    height: 270,
    borderRadius: 14,
    alignSelf: 'center',
    marginBottom: 24,
    backgroundColor: '#374151',
    alignItems: 'center',
    justifyContent: 'center',
  },
  posterPlaceholderText: {
    color: '#9ca3af',
    fontSize: 16,
  },
  title: {
    color: '#ffffff',
    fontSize: 30,
    fontWeight: '700',
    marginBottom: 10,
  },
  info: {
    color: '#d1d5db',
    fontSize: 16,
    marginBottom: 8,
  },
  rating: {
    color: '#fbbf24',
    fontSize: 16,
    marginBottom: 16,
  },
  savedBadge: {
    backgroundColor: '#1f2937',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 12,
    padding: 12,
    marginBottom: 24,
  },
  savedBadgeText: {
    color: '#d1d5db',
    fontSize: 14,
    fontWeight: '600',
  },
  sectionTitle: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 10,
  },
  description: {
    color: '#d1d5db',
    fontSize: 16,
    lineHeight: 24,
    marginBottom: 30,
  },
  button: {
    backgroundColor: '#2563eb',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  watchedButton: {
    backgroundColor: '#166534',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: '#4b5563',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
});