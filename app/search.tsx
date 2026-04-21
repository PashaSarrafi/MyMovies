import { Link } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

type TmdbMovie = {
  id: number;
  title: string;
  overview: string;
  release_date: string;
  vote_average: number;
};

export default function SearchScreen() {
  const [query, setQuery] = useState('');
  const [movies, setMovies] = useState<TmdbMovie[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  async function searchMovies() {
    const trimmedQuery = query.trim();

    if (!trimmedQuery) {
      setMovies([]);
      setSearched(false);
      setErrorMessage('');
      return;
    }

    try {
      setLoading(true);
      setSearched(true);
      setErrorMessage('');

      const token = process.env.EXPO_PUBLIC_TMDB_API_KEY;

      if (!token) {
        setErrorMessage('TMDb token not found. Check your .env file.');
        setMovies([]);
        return;
      }

      const response = await fetch(
        `https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(
          trimmedQuery
        )}`,
        {
          method: 'GET',
          headers: {
            accept: 'application/json',
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setErrorMessage(data.status_message || 'TMDb request failed.');
        setMovies([]);
        return;
      }

      setMovies(data.results ?? []);
    } catch (error) {
      console.log('Search failed:', error);
      setErrorMessage('Could not connect to TMDb.');
      setMovies([]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Search Movies</Text>

      <TextInput
        style={styles.input}
        placeholder="Search for a movie..."
        placeholderTextColor="#9ca3af"
        value={query}
        onChangeText={setQuery}
        onSubmitEditing={searchMovies}
      />

      <Pressable style={styles.searchButton} onPress={searchMovies}>
        <Text style={styles.searchButtonText}>Search</Text>
      </Pressable>

      {loading ? (
        <ActivityIndicator size="large" style={styles.loader} />
      ) : errorMessage ? (
        <Text style={styles.errorText}>{errorMessage}</Text>
      ) : (
        <FlatList
          data={movies}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => {
            const year = item.release_date
              ? item.release_date.slice(0, 4)
              : 'Unknown';

            return (
              <Link
                href={{
                  pathname: '/movie/[id]',
                  params: {
                    id: item.id.toString(),
                    title: item.title,
                    year,
                    genre: 'Movie',
                    rating: item.vote_average
                      ? item.vote_average.toFixed(1)
                      : 'N/A',
                    description: item.overview || 'No description available.',
                  },
                }}
                asChild
              >
                <Pressable style={styles.card}>
                  <Text style={styles.movieTitle}>{item.title}</Text>
                  <Text style={styles.movieInfo}>
                    {year} •{' '}
                    {typeof item.vote_average === 'number'
                      ? item.vote_average.toFixed(1)
                      : 'N/A'}
                    /10
                  </Text>
                </Pressable>
              </Link>
            );
          }}
          ListEmptyComponent={
            searched ? (
              <Text style={styles.emptyText}>No movies found.</Text>
            ) : (
              <Text style={styles.emptyText}>Search for a movie to begin.</Text>
            )
          }
          contentContainerStyle={
            movies.length === 0 ? styles.emptyContainer : undefined
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
    padding: 20,
  },
  title: {
    color: '#ffffff',
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 16,
  },
  input: {
    backgroundColor: '#1f2937',
    color: '#ffffff',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#374151',
    marginBottom: 12,
  },
  searchButton: {
    backgroundColor: '#2563eb',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 16,
  },
  searchButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  loader: {
    marginTop: 24,
  },
  card: {
    backgroundColor: '#1f2937',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#374151',
    marginBottom: 12,
  },
  movieTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
  },
  movieInfo: {
    color: '#9ca3af',
    fontSize: 14,
    marginTop: 4,
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  emptyText: {
    color: '#9ca3af',
    textAlign: 'center',
    fontSize: 16,
  },
  errorText: {
    color: '#f87171',
    textAlign: 'center',
    fontSize: 16,
    marginTop: 20,
  },
});