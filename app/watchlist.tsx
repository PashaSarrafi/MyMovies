import { Ionicons } from '@expo/vector-icons';
import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useWatchlistStore } from '../src/context/watchlist-store';
import {
  fetchMovieDetails,
  getGenreNames,
  getMovieRating,
  getMovieYear,
} from '../src/lib/tmdb';

const HIGHLIGHT_OPTIONS = [
  'Great Acting',
  'Strong Story',
  'Funny',
  'Emotional',
  'Suspenseful',
  'Dark',
  'Beautiful Visuals',
  'Great Soundtrack',
  'Mind-Bending',
  'Rewatchable',
  'Fast-Paced',
  'Slow Burn',
  'Creative',
  'Great Ending',
  'Character-Driven',
  'Comfort Movie',
];

const RATING_DESCRIPTIONS: Record<number, string> = {
  1: 'Insulting — genuinely painful to watch.',
  2: 'Awful — almost nothing worked.',
  3: 'Bad — mostly disappointing.',
  4: 'Weak — had a few moments, but not enough.',
  5: 'Average — not terrible, not memorable.',
  6: 'Solid — decent, but not special.',
  7: 'Good — enjoyable and worth watching.',
  8: 'Great — strongly liked it.',
  9: 'Amazing — one of the best.',
  10: 'Perfect — basically flawless to me.',
};

type MovieItem = {
  id: string;
  title: string;
  year: string;
  genre: string;
  rating: string;
  description: string;
  status: 'watchlist' | 'watched';
  userRating: number | null;
  posterPath?: string | null;
  highlights: string[];
};

type SortOption = 'default' | 'ratingHigh' | 'ratingLow' | 'alphabetical';
type LibraryTab = 'watched' | 'planned' | 'notInterested';

export default function WatchlistScreen() {
  const {
    watchlist,
    notInterestedIds,
    notInterestedMovies,
    isLoaded,
    removeMovie,
    markAsWatched,
    moveToWatchlist,
    setUserRating,
    clearUserRating,
    toggleMovieHighlight,
    clearMovieHighlights,
    unmarkNotInterested,
    hydrateNotInterestedMovies,
  } = useWatchlistStore();

  const params = useLocalSearchParams();

  const expandMovieIdParam = Array.isArray(params.expandMovieId)
    ? params.expandMovieId[0]
    : params.expandMovieId;

  const [expandedMovieId, setExpandedMovieId] = useState<string | null>(null);
  const [reviewFocusId, setReviewFocusId] = useState<string | null>(null);
  const [sortOption, setSortOption] = useState<SortOption>('default');
  const [activeTab, setActiveTab] = useState<LibraryTab>('watched');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!isLoaded) return;
    const legacyIds = notInterestedIds.filter(
      (id) => !notInterestedMovies.some((movie) => Number(movie.id) === Number(id))
    );
    const apiKey = process.env.EXPO_PUBLIC_TMDB_API_KEY?.trim();
    if (!apiKey || legacyIds.length === 0) return;
    let cancelled = false;

    Promise.allSettled(legacyIds.map(async (id) => {
      const details = await fetchMovieDetails(apiKey, id);
      return {
        id: Number(id),
        title: details.title,
        year: getMovieYear(details),
        genre: getGenreNames(details.genre_ids, 3),
        rating: getMovieRating(details),
        description: details.overview || 'No description available.',
        posterPath: details.poster_path,
      };
    })).then((results) => {
      if (cancelled) return;
      hydrateNotInterestedMovies(
        results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : [])
      );
    });

    return () => { cancelled = true; };
  }, [isLoaded, notInterestedIds, notInterestedMovies, hydrateNotInterestedMovies]);

  useEffect(() => {
    if (typeof expandMovieIdParam === 'string' && expandMovieIdParam.length > 0) {
      setExpandedMovieId(expandMovieIdParam);
      setReviewFocusId(expandMovieIdParam);
    }
  }, [expandMovieIdParam]);

  const plannedMovies = watchlist.filter((movie) => movie.status === 'watchlist');
  const watchedMovies = watchlist.filter((movie) => movie.status === 'watched');
  const normalizedQuery = searchQuery.trim().toLocaleLowerCase();
  const matchesSearch = (title: string) =>
    title.toLocaleLowerCase().includes(normalizedQuery);
  const filteredPlannedMovies = plannedMovies.filter((movie) => matchesSearch(movie.title));
  const filteredWatchedMovies = watchedMovies.filter((movie) => matchesSearch(movie.title));
  const notInterestedMovieById = new Map(
    notInterestedMovies.map((movie) => [Number(movie.id), movie])
  );
  const dismissedMovies = notInterestedIds.map((id) =>
    notInterestedMovieById.get(Number(id)) ?? {
      id: Number(id), title: `Movie #${id}`, year: 'Loading…', genre: 'Unknown Genre',
      rating: 'N/A', description: 'Movie details are being loaded.', posterPath: null,
    }
  ).filter((movie) => matchesSearch(movie.title));

  const reviewFocusMovie =
    reviewFocusId == null
      ? null
      : watchedMovies.find((movie) => Number(movie.id) === Number(reviewFocusId)) ?? null;

  function sortWatchedMovies(movies: MovieItem[]) {
    const moviesCopy = [...movies];

    if (sortOption === 'ratingHigh') {
      return moviesCopy.sort((a, b) => {
        const ratingA = a.userRating ?? -1;
        const ratingB = b.userRating ?? -1;

        if (ratingB !== ratingA) {
          return ratingB - ratingA;
        }

        return a.title.localeCompare(b.title);
      });
    }

    if (sortOption === 'ratingLow') {
      return moviesCopy.sort((a, b) => {
        const ratingA = a.userRating ?? 999;
        const ratingB = b.userRating ?? 999;

        if (ratingA !== ratingB) {
          return ratingA - ratingB;
        }

        return a.title.localeCompare(b.title);
      });
    }

    if (sortOption === 'alphabetical') {
      return moviesCopy.sort((a, b) => a.title.localeCompare(b.title));
    }

    return moviesCopy;
  }

  function handleRemove(id: string, title: string) {
    Alert.alert('Remove Movie', `Remove ${title} from your list?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          removeMovie(id);

          if (Number(reviewFocusId) === Number(id)) {
            setReviewFocusId(null);
          }

          if (Number(expandedMovieId) === Number(id)) {
            setExpandedMovieId(null);
          }
        },
      },
    ]);
  }

  function toggleExpandedMovie(id: string) {
    setExpandedMovieId((currentId) =>
      Number(currentId) === Number(id) ? null : id
    );
  }

  function dismissReviewNow() {
    setReviewFocusId(null);
    setExpandedMovieId(null);
  }

  function renderPoster(posterPath?: string | null) {
    const posterUrl = posterPath
      ? `https://image.tmdb.org/t/p/w500${posterPath}`
      : null;

    if (!posterUrl) {
      return (
        <View style={styles.posterPlaceholder}>
          <Text style={styles.posterPlaceholderText}>No Poster</Text>
        </View>
      );
    }

    return <Image source={{ uri: posterUrl }} style={styles.poster} />;
  }

  function renderHighlightSummary(highlights: string[]) {
    if (highlights.length === 0) {
      return <Text style={styles.noHighlightsText}>No highlights selected yet</Text>;
    }

    return (
      <View style={styles.selectedHighlightRow}>
        {highlights.slice(0, 3).map((highlight) => (
          <View key={highlight} style={styles.smallHighlightChip}>
            <Text style={styles.smallHighlightText}>{highlight}</Text>
          </View>
        ))}

        {highlights.length > 3 && (
          <View style={styles.smallHighlightChip}>
            <Text style={styles.smallHighlightText}>+{highlights.length - 3}</Text>
          </View>
        )}
      </View>
    );
  }

  function renderSortButton(label: string, value: SortOption) {
    const isSelected = sortOption === value;

    return (
      <Pressable
        style={[styles.sortButton, isSelected && styles.selectedSortButton]}
        onPress={() => setSortOption(value)}
      >
        <Text
          style={[
            styles.sortButtonText,
            isSelected && styles.selectedSortButtonText,
          ]}
        >
          {label}
        </Text>
      </Pressable>
    );
  }

  function renderDetailsLink(item: MovieItem) {
    return (
      <Link
        href={{
          pathname: '/movie/[id]',
          params: {
            id: item.id,
            title: item.title,
            year: item.year,
            genre: item.genre,
            rating: item.rating,
            description: item.description,
            posterPath: item.posterPath ?? '',
          },
        }}
        asChild
      >
        <Pressable style={styles.detailsLinkButton}>
          <Text style={styles.detailsLinkText}>Movie details & streaming</Text>
        </Pressable>
      </Link>
    );
  }

  function renderWatchedMovieCard(item: MovieItem, forceExpanded = false) {
    const selectedHighlights = item.highlights ?? [];
    const isExpanded = forceExpanded || Number(expandedMovieId) === Number(item.id);

    return (
      <View key={item.id} style={styles.card}>
        <Pressable onPress={() => toggleExpandedMovie(item.id)}>
          <View style={styles.cardTop}>
            {renderPoster(item.posterPath)}

            <View style={styles.cardText}>
              <Text style={styles.movieTitle}>{item.title}</Text>
              <Text style={styles.movieInfo}>
                {item.year} • {item.genre} • {item.rating}/10
              </Text>

              <Text style={styles.userRatingText}>
                Your Rating:{' '}
                {item.userRating == null ? 'Not rated yet' : `${item.userRating}/10`}
              </Text>

              {item.userRating != null && (
                <Text style={styles.ratingDescriptionText}>
                  {RATING_DESCRIPTIONS[item.userRating]}
                </Text>
              )}

              {renderHighlightSummary(selectedHighlights)}

              <Text style={styles.expandText}>
                {isExpanded ? 'Tap to hide review' : 'Tap to view review'}
              </Text>
            </View>
          </View>
        </Pressable>

        {renderDetailsLink(item)}

        {isExpanded && (
          <View style={styles.expandedContent}>
            <Text style={styles.reviewSectionTitle}>Your Rating</Text>

            <View style={styles.ratingGrid}>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((number) => (
                <Pressable
                  key={number}
                  style={[
                    styles.ratingButton,
                    item.userRating === number && styles.selectedRatingButton,
                  ]}
                  onPress={() => setUserRating(item.id, number)}
                >
                  <Text style={styles.ratingButtonText}>{number}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.ratingGuideText}>
              {item.userRating == null
                ? 'Pick a rating to see what it means.'
                : RATING_DESCRIPTIONS[item.userRating]}
            </Text>

            <Pressable
              style={styles.clearButton}
              onPress={() => clearUserRating(item.id)}
            >
              <Text style={styles.clearButtonText}>Clear Rating</Text>
            </Pressable>

            <Text style={styles.highlightTitle}>Highlights</Text>
            <Text style={styles.highlightSubtitle}>
              Pick what stood out about this movie.
            </Text>

            <View style={styles.highlightGrid}>
              {HIGHLIGHT_OPTIONS.map((highlight) => {
                const isSelected = selectedHighlights.includes(highlight);

                return (
                  <Pressable
                    key={highlight}
                    style={[
                      styles.highlightButton,
                      isSelected && styles.selectedHighlightButton,
                    ]}
                    onPress={() => toggleMovieHighlight(item.id, highlight)}
                  >
                    <Text
                      style={[
                        styles.highlightButtonText,
                        isSelected && styles.selectedHighlightButtonText,
                      ]}
                    >
                      {highlight}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {selectedHighlights.length > 0 && (
              <Pressable
                style={styles.clearHighlightsButton}
                onPress={() => clearMovieHighlights(item.id)}
              >
                <Text style={styles.clearHighlightsButtonText}>
                  Clear Highlights
                </Text>
              </Pressable>
            )}

            <Pressable
              style={styles.secondaryButton}
              onPress={() => {
                moveToWatchlist(item.id);

                if (Number(reviewFocusId) === Number(item.id)) {
                  setReviewFocusId(null);
                }

                if (Number(expandedMovieId) === Number(item.id)) {
                  setExpandedMovieId(null);
                }
              }}
            >
              <Text style={styles.secondaryButtonText}>
                Move Back to Plan to Watch
              </Text>
            </Pressable>

            <Pressable
              style={styles.removeButton}
              onPress={() => handleRemove(item.id, item.title)}
            >
              <Text style={styles.removeButtonText}>Remove</Text>
            </Pressable>
          </View>
        )}
      </View>
    );
  }

  function renderLibraryTab(tab: LibraryTab, label: string, count: number) {
    const selected = activeTab === tab;
    return (
      <Pressable
        key={tab}
        accessibilityRole="tab"
        accessibilityState={{ selected }}
        style={[styles.segment, selected && styles.selectedSegment]}
        onPress={() => setActiveTab(tab)}
      >
        <Text style={[styles.segmentText, selected && styles.selectedSegmentText]}>
          {label} <Text style={styles.segmentCount}>{count}</Text>
        </Text>
      </Pressable>
    );
  }

  function renderDismissedMovie(item: (typeof dismissedMovies)[number]) {
    const movieParams = {
      id: String(item.id), title: item.title, year: item.year, genre: item.genre,
      rating: item.rating, description: item.description,
      posterPath: item.posterPath ?? '',
    };
    return (
      <View key={item.id} style={styles.card}>
        <Link href={{ pathname: '/movie/[id]', params: movieParams }} asChild>
          <Pressable style={styles.cardTop}>
            {renderPoster(item.posterPath)}
            <View style={styles.cardText}>
              <Text style={styles.movieTitle}>{item.title}</Text>
              <Text style={styles.movieInfo}>{item.year} • {item.genre} • {item.rating}/10</Text>
              <Text numberOfLines={3} style={styles.expandText}>Tap to view movie</Text>
            </View>
          </Pressable>
        </Link>
        <Pressable style={styles.removeButton} onPress={() => unmarkNotInterested(item.id)}>
          <Text style={styles.removeButtonText}>Remove from Not Interested</Text>
        </Pressable>
      </View>
    );
  }

  if (!isLoaded) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading your movies...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>My Movies</Text>
      <Text style={styles.count}>
        {watchlist.length} movie{watchlist.length !== 1 ? 's' : ''} total
      </Text>

      <View style={styles.searchBox}>
        <Ionicons name="search" size={19} color="#9ca3af" />
        <TextInput
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search this list by title"
          placeholderTextColor="#6b7280"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        {searchQuery.length > 0 && (
          <Pressable accessibilityLabel="Clear search" onPress={() => setSearchQuery('')}>
            <Text style={styles.clearSearch}>×</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.segmentRow}>
        {renderLibraryTab('watched', 'Watched', watchedMovies.length)}
        {renderLibraryTab('planned', 'Plan to Watch', plannedMovies.length)}
        {renderLibraryTab('notInterested', 'Not Interested', notInterestedIds.length)}
      </View>

      {activeTab === 'watched' && reviewFocusMovie && matchesSearch(reviewFocusMovie.title) && (
        <>
          <View style={styles.reviewNowHeader}>
            <Text style={styles.reviewNowTitle}>Review Now</Text>

            <Pressable onPress={dismissReviewNow}>
              <Text style={styles.dismissText}>Dismiss</Text>
            </Pressable>
          </View>

          <Text style={styles.reviewNowSubtitle}>
            Finish rating and highlighting the movie you just opened.
          </Text>

          {renderWatchedMovieCard(reviewFocusMovie, true)}
        </>
      )}

      {activeTab === 'planned' && <Text style={styles.sectionTitle}>Plan to Watch</Text>}
      {activeTab === 'planned' && filteredPlannedMovies.length === 0 ? (
        <Text style={styles.emptyText}>No movies in your plan-to-watch list.</Text>
      ) : activeTab === 'planned' ? (
        filteredPlannedMovies.map((item) => (
          <View key={item.id} style={styles.card}>
            <View style={styles.cardTop}>
              {renderPoster(item.posterPath)}

              <View style={styles.cardText}>
                <Text style={styles.movieTitle}>{item.title}</Text>
                <Text style={styles.movieInfo}>
                  {item.year} • {item.genre} • {item.rating}/10
                </Text>
              </View>
            </View>

            {renderDetailsLink(item)}

            <Pressable
              style={styles.primaryButton}
              onPress={() => {
                markAsWatched(item.id);
                setReviewFocusId(item.id);
                setExpandedMovieId(item.id);
              }}
            >
              <Text style={styles.primaryButtonText}>Move to Watched & Review</Text>
            </Pressable>

            <Pressable
              style={styles.removeButton}
              onPress={() => handleRemove(item.id, item.title)}
            >
              <Text style={styles.removeButtonText}>Remove</Text>
            </Pressable>
          </View>
        ))
      ) : null}

      {activeTab === 'watched' && <View style={styles.watchedHeader}>
        <Text style={styles.sectionTitle}>Watched</Text>
      </View>}

      {activeTab === 'watched' && <View style={styles.sortContainer}>
        {renderSortButton('Default', 'default')}
        {renderSortButton('Rating High', 'ratingHigh')}
        {renderSortButton('Rating Low', 'ratingLow')}
        {renderSortButton('A-Z', 'alphabetical')}
      </View>}

      {activeTab === 'watched' && filteredWatchedMovies.length === 0 ? (
        <Text style={styles.emptyText}>
          {reviewFocusMovie ? 'No other watched movies yet.' : 'No watched movies yet.'}
        </Text>
      ) : activeTab === 'watched' ? (
        sortWatchedMovies(filteredWatchedMovies.filter((item) => Number(item.id) !== Number(reviewFocusMovie?.id)))
          .map((item) => renderWatchedMovieCard(item))
      ) : null}

      {activeTab === 'notInterested' && (dismissedMovies.length === 0 ? (
        <Text style={styles.emptyText}>No movies marked not interested.</Text>
      ) : dismissedMovies.map(renderDismissedMovie))}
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
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 6,
  },
  count: {
    color: '#9ca3af',
    fontSize: 14,
    marginBottom: 20,
  },
  searchBox: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1f2937',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    color: '#ffffff',
    fontSize: 15,
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  clearSearch: {
    color: '#d1d5db',
    fontSize: 27,
    lineHeight: 30,
    paddingHorizontal: 4,
  },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: '#1f2937',
    borderRadius: 12,
    padding: 4,
    marginBottom: 18,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 42,
    borderRadius: 9,
    paddingHorizontal: 4,
  },
  selectedSegment: {
    backgroundColor: '#2563eb',
  },
  segmentText: {
    color: '#9ca3af',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  selectedSegmentText: {
    color: '#ffffff',
  },
  segmentCount: {
    color: '#d1d5db',
    fontWeight: '800',
  },
  reviewNowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  reviewNowTitle: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '800',
  },
  dismissText: {
    color: '#60a5fa',
    fontSize: 14,
    fontWeight: '700',
  },
  reviewNowSubtitle: {
    color: '#9ca3af',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  sectionTitle: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 12,
    marginTop: 8,
  },
  watchedHeader: {
    marginTop: 8,
  },
  sortContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 12,
  },
  sortButton: {
    backgroundColor: '#374151',
    borderWidth: 1,
    borderColor: '#4b5563',
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginRight: 8,
    marginBottom: 8,
  },
  selectedSortButton: {
    backgroundColor: '#2563eb',
    borderColor: '#60a5fa',
  },
  sortButtonText: {
    color: '#d1d5db',
    fontSize: 13,
    fontWeight: '700',
  },
  selectedSortButtonText: {
    color: '#ffffff',
  },
  card: {
    backgroundColor: '#1f2937',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#374151',
    marginBottom: 12,
  },
  cardTop: {
    flexDirection: 'row',
  },
  detailsLinkButton: {
    alignSelf: 'flex-start',
    marginTop: 10,
    marginBottom: 4,
  },
  detailsLinkText: {
    color: '#60a5fa',
    fontSize: 13,
    fontWeight: '700',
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
  userRatingText: {
    color: '#fbbf24',
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 4,
  },
  ratingDescriptionText: {
    color: '#d1d5db',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 8,
  },
  ratingGuideText: {
    color: '#d1d5db',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  selectedHighlightRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 8,
  },
  smallHighlightChip: {
    backgroundColor: '#2563eb',
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 8,
    marginRight: 6,
    marginBottom: 6,
  },
  smallHighlightText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  noHighlightsText: {
    color: '#9ca3af',
    fontSize: 13,
    marginBottom: 8,
  },
  expandText: {
    color: '#60a5fa',
    fontSize: 13,
    fontWeight: '700',
  },
  expandedContent: {
    marginTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#374151',
    paddingTop: 16,
  },
  reviewSectionTitle: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 10,
  },
  ratingGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 10,
  },
  ratingButton: {
    width: 42,
    height: 42,
    backgroundColor: '#374151',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    marginBottom: 8,
  },
  selectedRatingButton: {
    backgroundColor: '#ca8a04',
  },
  ratingButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  clearButton: {
    backgroundColor: '#4b5563',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 16,
  },
  clearButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  highlightTitle: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 4,
  },
  highlightSubtitle: {
    color: '#9ca3af',
    fontSize: 13,
    marginBottom: 10,
  },
  highlightGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 10,
  },
  highlightButton: {
    backgroundColor: '#374151',
    borderWidth: 1,
    borderColor: '#4b5563',
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginRight: 8,
    marginBottom: 8,
  },
  selectedHighlightButton: {
    backgroundColor: '#2563eb',
    borderColor: '#60a5fa',
  },
  highlightButtonText: {
    color: '#d1d5db',
    fontSize: 13,
    fontWeight: '600',
  },
  selectedHighlightButtonText: {
    color: '#ffffff',
  },
  clearHighlightsButton: {
    backgroundColor: '#4b5563',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
  },
  clearHighlightsButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  primaryButton: {
    backgroundColor: '#166534',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
    marginTop: 12,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryButton: {
    backgroundColor: '#1d4ed8',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
  },
  secondaryButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  removeButton: {
    backgroundColor: '#7f1d1d',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  removeButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  emptyText: {
    color: '#9ca3af',
    fontSize: 16,
    marginBottom: 16,
  },
});
