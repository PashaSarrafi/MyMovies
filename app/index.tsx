import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { Link } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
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
import { useAccountStore } from '../src/context/account-store';
import { useWatchlistStore } from '../src/context/watchlist-store';
import {
  countItems,
  fetchNewMovies,
  fetchRecommendedMovies,
  getGenreIdsFromCounts,
  getGenreNames,
  getMovieRating,
  getMovieYear,
  getPosterUrl,
  splitGenres,
  type TmdbMovie,
} from '../src/lib/tmdb';

const APP_VERSION = Constants.expoConfig?.version ?? '1.5.1';

export default function Index() {
  const { watchlist, notInterestedIds, isLoaded } = useWatchlistStore();
  const { profile } = useAccountStore();

  const [newMovies, setNewMovies] = useState<TmdbMovie[]>([]);
  const [recommendedMovies, setRecommendedMovies] = useState<TmdbMovie[]>([]);
  const [seenRecommendationIds, setSeenRecommendationIds] = useState<string[]>(
    []
  );
  const [loadingNewMovies, setLoadingNewMovies] = useState(true);
  const [loadingRecommendations, setLoadingRecommendations] = useState(false);
  const [newMoviesError, setNewMoviesError] = useState('');
  const [recommendationError, setRecommendationError] = useState('');
  const recommendationRequestId = useRef(0);
  const latestExcludedIds = useRef<Set<number>>(new Set());
  latestExcludedIds.current = new Set([
    ...watchlist.map((movie) => Number(movie.id)),
    ...notInterestedIds.map(Number),
  ]);

  const watchedMovies = useMemo(() => {
    return watchlist.filter((movie) => movie.status === 'watched');
  }, [watchlist]);

  const topGenres = useMemo(() => {
    const highlyRatedMovies = watchedMovies.filter(
      (movie) => movie.userRating != null && movie.userRating >= 8
    );

    const moviesToAnalyze =
      highlyRatedMovies.length > 0 ? highlyRatedMovies : watchedMovies;

    const allGenres = moviesToAnalyze.flatMap((movie) =>
      splitGenres(movie.genre)
    );

    return countItems(allGenres);
  }, [watchedMovies]);

  const topGenreIds = useMemo(() => {
    return getGenreIdsFromCounts(topGenres, 2);
  }, [topGenres]);

  const genreKey = topGenreIds.join(',');
  const tasteSignalKey = watchedMovies
    .map(
      (movie) =>
        `${movie.id}:${movie.userRating ?? 'unrated'}:${movie.highlights.join(',')}`
    )
    .join('|');
  const savedMovieKey = watchlist
    .map((movie) => Number(movie.id))
    .sort((a, b) => a - b)
    .join(',');

  async function loadRecommendedMovies(shouldShuffle = false) {
    const requestId = ++recommendationRequestId.current;
    try {
      setRecommendationError('');

      if (!isLoaded) return;

      if (watchedMovies.length === 0) {
        setRecommendedMovies([]);
        setRecommendationError(
          'Mark at least one movie as watched to build recommendations.'
        );
        return;
      }

      setLoadingRecommendations(true);

      const apiKey = process.env.EXPO_PUBLIC_TMDB_API_KEY?.trim();

      if (!apiKey) {
        setRecommendationError('TMDb API key not found. Check your .env file.');
        return;
      }

      const movies = await fetchRecommendedMovies({
        apiKey,
        genreIds: topGenreIds,
        age: profile?.age,
        watchedMovies: watchedMovies.map((movie) => ({
          id: movie.id,
          title: movie.title,
          genre: movie.genre,
          year: movie.year,
          userRating: movie.userRating,
          highlights: movie.highlights,
        })),
        savedMovieIds: watchlist.map((movie) => Number(movie.id)),
        notInterestedIds,
        currentRecommendationIds: shouldShuffle
          ? recommendedMovies.map((movie) => movie.id.toString())
          : [],
        seenRecommendationIds: shouldShuffle ? seenRecommendationIds : [],
        shouldShuffle,
        limit: 10,
      });

      if (requestId !== recommendationRequestId.current) return;
      const visibleMovies = movies.filter(
        (movie) => !latestExcludedIds.current.has(Number(movie.id))
      );

      setRecommendedMovies(visibleMovies);

      if (visibleMovies.length === 0) {
        setRecommendationError(
          'No unsaved matches were available. Rate another watched movie or try shuffling again.'
        );
      }

      const newIds = visibleMovies.map((movie) => String(Number(movie.id)));

      setSeenRecommendationIds((currentIds) => {
        if (!shouldShuffle) {
          return newIds;
        }

        return Array.from(new Set([...currentIds, ...newIds]));
      });
    } catch (error) {
      if (requestId !== recommendationRequestId.current) return;
      console.log('Failed to load recommended movies:', error);
      setRecommendationError('Could not load recommendations.');
    } finally {
      if (requestId === recommendationRequestId.current) {
        setLoadingRecommendations(false);
      }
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

        const movies = await fetchNewMovies(apiKey, 10);

        setNewMovies(movies);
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
    setSeenRecommendationIds([]);
    loadRecommendedMovies(false);
    // The automatic load intentionally ignores shuffle-only recommendation state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, genreKey, tasteSignalKey, savedMovieKey, profile?.age]);

  useEffect(() => {
    const excludedIds = new Set([
      ...notInterestedIds.map(Number),
      ...watchlist.map((movie) => Number(movie.id)),
    ]);
    setRecommendedMovies((current) =>
      current.filter((movie) => !excludedIds.has(Number(movie.id)))
    );
  }, [notInterestedIds, watchlist]);

  function renderMovieCard(item: TmdbMovie) {
    const year = getMovieYear(item);
    const rating = getMovieRating(item);
    const genre = getGenreNames(item.genre_ids);
    const posterUrl = getPosterUrl(item.poster_path);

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
              Blended from your watched movies, ratings, highlights, and taste.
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

          <Link href="/profile" asChild>
            <Pressable style={styles.navItem}>
              <Ionicons name="person-outline" size={24} color="#ffffff" />
              <Text style={styles.navLabel}>Profile</Text>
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
