import { Ionicons } from '@expo/vector-icons';
import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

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
    .slice(0, 2);

  if (genreNames.length === 0) {
    return 'Unknown Genre';
  }

  return genreNames.join(', ');
}

export default function Index() {
  const [newMovies, setNewMovies] = useState<TmdbMovie[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    async function loadNewMovies() {
      try {
        setLoading(true);
        setErrorMessage('');

        const apiKey = process.env.EXPO_PUBLIC_TMDB_API_KEY?.trim();

        if (!apiKey) {
          setErrorMessage('TMDb API key not found. Check your .env file.');
          return;
        }

        const response = await fetch(
          `https://api.themoviedb.org/3/movie/now_playing?api_key=${apiKey}&language=en-US&page=1`
        );

        const data = await response.json();

        if (!response.ok) {
          setErrorMessage(data.status_message || 'TMDb request failed.');
          return;
        }

        setNewMovies((data.results ?? []).slice(0, 10));
      } catch (error) {
        console.log('Failed to load new movies:', error);
        setErrorMessage('Could not load new movies.');
      } finally {
        setLoading(false);
      }
    }

    loadNewMovies();
  }, []);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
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

        <View style={styles.mainContent}>
          <Text style={styles.sectionTitle}>New Movies</Text>
          <Text style={styles.sectionSubtitle}>
            Recently released movies from TMDb.
          </Text>

          {loading ? (
            <ActivityIndicator size="large" style={styles.loader} />
          ) : errorMessage ? (
            <Text style={styles.errorText}>{errorMessage}</Text>
          ) : (
            <FlatList
              data={newMovies}
              keyExtractor={(item) => item.id.toString()}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.movieList}
              renderItem={({ item }) => {
                const year = item.release_date
                  ? item.release_date.slice(0, 4)
                  : 'Unknown';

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
                        description:
                          item.overview || 'No description available.',
                        posterPath: item.poster_path ?? '',
                      },
                    }}
                    asChild
                  >
                    <Pressable style={styles.movieCard}>
                      {posterUrl ? (
                        <Image
                          source={{ uri: posterUrl }}
                          style={styles.poster}
                        />
                      ) : (
                        <View style={styles.posterPlaceholder}>
                          <Text style={styles.posterPlaceholderText}>
                            No Poster
                          </Text>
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
              }}
            />
          )}
        </View>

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
    paddingHorizontal: 20,
    paddingTop: 16,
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
  mainContent: {
    flex: 1,
  },
  sectionTitle: {
    color: '#ffffff',
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 6,
  },
  sectionSubtitle: {
    color: '#9ca3af',
    fontSize: 15,
    marginBottom: 18,
  },
  loader: {
    marginTop: 40,
  },
  errorText: {
    color: '#f87171',
    fontSize: 15,
    marginTop: 20,
  },
  movieList: {
    paddingRight: 20,
    paddingBottom: 120,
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