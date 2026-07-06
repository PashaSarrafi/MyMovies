import { Ionicons } from '@expo/vector-icons';
import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useWatchlistStore } from '../src/context/watchlist-store';

const APP_VERSION = '1.2.2';

type TmdbMovie = {
  id: number;
  title: string;
  overview: string;
  release_date: string;
  vote_average: number;
  poster_path: string | null;
  genre_ids?: number[];
};

type CountItem = {
  name: string;
  count: number;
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

const GENRE_NAME_TO_ID: Record<string, number> = {
  Action: 28,
  Adventure: 12,
  Animation: 16,
  Comedy: 35,
  Crime: 80,
  Documentary: 99,
  Drama: 18,
  Family: 10751,
  Fantasy: 14,
  History: 36,
  Horror: 27,
  Music: 10402,
  Mystery: 9648,
  Romance: 10749,
  'Sci-Fi': 878,
  'TV Movie': 10770,
  Thriller: 53,
  War: 10752,
  Western: 37,
};

function getGenreNames(genreIds?: number[]) {
  if (!genreIds || genreIds.length === 0) {
    return 'Unknown Genre';
  }

  const genreNames = genreIds
    .map((id) => GENRE_MAP[id])
    .filter(Boolean)
    .slice(0, 2);

  if (genreNames.length === 0) {
    return 'Unknown Genre';
  }

  return genreNames.join(', ');
}

function splitGenres(genreText: string) {
  if (!genreText || genreText === 'Movie' || genreText === 'Unknown Genre') {
    return [];
  }

  return genreText.split(',').map((genre) => genre.trim());
}

function countItems(items: string[]) {
  const counts: Record<string, number> = {};

  items.forEach((item) => {
    const trimmedItem = item.trim();

    if (!trimmedItem) return;

    counts[trimmedItem] = (counts[trimmedItem] ?? 0) + 1;
  });

  return Object.entries(counts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
}

function shuffleMovies<T>(movies: T[]) {
  return [...movies].sort(() => Math.random() - 0.5);
}

export default function Index() {
  const { watchlist, isLoaded } = useWatchlistStore();

  const [newMovies, setNewMovies] = useState<TmdbMovie[]>([]);
  const [recommendedMovies, setRecommendedMovies] = useState<TmdbMovie[]>([]);
  const [loadingNewMovies, setLoadingNewMovies] = useState(true);
  const [loadingRecommendations, setLoadingRecommendations] = useState(false);
  const [newMoviesError, setNewMoviesError] = useState('');
  const [recommendationError, setRecommendationError] = useState('');

  const watchedMovies = watchlist.filter((movie) => movie.status === 'watched');

  const highlyRatedMovies = watchedMovies.filter(
    (movie) => movie.userRating != null && movie.userRating >= 8
  );

  const moviesToAnalyze =
    highlyRatedMovies.length > 0 ? highlyRatedMovies : watchedMovies;

  const allGenres = moviesToAnalyze.flatMap((movie) => splitGenres(movie.genre));
  const topGenres: CountItem[] = countItems(allGenres);

  const topGenreIds = topGenres
    .map((genre) => GENRE_NAME_TO_ID[genre.name])
    .filter(Boolean)
    .slice(0, 2);

  const genreKey = topGenreIds.join(',');

  async function loadRecommendedMovies(shouldShuffle = false) {
    try {
      setRecommendationError('');

      if (!isLoaded) return;

      if (!genreKey) {
        setRecommendationError(
          'Rate watched movies with real genres to build recommendations.'
        );
        return;
      }

      setLoadingRecommendations(true);

      const apiKey = process.env.EXPO_PUBLIC_TMDB_API_KEY?.trim();

      if (!apiKey) {
        setRecommendationError('TMDb API key not found. Check your .env file.');
        return;
      }

      const savedMovieIds = watchlist.map((movie) => movie.id);
      const currentRecommendationIds = recommendedMovies.map((movie) =>
        movie.id.toString()
      );

      const pagesToFetch = shouldShuffle
        ? [
            Math.floor(Math.random() * 20) + 1,
            Math.floor(Math.random() * 20) + 1,
            Math.floor(Math.random() * 20) + 1,
          ]
        : [1];

      const results = await Promise.all(
        pagesToFetch.map(async (page) => {
          const response = await fetch(
            `https://api.themoviedb.org/3/discover/movie?api_key=${apiKey}&sort_by=popularity.desc&vote_count.gte=150&vote_average.gte=6.0&include_adult=false&with_genres=${genreKey}&page=${page}`
          );

          const data = await response.json();

          if (!response.ok) {
            throw new Error(data.status_message || 'TMDb request failed.');
          }

          return data.results ?? [];
        })
      );

      const allResults: TmdbMovie[] = results.flat();

      const uniqueResults = allResults.filter((movie, index, array) => {
        const movieId = movie.id.toString();

        const isDuplicate =
          array.findIndex((otherMovie) => otherMovie.id === movie.id) !== index;

        const isSaved = savedMovieIds.includes(movieId);
        const isCurrentlyShowing =
          shouldShuffle && currentRecommendationIds.includes(movieId);

        return !isDuplicate && !isSaved && !isCurrentlyShowing;
      });

      let finalResults = shuffleMovies(uniqueResults).slice(0, 10);

      if (finalResults.length < 5) {
        const backupResults = allResults.filter((movie, index, array) => {
          const movieId = movie.id.toString();

          const isDuplicate =
            array.findIndex((otherMovie) => otherMovie.id === movie.id) !== index;

          return !isDuplicate && !savedMovieIds.includes(movieId);
        });

        finalResults = shuffleMovies(backupResults).slice(0, 10);
      }

      setRecommendedMovies(finalResults);
    } catch (error) {
      console.log('Failed to load recommended movies:', error);
      setRecommendationError('Could not load recommendations.');
    } finally {
      setLoadingRecommendations(false);
    }
  }

  useEffect(() => {
    async function loadNewMovies() {
      try {
        setLoadingNewMovies(true);
        setNewMoviesError('');

        const apiKey = process.env.EXPO_PUBLIC_TMDB_API_KEY?.trim();

        if (!apiKey) {
          setNewMoviesError('TMDb API key not found. Check your .env file.');
          return;
        }

        const response = await fetch(
          `https://api.themoviedb.org/3/movie/now_playing?api_key=${apiKey}&language=en-US&page=1`
        );

        const data = await response.json();

        if (!response.ok) {
          setNewMoviesError(data.status_message || 'TMDb request failed.');
          return;
        }

        setNewMovies((data.results ?? []).slice(0, 10));
      } catch (error) {
        console.log('Failed to load new movies:', error);
        setNewMoviesError('Could not load new movies.');
      } finally {
        setLoadingNewMovies(false);
      }
    }

    loadNewMovies();
  }, []);

  useEffect(() => {
    loadRecommendedMovies(false);
  }, [isLoaded, genreKey, watchlist.length]);

  function renderMovieCard(item: TmdbMovie) {
    const year = item.release_date ? item.release_date.slice(0, 4) : 'Unknown';

    const rating =
      typeof item.vote_average === 'number'
        ? item.vote_average.toFixed(1)
        : 'N/A';

    const genre = getGenreNames(item.genre_ids);

    const posterUrl = item.poster_path
      ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
      : null;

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
        <Pressable style={styles.movieCard}>
          {posterUrl ? (
            <Image source={{ uri: posterUrl }} style={styles.poster} />
          ) : (
            <View style={styles.posterPlaceholder}>
              <Text style={styles.posterPlaceholderText}>No Poster</Text>
            </View>
          )}

          <Text numberOfLines={2} style={styles.movieTitle}>
            {item.title}
          </Text>
          <Text style={styles.movieInfo}>
            {year} • {rating}/10
          </Text>
          <Text numberOfLines={1} style={styles.movieGenre}>
            {genre}
          </Text>
        </Pressable>
      </Link>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>MyMovies</Text>
              <Text style={styles.subtitle}>Find your next favorite movie.</Text>
              <Text style={styles.version}>Version {APP_VERSION}</Text>
            </View>

            <Link href="/search" asChild>
              <Pressable style={styles.searchButton}>
                <Ionicons name="search" size={26} color="#ffffff" />
              </Pressable>
            </Link>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recommended For You</Text>
            <Text style={styles.sectionSubtitle}>
              Based on your watched movies and favorite genres.
            </Text>

            {recommendedMovies.length > 0 && (
              <Pressable
                style={styles.shuffleButton}
                onPress={() => loadRecommendedMovies(true)}
                disabled={loadingRecommendations}
              >
                <Ionicons name="shuffle" size={18} color="#ffffff" />
                <Text style={styles.shuffleButtonText}>
                  {loadingRecommendations
                    ? 'Shuffling...'
                    : 'Shuffle Recommendations'}
                </Text>
              </Pressable>
            )}

            {!isLoaded || loadingRecommendations ? (
              <ActivityIndicator size="large" style={styles.loader} />
            ) : recommendationError ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyCardText}>{recommendationError}</Text>
              </View>
            ) : recommendedMovies.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyCardText}>
                  No recommendations yet. Add watched movies, rate them, and make
                  sure they have genres.
                </Text>
              </View>
            ) : (
              <FlatList
                data={recommendedMovies}
                keyExtractor={(item) => item.id.toString()}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.movieList}
                renderItem={({ item }) => renderMovieCard(item)}
              />
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>New Movies</Text>
            <Text style={styles.sectionSubtitle}>
              Recently released movies from TMDb.
            </Text>

            {loadingNewMovies ? (
              <ActivityIndicator size="large" style={styles.loader} />
            ) : newMoviesError ? (
              <Text style={styles.errorText}>{newMoviesError}</Text>
            ) : (
              <FlatList
                data={newMovies}
                keyExtractor={(item) => item.id.toString()}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.movieList}
                renderItem={({ item }) => renderMovieCard(item)}
              />
            )}
          </View>
        </ScrollView>

        <View style={styles.bottomNav}>
          <Link href="/watchlist" asChild>
            <Pressable style={styles.navItem}>
              <Ionicons name="film-outline" size={24} color="#ffffff" />
              <Text style={styles.navLabel}>My Movies</Text>
            </Pressable>
          </Link>

          <Link href="/recommendations" asChild>
            <Pressable style={styles.navItem}>
              <Ionicons name="sparkles-outline" size={24} color="#ffffff" />
              <Text style={styles.navLabel}>Taste Profile</Text>
            </Pressable>
          </Link>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#121212',
  },
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 120,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 28,
  },
  title: {
    color: '#ffffff',
    fontSize: 36,
    fontWeight: '800',
    marginBottom: 6,
  },
  subtitle: {
    color: '#d1d5db',
    fontSize: 16,
    marginBottom: 4,
  },
  version: {
    color: '#6b7280',
    fontSize: 13,
  },
  searchButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1f2937',
    borderWidth: 1,
    borderColor: '#374151',
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    marginBottom: 30,
  },
  sectionTitle: {
    color: '#ffffff',
    fontSize: 26,
    fontWeight: '800',
    marginBottom: 6,
  },
  sectionSubtitle: {
    color: '#9ca3af',
    fontSize: 15,
    marginBottom: 14,
  },
  shuffleButton: {
    backgroundColor: '#2563eb',
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  shuffleButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
    marginLeft: 8,
  },
  loader: {
    marginTop: 20,
    marginBottom: 20,
  },
  errorText: {
    color: '#f87171',
    fontSize: 15,
    marginTop: 8,
  },
  emptyCard: {
    backgroundColor: '#1f2937',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 16,
    padding: 16,
  },
  emptyCardText: {
    color: '#d1d5db',
    fontSize: 14,
    lineHeight: 21,
  },
  movieList: {
    paddingRight: 20,
  },
  movieCard: {
    width: 190,
    marginRight: 16,
  },
  poster: {
    width: 190,
    height: 285,
    borderRadius: 16,
    backgroundColor: '#374151',
    marginBottom: 12,
  },
  posterPlaceholder: {
    width: 190,
    height: 285,
    borderRadius: 16,
    backgroundColor: '#374151',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  posterPlaceholderText: {
    color: '#9ca3af',
    fontSize: 14,
  },
  movieTitle: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 4,
  },
  movieInfo: {
    color: '#fbbf24',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  movieGenre: {
    color: '#9ca3af',
    fontSize: 13,
  },
  bottomNav: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 20,
    backgroundColor: '#1f2937',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 24,
    paddingVertical: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 120,
  },
  navLabel: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
  },
});