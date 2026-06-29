import { Link } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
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
  poster_path: string | null;
  genre_ids?: number[];
};

const GENRE_MAP: Record<number, string> = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
};

function getGenreNames(genreIds?: number[]) {
  if (!genreIds || genreIds.length === 0) {
    return 'Unknown Genre';
  }

  const genreNames = genreIds
    .map((id) => GENRE_MAP[id])
    .filter(Boolean)
    .slice(0, 3);

  if (genreNames.length === 0) {
    return 'Unknown Genre';
  }

  return genreNames.join(', ');
}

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

      const apiKey = process.env.EXPO_PUBLIC_TMDB_API_KEY?.trim();

      if (!apiKey) {
        setErrorMessage('TMDb API key not found. Check your .env file.');
        setMovies([]);
        return;
      }

      const response = await fetch(
        `https://api.themoviedb.org/3/search/movie?api_key=${apiKey}&query=${encodeURIComponent(
          trimmedQuery
        )}`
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

            const rating =
              typeof item.vote_average === 'number'
                ? item.vote_average.toFixed(1)
                : 'N/A';

            const posterUrl = item.poster_path
              ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
              : null;

            const genre = getGenreNames(item.genre_ids);

            return (
              <Link
                href={{
                  pathname: '/movie/[id]',
                  params: {
                    id: item.id.toString(),
                    title: item.title,
                    year,
                    genre,
                    rating,
                    description: item.overview || 'No description available.',
                    posterPath: item.poster_path ?? '',
                  },
                }}
                asChild
              >
                <Pressable style={styles.card}>
                  {posterUrl ? (
                    <Image source={{ uri: posterUrl }} style={styles.poster} />
                  ) : (
                    <View style={styles.posterPlaceholder}>
                      <Text style={styles.posterPlaceholderText}>No Poster</Text>
                    </View>
                  )}

                  <View style={styles.cardText}>
                    <Text style={styles.movieTitle}>{item.title}</Text>
                    <Text style={styles.movieInfo}>
                      {year} • {genre} • {rating}/10
                    </Text>
                    <Text numberOfLines={3} style={styles.overview}>
                      {item.overview || 'No description available.'}
                    </Text>
                  </View>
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
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#374151',
    marginBottom: 12,
    flexDirection: 'row',
  },
  poster: {
    width: 80,
    height: 120,
    borderRadius: 8,
    backgroundColor: '#374151',
  },
  posterPlaceholder: {
    width: 80,
    height: 120,
    borderRadius: 8,
    backgroundColor: '#374151',
    alignItems: 'center',
    justifyContent: 'center',
  },
  posterPlaceholderText: {
    color: '#9ca3af',
    fontSize: 12,
    textAlign: 'center',
  },
  cardText: {
    flex: 1,
    marginLeft: 12,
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
    marginBottom: 8,
  },
  overview: {
    color: '#d1d5db',
    fontSize: 13,
    lineHeight: 18,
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