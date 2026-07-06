import { Link } from 'expo-router';
import { useState } from 'react';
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

type CountItem = {
  name: string;
  count: number;
};

type TmdbRecommendation = {
  id: number;
  title: string;
  overview: string;
  release_date: string;
  vote_average: number;
  poster_path: string | null;
  genre_ids?: number[];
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

const GENRE_ID_TO_NAME: Record<number, string> = {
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

function splitGenres(genreText: string) {
  if (!genreText || genreText === 'Movie' || genreText === 'Unknown Genre') {
    return [];
  }

  return genreText.split(',').map((genre) => genre.trim());
}

function getGenreNames(genreIds?: number[]) {
  if (!genreIds || genreIds.length === 0) {
    return 'Unknown Genre';
  }

  const genreNames = genreIds
    .map((id) => GENRE_ID_TO_NAME[id])
    .filter(Boolean)
    .slice(0, 3);

  if (genreNames.length === 0) {
    return 'Unknown Genre';
  }

  return genreNames.join(', ');
}

function shuffleMovies<T>(movies: T[]) {
  return [...movies].sort(() => Math.random() - 0.5);
}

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
  const { watchlist, isLoaded } = useWatchlistStore();

  const [recommendations, setRecommendations] = useState<TmdbRecommendation[]>(
    []
  );
  const [loadingRecommendations, setLoadingRecommendations] = useState(false);
  const [recommendationError, setRecommendationError] = useState('');
  const [hasSearchedRecommendations, setHasSearchedRecommendations] =
    useState(false);

  const watchedMovies = watchlist.filter((movie) => movie.status === 'watched');

  const highlyRatedMovies = watchedMovies.filter(
    (movie) => movie.userRating != null && movie.userRating >= 8
  );

  const moviesToAnalyze =
    highlyRatedMovies.length > 0 ? highlyRatedMovies : watchedMovies;

  const allHighlights = moviesToAnalyze.flatMap((movie) => movie.highlights ?? []);
  const allGenres = moviesToAnalyze.flatMap((movie) => splitGenres(movie.genre));

  const topHighlights = countItems(allHighlights);
  const topGenres = countItems(allGenres);

  const topRatedMovies = [...watchedMovies]
    .filter((movie) => movie.userRating != null)
    .sort((a, b) => (b.userRating ?? 0) - (a.userRating ?? 0))
    .slice(0, 5);

  const mainHighlight = topHighlights[0]?.name;
  const mainGenre = topGenres[0]?.name;

  const topGenreIds = topGenres
    .map((genre) => GENRE_NAME_TO_ID[genre.name])
    .filter(Boolean)
    .slice(0, 2);

  const savedMovieIds = watchlist.map((movie) => movie.id);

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

      if (topGenreIds.length === 0) {
        setRecommendationError(
          'Add or re-add movies with real genres before finding recommendations.'
        );
        return;
      }

      const currentRecommendationIds = recommendations.map((movie) =>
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
            `https://api.themoviedb.org/3/discover/movie?api_key=${apiKey}&sort_by=popularity.desc&vote_count.gte=150&vote_average.gte=6.0&include_adult=false&with_genres=${topGenreIds.join(
              ','
            )}&page=${page}`
          );

          const data = await response.json();

          if (!response.ok) {
            throw new Error(data.status_message || 'TMDb request failed.');
          }

          return data.results ?? [];
        })
      );

      const allResults: TmdbRecommendation[] = results.flat();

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

      setRecommendations(finalResults);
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
          These are pulled from TMDb using your top genres. Your highlights help
          explain your taste, and later we can make them affect ranking more.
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
          const year = movie.release_date
            ? movie.release_date.slice(0, 4)
            : 'Unknown';

          const rating =
            typeof movie.vote_average === 'number'
              ? movie.vote_average.toFixed(1)
              : 'N/A';

          const posterUrl = movie.poster_path
            ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
            : null;

          const genre = getGenreNames(movie.genre_ids);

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