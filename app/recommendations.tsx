import { Link } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useWatchlistStore } from '../src/context/watchlist-store';
import { useAccountStore } from '../src/context/account-store';
import {
  countItems,
  fetchRecommendedMovies,
  getGenreIdsFromCounts,
  getGenreNames,
  getMovieRating,
  getMovieYear,
  getPosterUrl,
  splitGenres,
  type CountItem,
  type TmdbMovie,
} from '../src/lib/tmdb';

function renderRankedList(items: CountItem[], emptyMessage: string) {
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

export default function RecommendationsScreen() {
  const { watchlist, notInterestedIds, isLoaded } = useWatchlistStore();
  const { profile, userId, email, signOut } = useAccountStore();

  const [signingOut, setSigningOut] = useState(false);
  const [recommendations, setRecommendations] = useState<TmdbMovie[]>([]);
  const [seenRecommendationIds, setSeenRecommendationIds] = useState<string[]>(
    []
  );
  const [loadingRecommendations, setLoadingRecommendations] = useState(false);
  const [recommendationError, setRecommendationError] = useState('');
  const [hasSearchedRecommendations, setHasSearchedRecommendations] =
    useState(false);

  useEffect(() => {
    const excludedIds = new Set([
      ...notInterestedIds.map(Number),
      ...watchlist.map((movie) => Number(movie.id)),
    ]);
    setRecommendations((current) =>
      current.filter((movie) => !excludedIds.has(Number(movie.id)))
    );
  }, [notInterestedIds, watchlist]);

  const watchedMovies = useMemo(() => {
    return watchlist.filter((movie) => movie.status === 'watched');
  }, [watchlist]);

  const highlyRatedMovies = useMemo(() => {
    return watchedMovies.filter(
      (movie) => movie.userRating != null && movie.userRating >= 8
    );
  }, [watchedMovies]);

  const moviesToAnalyze =
    highlyRatedMovies.length > 0 ? highlyRatedMovies : watchedMovies;

  const topHighlights = useMemo(() => {
    const allHighlights = moviesToAnalyze.flatMap(
      (movie) => movie.highlights ?? []
    );

    return countItems(allHighlights);
  }, [moviesToAnalyze]);

  const topGenres = useMemo(() => {
    const allGenres = moviesToAnalyze.flatMap((movie) =>
      splitGenres(movie.genre)
    );

    return countItems(allGenres);
  }, [moviesToAnalyze]);

  const topRatedMovies = useMemo(() => {
    return [...watchedMovies]
      .filter((movie) => movie.userRating != null)
      .sort((a, b) => (b.userRating ?? 0) - (a.userRating ?? 0))
      .slice(0, 5);
  }, [watchedMovies]);

  const topGenreIds = useMemo(() => {
    return getGenreIdsFromCounts(topGenres, 2);
  }, [topGenres]);

  const savedMovieIds = useMemo(() => {
    return watchlist.map((movie) => movie.id);
  }, [watchlist]);

  const mainHighlight = topHighlights[0]?.name;
  const mainGenre = topGenres[0]?.name;

  async function handleSignOut() {
    try {
      setSigningOut(true);
      await signOut();
    } finally {
      setSigningOut(false);
    }
  }

  async function findRecommendations(shouldShuffle = false) {
    try {
      setHasSearchedRecommendations(true);
      setLoadingRecommendations(true);
      setRecommendationError('');

      const apiKey = process.env.EXPO_PUBLIC_TMDB_API_KEY?.trim();

      if (!apiKey) {
        setRecommendationError('TMDb API key not found. Check your .env file.');
        return;
      }

      if (watchedMovies.length === 0) {
        setRecommendations([]);
        setRecommendationError(
          'Mark at least one movie as watched before finding recommendations.'
        );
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
        savedMovieIds,
        notInterestedIds,
        currentRecommendationIds: shouldShuffle
          ? recommendations.map((movie) => movie.id.toString())
          : [],
        seenRecommendationIds: shouldShuffle ? seenRecommendationIds : [],
        shouldShuffle,
        limit: 10,
      });

      setRecommendations(
        movies.filter((movie) => !notInterestedIds.includes(movie.id))
      );

      if (movies.filter((movie) => !notInterestedIds.includes(movie.id)).length === 0) {
        setRecommendationError(
          'No unsaved matches were available. Rate another watched movie or try again.'
        );
      }

      const newIds = movies.map((movie) => movie.id.toString());

      setSeenRecommendationIds((currentIds) => {
        if (!shouldShuffle) {
          return newIds;
        }

        return Array.from(new Set([...currentIds, ...newIds]));
      });
    } catch (error) {
      console.log('Recommendation search failed:', error);
      setRecommendationError('Could not connect to TMDb.');
    } finally {
      setLoadingRecommendations(false);
    }
  }

  if (!isLoaded) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Building your taste profile...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.accountCard}>
        {userId ? (
          <>
            <Text style={styles.accountName}>
              {profile?.displayName?.trim() || 'Movie Fan'}
            </Text>
            <Text style={styles.accountEmail}>{email || 'Signed in'}</Text>

            <View style={styles.accountActions}>
              <Link href="/profile" asChild>
                <Pressable style={styles.editProfileButton}>
                  <Text style={styles.accountButtonText}>Edit Profile</Text>
                </Pressable>
              </Link>

              <Pressable
                style={styles.signOutButton}
                onPress={handleSignOut}
                disabled={signingOut}
              >
                <Text style={styles.accountButtonText}>
                  {signingOut ? 'Signing Out...' : 'Sign Out'}
                </Text>
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <Text style={styles.accountName}>Guest</Text>
            <Text style={styles.accountEmail}>
              Sign in to manage your profile and personalize recommendations.
            </Text>

            <View style={styles.accountActions}>
              <Link href="/sign-in" asChild>
                <Pressable style={styles.editProfileButton}>
                  <Text style={styles.accountButtonText}>Sign In</Text>
                </Pressable>
              </Link>
            </View>
          </>
        )}
      </View>

      <Text style={styles.title}>Taste Profile</Text>
      <Text style={styles.subtitle}>
        Based on your watched movies, ratings, genres, and highlights.
      </Text>

      <View style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>Recommendation Style</Text>

        {watchedMovies.length === 0 ? (
          <Text style={styles.summaryText}>
            Start rating watched movies and selecting highlights to build your
            movie taste profile.
          </Text>
        ) : mainHighlight && mainGenre ? (
          <Text style={styles.summaryText}>
            You seem to enjoy {mainGenre} movies with {mainHighlight.toLowerCase()}{' '}
            as a major highlight.
          </Text>
        ) : mainHighlight ? (
          <Text style={styles.summaryText}>
            You seem to enjoy movies where {mainHighlight.toLowerCase()} stands
            out.
          </Text>
        ) : mainGenre ? (
          <Text style={styles.summaryText}>
            You seem to enjoy {mainGenre} movies.
          </Text>
        ) : (
          <Text style={styles.summaryText}>
            Add highlights to your watched movies so recommendations can become
            more personal.
          </Text>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Top Highlights</Text>
        {renderRankedList(
          topHighlights,
          'No highlights selected yet. Go to watched movies and tap some highlight bubbles.'
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Top Genres</Text>
        {renderRankedList(
          topGenres,
          'No genre data yet. New movies added from search will include genres.'
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Highest Rated Movies</Text>

        {topRatedMovies.length === 0 ? (
          <Text style={styles.emptyText}>
            Rate some watched movies to see your favorites here.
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
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Recommended Movies</Text>
        <Text style={styles.recommendationText}>
          These blend movies related to your favorites with your ratings, top
          genres, selected highlights, age suitability, quality, and popularity.
          Saved movies are filtered out automatically.
        </Text>

        {!hasSearchedRecommendations && (
          <Pressable
            style={styles.recommendButton}
            onPress={() => findRecommendations(false)}
            disabled={loadingRecommendations}
          >
            <Text style={styles.recommendButtonText}>
              {loadingRecommendations ? 'Finding Movies...' : 'Find Recommendations'}
            </Text>
          </Pressable>
        )}

        {loadingRecommendations && (
          <ActivityIndicator size="large" style={styles.loader} />
        )}

        {recommendationError ? (
          <Text style={styles.errorText}>{recommendationError}</Text>
        ) : null}

        {recommendations.map((movie) => {
          const year = getMovieYear(movie);
          const rating = getMovieRating(movie);
          const genre = getGenreNames(movie.genre_ids, 3);
          const posterUrl = getPosterUrl(movie.poster_path);

          return (
            <Link
              key={movie.id}
              href={{
                pathname: '/movie/[id]',
                params: {
                  id: movie.id.toString(),
                  title: movie.title,
                  year,
                  genre,
                  rating,
                  description: movie.overview || 'No description available.',
                  posterPath: movie.poster_path ?? '',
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

                <View style={styles.movieCardText}>
                  <Text style={styles.movieTitle}>{movie.title}</Text>
                  <Text style={styles.movieInfo}>
                    {year} • {genre} • {rating}/10
                  </Text>
                  <Text numberOfLines={3} style={styles.overview}>
                    {movie.overview || 'No description available.'}
                  </Text>
                </View>
              </Pressable>
            </Link>
          );
        })}

        {hasSearchedRecommendations && recommendations.length > 0 && (
          <Pressable
            style={styles.shuffleButton}
            onPress={() => findRecommendations(true)}
            disabled={loadingRecommendations}
          >
            <Text style={styles.shuffleButtonText}>
              {loadingRecommendations ? 'Shuffling...' : 'Shuffle Recommendations'}
            </Text>
          </Pressable>
        )}
      </View>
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
  loadingContainer: {
    flex: 1,
    backgroundColor: '#121212',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    color: '#d1d5db',
    fontSize: 16,
  },
  title: {
    color: '#ffffff',
    fontSize: 30,
    fontWeight: '700',
    marginBottom: 8,
  },
  subtitle: {
    color: '#9ca3af',
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 20,
  },
  summaryCard: {
    backgroundColor: '#172554',
    borderWidth: 1,
    borderColor: '#2563eb',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
  },
  summaryTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  summaryText: {
    color: '#dbeafe',
    fontSize: 15,
    lineHeight: 22,
  },
  card: {
    backgroundColor: '#1f2937',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
  },
  accountCard: {
    backgroundColor: '#1f2937',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 14,
    padding: 16,
    marginBottom: 20,
  },
  accountName: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  accountEmail: {
    color: '#9ca3af',
    fontSize: 14,
    marginBottom: 14,
  },
  accountActions: {
    flexDirection: 'row',
    gap: 10,
  },
  editProfileButton: {
    flex: 1,
    backgroundColor: '#2563eb',
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  signOutButton: {
    flex: 1,
    backgroundColor: '#7f1d1d',
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  accountButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  sectionTitle: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 12,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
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
  rankTextContainer: {
    flex: 1,
  },
  rankTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  rankSubtitle: {
    color: '#9ca3af',
    fontSize: 13,
    marginTop: 3,
  },
  emptyText: {
    color: '#9ca3af',
    fontSize: 15,
    lineHeight: 22,
  },
  recommendationText: {
    color: '#d1d5db',
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 12,
  },
  recommendButton: {
    backgroundColor: '#2563eb',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 14,
  },
  recommendButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  shuffleButton: {
    backgroundColor: '#2563eb',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  shuffleButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  loader: {
    marginBottom: 14,
  },
  errorText: {
    color: '#f87171',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 12,
  },
  movieCard: {
    backgroundColor: '#111827',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#374151',
    marginBottom: 12,
    flexDirection: 'row',
  },
  poster: {
    width: 70,
    height: 105,
    borderRadius: 8,
    backgroundColor: '#374151',
  },
  posterPlaceholder: {
    width: 70,
    height: 105,
    borderRadius: 8,
    backgroundColor: '#374151',
    alignItems: 'center',
    justifyContent: 'center',
  },
  posterPlaceholderText: {
    color: '#9ca3af',
    fontSize: 11,
    textAlign: 'center',
  },
  movieCardText: {
    flex: 1,
    marginLeft: 12,
  },
  movieTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  movieInfo: {
    color: '#9ca3af',
    fontSize: 13,
    marginTop: 4,
    marginBottom: 8,
  },
  overview: {
    color: '#d1d5db',
    fontSize: 13,
    lineHeight: 18,
  },
});
