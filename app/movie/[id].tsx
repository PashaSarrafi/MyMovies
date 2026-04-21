import { useLocalSearchParams } from 'expo-router';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useWatchlistStore } from '../../src/context/watchlist-store';

export default function MovieDetailsScreen() {
  const { id, title, year, genre, rating, description } = useLocalSearchParams();
  const { addMovie } = useWatchlistStore();

  function handleAddToWatchlist() {
    addMovie({
      id: String(id),
      title: String(title),
      year: String(year),
      genre: String(genre),
      rating: String(rating),
      description: String(description),
    });

    Alert.alert('Added', `${title} was added to your watchlist.`);
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>

      <Text style={styles.info}>
        {year} • {genre}
      </Text>

      <Text style={styles.rating}>Community Rating: {rating}/10</Text>

      <Text style={styles.sectionTitle}>Description</Text>
      <Text style={styles.description}>{description}</Text>

      <Pressable style={styles.button} onPress={handleAddToWatchlist}>
        <Text style={styles.buttonText}>Add to Watchlist</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
    padding: 24,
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
    marginBottom: 24,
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
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
});