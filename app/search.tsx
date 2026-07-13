import { Link } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  getGenreNames,
  getMovieRating,
  getMovieYear,
  getPosterUrl,
  searchMoviesOrGenre,
  type TmdbMovie,
} from '../src/lib/tmdb';

const GENRE_CHIPS = [
  'Horror',
  'Sci-Fi',
  'Comedy',
  'Action',
  'Romance',
  'Thriller',
  'Animation',
  'Drama',
  'Fantasy',
  'Crime',
];

export default function SearchScreen() {
  const [query, setQuery] = useState('');
  const [movies, setMovies] = useState<TmdbMovie[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const [resultTitle, setResultTitle] = useState('');

  async function handleSearch(searchText = query) {
    const trimmedQuery = searchText.trim();

    if (!trimmedQuery) {
      setError('Search for a movie title or a genre like Horror or Sci-Fi.');
      setMovies([]);
      setResultTitle('');
      setHasSearched(false);
      return;
    }

    try {
      setLoading(true);
      setError('');
      setHasSearched(true);
      setMovies([]);
      setResultTitle('');

      const apiKey = process.env.EXPO_PUBLIC_TMDB_API_KEY?.trim();

      if (!apiKey) {
        setError('TMDb API key not found. Check your .env file.');
        return;
      }

      const result = await searchMoviesOrGenre({
        apiKey,
        query: trimmedQuery,
        limit: 20,
      });

      setMovies(result.movies);

      if (result.searchType === 'genre') {
        setResultTitle(`${result.label} Recommendations`);
      } else {
        setResultTitle(`Results for "${result.label}"`);
      }

      if (result.movies.length === 0) {
        setError('No movies found. Try another title or genre.');
      }
    } catch (searchError) {
      console.log('Search failed:', searchError);
      setError('Search failed. Try again.');
    } finally {
      setLoading(false);
    }
  }

  function handleGenrePress(genre: string) {
    setQuery(genre);
    handleSearch(genre);
  }

  function renderMovieCard(item: TmdbMovie) {
    const year = getMovieYear(item);
    const rating = getMovieRating(item);
    const genre = getGenreNames(item.genre_ids, 3);
    const posterUrl = getPosterUrl(item.poster_path);

    return (
      <Link
        key={item.id}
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
        <Pressable style={styles.movieCard}>
          {posterUrl ? (
            <Image source={{ uri: posterUrl }} style={styles.poster} />
          ) : (
            <View style={styles.posterPlaceholder}>
              <Text style={styles.posterPlaceholderText}>No Poster</Text>
            </View>
          )}

          <View style={styles.movieTextContainer}>
            <Text style={styles.movieTitle}>{item.title}</Text>

            <Text style={styles.movieInfo}>
              {year} • {genre} • {rating}/10
            </Text>

            <Text numberOfLines={4} style={styles.overview}>
              {item.overview || 'No description available.'}
            </Text>
          </View>
        </Pressable>
      </Link>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="none"
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.title}>Search Movies</Text>

      <Text style={styles.subtitle}>
        Search by movie title or type a genre like Horror, Sci-Fi, Comedy, or
        Action.
      </Text>

      <View style={styles.searchBox}>
        <TextInput
          style={styles.input}
          value={query}
          onChangeText={setQuery}
          placeholder="Search title or genre..."
          placeholderTextColor="#6b7280"
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
          blurOnSubmit={false}
          onSubmitEditing={() => handleSearch()}
        />

        <Pressable style={styles.searchButton} onPress={() => handleSearch()}>
          <Text style={styles.searchButtonText}>Search</Text>
        </Pressable>
      </View>

      <Text style={styles.chipTitle}>Quick Genre Search</Text>

      <View style={styles.chipRow}>
        {GENRE_CHIPS.map((genre) => (
          <Pressable
            key={genre}
            style={styles.genreChip}
            onPress={() => handleGenrePress(genre)}
          >
            <Text style={styles.genreChipText}>{genre}</Text>
          </Pressable>
        ))}
      </View>

      {loading && <ActivityIndicator size="large" style={styles.loader} />}

      {resultTitle ? <Text style={styles.resultTitle}>{resultTitle}</Text> : null}

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {!loading && !error && hasSearched && movies.length === 0 && (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>
            No movies found. Try searching a different genre or title.
          </Text>
        </View>
      )}

      {movies.map((movie) => renderMovieCard(movie))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  title: {
    color: '#ffffff',
    fontSize: 30,
    fontWeight: '800',
    marginBottom: 8,
  },
  subtitle: {
    color: '#9ca3af',
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 18,
  },
  searchBox: {
    backgroundColor: '#1f2937',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 14,
    padding: 12,
    marginBottom: 18,
  },
  input: {
    color: '#ffffff',
    fontSize: 16,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 10,
  },
  searchButton: {
    backgroundColor: '#2563eb',
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
  },
  searchButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  chipTitle: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 10,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 18,
  },
  genreChip: {
    backgroundColor: '#374151',
    borderWidth: 1,
    borderColor: '#4b5563',
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginRight: 8,
    marginBottom: 8,
  },
  genreChipText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  loader: {
    marginTop: 10,
    marginBottom: 18,
  },
  resultTitle: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 14,
  },
  errorText: {
    color: '#f87171',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 14,
  },
  emptyCard: {
    backgroundColor: '#1f2937',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 14,
    padding: 16,
  },
  emptyText: {
    color: '#d1d5db',
    fontSize: 15,
    lineHeight: 22,
  },
  movieCard: {
    backgroundColor: '#1f2937',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
    flexDirection: 'row',
  },
  poster: {
    width: 82,
    height: 123,
    borderRadius: 9,
    backgroundColor: '#374151',
  },
  posterPlaceholder: {
    width: 82,
    height: 123,
    borderRadius: 9,
    backgroundColor: '#374151',
    alignItems: 'center',
    justifyContent: 'center',
  },
  posterPlaceholderText: {
    color: '#9ca3af',
    fontSize: 11,
    textAlign: 'center',
  },
  movieTextContainer: {
    flex: 1,
    marginLeft: 12,
  },
  movieTitle: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 5,
  },
  movieInfo: {
    color: '#fbbf24',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  overview: {
    color: '#d1d5db',
    fontSize: 13,
    lineHeight: 18,
  },
});