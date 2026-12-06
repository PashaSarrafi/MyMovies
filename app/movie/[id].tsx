import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useWatchlistStore } from '../../src/context/watchlist-store';
import {
  fetchMovieWatchProviders,
  type MovieWatchProviders,
  type WatchProvider,
} from '../../src/lib/tmdb';

export default function MovieDetailsScreen() {
  const { id, title, year, genre, rating, description, posterPath } =
    useLocalSearchParams();

  const {
    watchlist,
    notInterestedIds,
    addMovie,
    addWatchedMovie,
    markNotInterested,
    unmarkNotInterested,
  } = useWatchlistStore();

  const movieId = String(id);
  const numericMovieId = Number(movieId);
  const [watchProviders, setWatchProviders] = useState<MovieWatchProviders | null>(null);
  const [watchProvidersLoading, setWatchProvidersLoading] = useState(true);
  const [watchProvidersError, setWatchProvidersError] = useState(false);

  useEffect(() => {
    if (!Number.isFinite(numericMovieId) || numericMovieId <= 0) {
      setWatchProvidersLoading(false);
      return;
    }

    let active = true;
    setWatchProvidersLoading(true);
    setWatchProvidersError(false);
    fetchMovieWatchProviders(numericMovieId, 'US')
      .then((providers) => {
        if (active) setWatchProviders(providers);
      })
      .catch(() => {
        if (active) setWatchProvidersError(true);
      })
      .finally(() => {
        if (active) setWatchProvidersLoading(false);
      });

    return () => { active = false; };
  }, [numericMovieId]);

  const existingMovie = watchlist.find((movie) => Number(movie.id) === numericMovieId);
  const isNotInterested =
    Number.isFinite(numericMovieId) &&
    notInterestedIds.includes(numericMovieId);

  const posterPathText = Array.isArray(posterPath)
    ? posterPath[0]
    : posterPath;

  const posterUrl = posterPathText
    ? `https://image.tmdb.org/t/p/w500${posterPathText}`
    : null;

  const movieToSave = {
    id: movieId,
    title: String(title),
    year: String(year),
    genre: String(genre),
    rating: String(rating),
    description: String(description),
    posterPath: posterPathText || null,
  };

  function goToMovieReview() {
    router.push({
      pathname: '/watchlist',
      params: {
        expandMovieId: movieId,
      },
    });
  }

  function handleAddToPlanToWatch() {
    addMovie(movieToSave);

    Alert.alert('Added', `${title} was added to your plan-to-watch list.`);
  }

  function handleWatchedButtonPress() {
    addWatchedMovie(movieToSave);
    goToMovieReview();
  }

  function handleNotInterestedPress() {
    if (!Number.isFinite(numericMovieId)) return;

    if (isNotInterested) {
      unmarkNotInterested(numericMovieId);
      return;
    }

    markNotInterested({
      id: numericMovieId,
      title: String(title),
      year: String(year),
      genre: String(genre),
      rating: String(rating),
      description: String(description),
      posterPath: posterPathText || null,
    });
    router.back();
  }

  function openJustWatchLink() {
    const link = watchProviders?.link;
    if (!link) return;
    Linking.openURL(link).catch(() => {
      Alert.alert('Unable to open link', 'Please try again later.');
    });
  }

  function renderProviderBadges(providers: WatchProvider[], compact = false) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.providerList}
      >
        {providers.map((provider) => (
          <View
            key={provider.providerId}
            style={[styles.providerBadge, compact && styles.compactProviderBadge]}
          >
            {provider.logoUrl ? (
              <Image
                source={{ uri: provider.logoUrl }}
                style={[styles.providerLogo, compact && styles.compactProviderLogo]}
              />
            ) : null}
            <Text numberOfLines={1} style={styles.providerName}>
              {provider.name}
            </Text>
          </View>
        ))}
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {posterUrl ? (
        <Image source={{ uri: posterUrl }} style={styles.poster} />
      ) : (
        <View style={styles.posterPlaceholder}>
          <Text style={styles.posterPlaceholderText}>No Poster</Text>
        </View>
      )}

      <Text style={styles.title}>{title}</Text>

      <Text style={styles.info}>
        {year} • {genre}
      </Text>

      <Text style={styles.rating}>Community Rating: {rating}/10</Text>

      {existingMovie?.userRating != null && (
        <View style={styles.savedReviewCard}>
          <Text style={styles.savedReviewTitle}>Your Review</Text>
          <Text style={styles.savedReviewRating}>Your Rating: {existingMovie.userRating}/10</Text>
          {existingMovie.highlights.length > 0 ? (
            <Text style={styles.savedReviewText}>
              Highlights: {existingMovie.highlights.join(' • ')}
            </Text>
          ) : (
            <Text style={styles.savedReviewText}>No highlights selected.</Text>
          )}
          <Pressable onPress={goToMovieReview}>
            <Text style={styles.editReviewText}>Edit saved review</Text>
          </Pressable>
        </View>
      )}

      {existingMovie ? (
        <View style={styles.savedBadge}>
          <Text style={styles.savedBadgeText}>
            Currently saved as:{' '}
            {existingMovie.status === 'watched' ? 'Watched' : 'Plan to Watch'}
          </Text>
        </View>
      ) : null}

      <Text style={styles.sectionTitle}>Description</Text>
      <Text style={styles.description}>{description}</Text>

      <View style={styles.primaryActionsRow}>
        <Pressable
          style={[
            styles.button,
            styles.primaryActionButton,
            existingMovie?.status === 'watchlist' && styles.disabledButton,
          ]}
          onPress={handleAddToPlanToWatch}
          disabled={existingMovie?.status === 'watchlist'}
        >
          <Text style={styles.buttonText}>
            {existingMovie?.status === 'watchlist'
              ? 'In Plan to Watch'
              : 'Add to Plan to Watch'}
          </Text>
        </Pressable>

        <Pressable
          style={[
            styles.notInterestedButton,
            isNotInterested && styles.undoNotInterestedButton,
          ]}
          onPress={handleNotInterestedPress}
        >
          <Text style={styles.buttonText}>
            {isNotInterested ? 'Undo Not Interested' : 'Not Interested'}
          </Text>
        </Pressable>
      </View>

      <Pressable style={styles.watchedButton} onPress={handleWatchedButtonPress}>
        <Text style={styles.buttonText}>
          {existingMovie?.status === 'watched'
            ? 'Review Watched Movie'
            : 'Add to Watched'}
        </Text>
      </Pressable>

      <View style={styles.watchProvidersCard}>
        <Text style={styles.sectionTitle}>Where to Watch</Text>
        {watchProvidersLoading ? (
          <View style={styles.providerLoading}>
            <ActivityIndicator size="small" color="#60a5fa" />
            <Text style={styles.providerEmptyText}>Checking availability…</Text>
          </View>
        ) : watchProvidersError ? (
          <Text style={styles.providerEmptyText}>
            Streaming availability is unavailable right now.
          </Text>
        ) : watchProviders && (
          watchProviders.flatrate.length + watchProviders.rent.length + watchProviders.buy.length > 0
        ) ? (
          <>
            {watchProviders.flatrate.length > 0 && (
              <>
                <Text style={styles.providerCategory}>Stream</Text>
                {renderProviderBadges(watchProviders.flatrate)}
              </>
            )}
            {watchProviders.rent.length > 0 && (
              <>
                <Text style={styles.providerCategory}>Rent</Text>
                {renderProviderBadges(watchProviders.rent, true)}
              </>
            )}
            {watchProviders.buy.length > 0 && (
              <>
                <Text style={styles.providerCategory}>Buy</Text>
                {renderProviderBadges(watchProviders.buy, true)}
              </>
            )}
            <Text style={styles.providerAttribution}>Availability provided by JustWatch.</Text>
            {watchProviders.link ? (
              <Pressable onPress={openJustWatchLink}>
                <Text style={styles.justWatchLink}>View on JustWatch</Text>
              </Pressable>
            ) : null}
          </>
        ) : (
          <Text style={styles.providerEmptyText}>Not currently streaming.</Text>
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
    padding: 24,
    paddingBottom: 40,
  },
  poster: {
    width: 180,
    height: 270,
    borderRadius: 14,
    alignSelf: 'center',
    marginBottom: 24,
    backgroundColor: '#374151',
  },
  posterPlaceholder: {
    width: 180,
    height: 270,
    borderRadius: 14,
    alignSelf: 'center',
    marginBottom: 24,
    backgroundColor: '#374151',
    alignItems: 'center',
    justifyContent: 'center',
  },
  posterPlaceholderText: {
    color: '#9ca3af',
    fontSize: 16,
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
    marginBottom: 16,
  },
  savedBadge: {
    backgroundColor: '#1f2937',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 12,
    padding: 12,
    marginBottom: 24,
  },
  savedBadgeText: {
    color: '#d1d5db',
    fontSize: 14,
    fontWeight: '600',
  },
  savedReviewCard: {
    backgroundColor: '#1f2937',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 12,
    padding: 12,
    marginBottom: 22,
  },
  savedReviewTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 6,
  },
  savedReviewRating: {
    color: '#fbbf24',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 5,
  },
  savedReviewText: {
    color: '#d1d5db',
    fontSize: 14,
    lineHeight: 20,
  },
  editReviewText: {
    color: '#60a5fa',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 10,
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
  primaryActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  primaryActionButton: {
    flex: 1,
    marginBottom: 0,
  },
  button: {
    backgroundColor: '#2563eb',
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  notInterestedButton: {
    flex: 1,
    backgroundColor: '#374151',
    borderWidth: 1,
    borderColor: '#4b5563',
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  undoNotInterestedButton: {
    backgroundColor: '#4b5563',
  },
  watchedButton: {
    backgroundColor: '#166534',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 24,
  },
  watchProvidersCard: {
    backgroundColor: '#1f2937',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
  },
  providerLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  providerEmptyText: {
    color: '#9ca3af',
    fontSize: 14,
    lineHeight: 20,
  },
  providerCategory: {
    color: '#d1d5db',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 6,
    marginBottom: 8,
  },
  providerList: {
    flexDirection: 'row',
    paddingBottom: 8,
    gap: 8,
  },
  providerBadge: {
    width: 96,
    minHeight: 110,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 12,
    padding: 10,
  },
  compactProviderBadge: {
    width: 78,
    minHeight: 82,
  },
  providerLogo: {
    width: 52,
    height: 52,
    borderRadius: 12,
    marginBottom: 7,
    backgroundColor: '#374151',
  },
  compactProviderLogo: {
    width: 38,
    height: 38,
    borderRadius: 9,
  },
  providerName: {
    color: '#e5e7eb',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  providerAttribution: {
    color: '#9ca3af',
    fontSize: 11,
    marginTop: 6,
  },
  justWatchLink: {
    color: '#60a5fa',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 6,
  },
  disabledButton: {
    backgroundColor: '#4b5563',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
});
