import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useWatchlistStore } from '../src/context/watchlist-store';

type CountItem = {
  name: string;
  count: number;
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

      <View style={styles.noteCard}>
        <Text style={styles.noteTitle}>Next Step</Text>
        <Text style={styles.noteText}>
          Later, this screen can recommend real movies from TMDb by using your top
          genres and your favorite highlights.
        </Text>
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
  noteCard: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 14,
    padding: 16,
  },
  noteTitle: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 8,
  },
  noteText: {
    color: '#d1d5db',
    fontSize: 14,
    lineHeight: 21,
  },
});