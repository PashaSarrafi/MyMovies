const TMDB_API_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/w500';

export type TmdbMovie = {
  id: number;
  title: string;
  overview: string;
  release_date: string;
  vote_average: number;
  vote_count?: number;
  popularity?: number;
  adult?: boolean;
  poster_path: string | null;
  genre_ids?: number[];
};

export type WatchProvider = {
  providerId: number;
  name: string;
  logoUrl: string | null;
};

export type MovieWatchProviders = {
  region: string;
  flatrate: WatchProvider[];
  rent: WatchProvider[];
  buy: WatchProvider[];
  link: string | null;
};

export type CountItem = {
  name: string;
  count: number;
};

type FetchRecommendedMoviesParams = {
  apiKey: string;
  genreIds: number[];
  age?: number | null;
  watchedMovies?: RecommendationSeedMovie[];
  savedMovieIds: Array<string | number>;
  notInterestedIds?: number[];
  currentRecommendationIds?: Array<string | number>;
  seenRecommendationIds?: Array<string | number>;
  shouldShuffle?: boolean;
  limit?: number;
};

export type RecommendationSeedMovie = {
  id: string;
  title: string;
  genre: string;
  year: string;
  userRating: number | null;
  highlights: string[];
};

type RecommendationSource = {
  movies: TmdbMovie[];
  baseScore: number;
};

type RankedRecommendation = {
  movie: TmdbMovie;
  score: number;
};

type SearchMoviesOrGenreParams = {
  apiKey: string;
  query: string;
  limit?: number;
};

type SearchMoviesOrGenreResult = {
  movies: TmdbMovie[];
  searchType: 'title' | 'genre';
  label: string;
};

export const GENRE_ID_TO_NAME: Record<number, string> = {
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

export const GENRE_NAME_TO_ID: Record<string, number> = {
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

const GENRE_SEARCH_ALIASES: Record<string, number> = {
  action: 28,
  adventure: 12,
  animation: 16,
  animated: 16,
  comedy: 35,
  funny: 35,
  crime: 80,
  documentary: 99,
  documentaries: 99,
  drama: 18,
  family: 10751,
  fantasy: 14,
  history: 36,
  historical: 36,
  horror: 27,
  scary: 27,
  music: 10402,
  mystery: 9648,
  romance: 10749,
  romantic: 10749,
  'sci fi': 878,
  scifi: 878,
  'science fiction': 878,
  thriller: 53,
  suspense: 53,
  war: 10752,
  western: 37,
};

const HIGHLIGHT_TO_GENRE_IDS: Record<string, number[]> = {
  'Great Acting': [18],
  'Strong Story': [18, 9648],
  Funny: [35],
  Emotional: [18, 10749],
  Suspenseful: [53, 9648],
  Dark: [53, 80, 27],
  'Beautiful Visuals': [12, 14, 16, 878],
  'Great Soundtrack': [10402],
  'Mind-Bending': [9648, 878, 53],
  'Fast-Paced': [28, 12],
  'Slow Burn': [18, 53],
  Creative: [14, 16, 878],
  'Character-Driven': [18],
  'Comfort Movie': [35, 10751, 10749],
};

export function getPosterUrl(posterPath?: string | null) {
  if (!posterPath) return null;

  return `${TMDB_IMAGE_BASE_URL}${posterPath}`;
}

function normalizeWatchProviders(providers: unknown): WatchProvider[] {
  if (!Array.isArray(providers)) return [];

  const uniqueProviders = new Map<number, WatchProvider>();
  providers.forEach((provider: {
    provider_id?: number;
    provider_name?: string;
    logo_path?: string | null;
  }) => {
    if (typeof provider.provider_id !== 'number' || !provider.provider_name) return;
    uniqueProviders.set(provider.provider_id, {
      providerId: provider.provider_id,
      name: provider.provider_name,
      logoUrl: provider.logo_path
        ? `https://image.tmdb.org/t/p/w92${provider.logo_path}`
        : null,
    });
  });

  return Array.from(uniqueProviders.values());
}

export async function fetchMovieWatchProviders(
  movieId: number,
  region = 'US'
): Promise<MovieWatchProviders> {
  const apiKey = process.env.EXPO_PUBLIC_TMDB_API_KEY?.trim();
  if (!apiKey) throw new Error('TMDb API key not found.');

  const response = await fetch(
    `${TMDB_API_BASE_URL}/movie/${Number(movieId)}/watch/providers?api_key=${apiKey}`
  );
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.status_message || 'TMDb watch providers request failed.');
  }

  const results = (data.results ?? {}) as Record<string, Record<string, unknown>>;
  const requestedRegion = region.toUpperCase();
  const candidates = [
    requestedRegion,
    ...(requestedRegion === 'US' ? [] : ['US']),
    ...Object.keys(results).filter((key) => key !== requestedRegion && key !== 'US'),
  ];
  const selectedRegion = candidates.find((key) => {
    const result = results[key];
    return result && ['flatrate', 'rent', 'buy'].some(
      (category) => Array.isArray(result[category]) && (result[category] as unknown[]).length > 0
    );
  }) ?? candidates.find((key) => results[key]);
  const regionalResult = selectedRegion ? results[selectedRegion] : undefined;

  if (!regionalResult || !selectedRegion) {
    return { region: requestedRegion, flatrate: [], rent: [], buy: [], link: null };
  }

  return {
    region: selectedRegion,
    flatrate: normalizeWatchProviders(regionalResult.flatrate),
    rent: normalizeWatchProviders(regionalResult.rent),
    buy: normalizeWatchProviders(regionalResult.buy),
    link: typeof regionalResult.link === 'string' ? regionalResult.link : null,
  };
}

export function getMovieYear(movie: TmdbMovie) {
  return movie.release_date ? movie.release_date.slice(0, 4) : 'Unknown';
}

export function getMovieRating(movie: TmdbMovie) {
  return typeof movie.vote_average === 'number'
    ? movie.vote_average.toFixed(1)
    : 'N/A';
}

export function getGenreNames(genreIds?: number[], limit = 2) {
  if (!genreIds || genreIds.length === 0) {
    return 'Unknown Genre';
  }

  const genreNames = genreIds
    .map((id) => GENRE_ID_TO_NAME[id])
    .filter(Boolean)
    .slice(0, limit);

  if (genreNames.length === 0) {
    return 'Unknown Genre';
  }

  return genreNames.join(', ');
}

export function splitGenres(genreText: string) {
  if (!genreText || genreText === 'Movie' || genreText === 'Unknown Genre') {
    return [];
  }

  return genreText.split(',').map((genre) => genre.trim());
}

export function countItems(items: string[]) {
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

export function getGenreIdsFromCounts(items: CountItem[], limit = 2) {
  return items
    .map((item) => GENRE_NAME_TO_ID[item.name])
    .filter((id): id is number => typeof id === 'number')
    .slice(0, limit);
}

export function shuffleMovies<T>(movies: T[]) {
  const shuffled = [...movies];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }

  return shuffled;
}

export function normalizeGenreSearch(text: string) {
  return text
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function getGenreIdFromSearch(query: string) {
  const normalizedQuery = normalizeGenreSearch(query);

  return GENRE_SEARCH_ALIASES[normalizedQuery] ?? null;
}

function getRandomPages(amount: number, maxPage: number, minimumPage = 1) {
  const pages = new Set<number>();

  while (pages.size < amount) {
    pages.add(
      Math.floor(Math.random() * (maxPage - minimumPage + 1)) + minimumPage
    );
  }

  return Array.from(pages);
}

async function fetchTmdbMovieList(url: string) {
  const response = await fetch(url);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.status_message || 'TMDb request failed.');
  }

  return (data.results ?? []) as TmdbMovie[];
}

function getAgeCertificationQuery(age?: number | null) {
  return age != null && age < 18
    ? '&certification_country=US&certification.lte=PG-13'
    : '';
}

function getHighlightGenreWeights(watchedMovies: RecommendationSeedMovie[]) {
  const weights = new Map<number, number>();

  watchedMovies.forEach((movie) => {
    const ratingWeight = movie.userRating == null ? 1 : movie.userRating / 5;

    movie.highlights.forEach((highlight) => {
      HIGHLIGHT_TO_GENRE_IDS[highlight]?.forEach((genreId) => {
        weights.set(genreId, (weights.get(genreId) ?? 0) + ratingWeight);
      });
    });
  });

  return weights;
}

function getRatingGenreWeights(watchedMovies: RecommendationSeedMovie[]) {
  const weights = new Map<number, number>();

  watchedMovies.forEach((movie) => {
    if (movie.userRating == null) return;

    const ratingWeight = (movie.userRating - 5.5) * 0.45;

    splitGenres(movie.genre).forEach((genreName) => {
      const genreId = GENRE_NAME_TO_ID[genreName];

      if (genreId != null) {
        weights.set(genreId, (weights.get(genreId) ?? 0) + ratingWeight);
      }
    });
  });

  return weights;
}

function rankRecommendationCandidates(
  sources: RecommendationSource[],
  genreIds: number[],
  highlightGenreWeights: Map<number, number>,
  ratingGenreWeights: Map<number, number>,
  shouldShuffle: boolean
) {
  const candidates = new Map<number, RankedRecommendation>();
  const preferredGenreIds = new Set(genreIds);

  sources.forEach(({ movies, baseScore }) => {
    movies.forEach((movie) => {
      if (movie.adult) return;

      const genreScore = (movie.genre_ids ?? []).reduce((score, genreId) => {
        const preferenceScore = preferredGenreIds.has(genreId) ? 2.5 : 0;
        const highlightScore = Math.min(
          (highlightGenreWeights.get(genreId) ?? 0) * 0.35,
          2.5
        );
        const ratingScore = Math.max(
          Math.min(ratingGenreWeights.get(genreId) ?? 0, 3),
          -3
        );

        return score + preferenceScore + highlightScore + ratingScore;
      }, 0);

      const qualityScore = Math.min(movie.vote_average ?? 0, 10) * 0.18;
      const popularityScore = Math.min(movie.popularity ?? 0, 100) * 0.01;
      const shuffleScore = shouldShuffle ? Math.random() * 4 : 0;
      const score =
        baseScore + genreScore + qualityScore + popularityScore + shuffleScore;

      const currentCandidate = candidates.get(movie.id);

      if (currentCandidate) {
        currentCandidate.score += baseScore * 0.65;
      } else {
        candidates.set(movie.id, { movie, score });
      }
    });
  });

  return Array.from(candidates.values()).sort((a, b) => b.score - a.score);
}

function selectRecommendations(
  rankedCandidates: RankedRecommendation[],
  savedMovieIds: Set<number>,
  currentRecommendationIds: Set<number>,
  seenRecommendationIds: Set<number>,
  notInterestedIds: Set<number>,
  limit: number
) {
  const eligible = rankedCandidates.filter(({ movie }) =>
    !savedMovieIds.has(Number(movie.id)) && !notInterestedIds.has(Number(movie.id))
  );
  const fresh = eligible.filter(
    ({ movie }) =>
      !currentRecommendationIds.has(Number(movie.id)) &&
      !seenRecommendationIds.has(Number(movie.id))
  );
  const repeatable = eligible.filter(
    ({ movie }) =>
      !currentRecommendationIds.has(Number(movie.id)) &&
      seenRecommendationIds.has(Number(movie.id))
  );
  return [...fresh, ...repeatable].slice(0, limit).map(({ movie }) => movie);
}

export async function fetchNewMovies(apiKey: string, limit = 10) {
  const movies = await fetchTmdbMovieList(
    `${TMDB_API_BASE_URL}/movie/now_playing?api_key=${apiKey}&language=en-US&page=1`
  );

  return movies.slice(0, limit);
}

export async function fetchMovieDetails(apiKey: string, movieId: number) {
  const response = await fetch(
    `${TMDB_API_BASE_URL}/movie/${Number(movieId)}?api_key=${apiKey}&language=en-US`
  );
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.status_message || 'TMDb movie request failed.');
  }

  return {
    id: Number(data.id),
    title: data.title ?? `Movie #${movieId}`,
    overview: data.overview ?? '',
    release_date: data.release_date ?? '',
    vote_average: data.vote_average ?? 0,
    vote_count: data.vote_count,
    popularity: data.popularity,
    adult: data.adult,
    poster_path: data.poster_path ?? null,
    genre_ids: Array.isArray(data.genres)
      ? data.genres.map((genre: { id: number }) => genre.id)
      : [],
  } as TmdbMovie;
}

export async function fetchRecommendedMovies({
  apiKey,
  genreIds,
  age = null,
  watchedMovies = [],
  savedMovieIds,
  notInterestedIds = [],
  currentRecommendationIds = [],
  seenRecommendationIds = [],
  shouldShuffle = false,
  limit = 10,
}: FetchRecommendedMoviesParams) {
  if (genreIds.length === 0 && watchedMovies.length === 0) {
    return [];
  }

  const savedMovieIdSet = new Set(savedMovieIds.map(Number));
  const currentRecommendationIdSet = new Set(currentRecommendationIds.map(Number));
  const seenRecommendationIdSet = new Set(seenRecommendationIds.map(Number));
  const notInterestedIdSet = new Set(notInterestedIds.map(Number));
  const ageCertificationQuery = getAgeCertificationQuery(age);
  const highlightGenreWeights = getHighlightGenreWeights(watchedMovies);
  const ratingGenreWeights = getRatingGenreWeights(watchedMovies);
  const highlightGenreIds = Array.from(highlightGenreWeights.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([genreId]) => genreId)
    .slice(0, 3);
  const discoveryGenreIds = Array.from(
    new Set([...genreIds, ...highlightGenreIds])
  ).slice(0, 5);
  const recommendationRequests: Promise<RecommendationSource>[] = [];

  if (discoveryGenreIds.length > 0) {
    const genreQuery = discoveryGenreIds.join('|');
    const pagesToFetch = shouldShuffle
      ? shuffleMovies(Array.from({ length: 8 }, (_, index) => index + 1))
      : [1, 2];

    pagesToFetch.forEach((page) => {
      recommendationRequests.push(
        fetchTmdbMovieList(
          `${TMDB_API_BASE_URL}/discover/movie?api_key=${apiKey}&sort_by=popularity.desc&vote_count.gte=75&vote_average.gte=5.5&include_adult=false&with_genres=${genreQuery}&page=${page}${ageCertificationQuery}`
        ).then((movies) => ({ movies, baseScore: 5 }))
      );
    });

    const seedGenreIds = shouldShuffle
      ? shuffleMovies(discoveryGenreIds).slice(0, Math.min(4, discoveryGenreIds.length))
      : genreIds.slice(0, 2);
    seedGenreIds.forEach((genreId) => {
      const page = shouldShuffle ? getRandomPages(1, 8)[0] : 1;
      recommendationRequests.push(
        fetchTmdbMovieList(
          `${TMDB_API_BASE_URL}/discover/movie?api_key=${apiKey}&sort_by=vote_average.desc&vote_count.gte=150&include_adult=false&with_genres=${genreId}&page=${page}${ageCertificationQuery}`
        ).then((movies) => ({ movies, baseScore: 4 }))
      );
    });
  }

  // A user's highly rated movies are stronger signals than a broad genre.
  // Certification cannot be applied to this endpoint, so minors stay on the
  // certification-filtered discovery path above.
  if (age == null || age >= 18) {
    const ratedSeeds = shuffleMovies([...watchedMovies]
      .filter((movie) => movie.userRating == null || movie.userRating >= 7)
      .sort((a, b) => (b.userRating ?? 6) - (a.userRating ?? 6))
    ).slice(0, shouldShuffle ? 5 : 3);

    ratedSeeds.forEach((movie) => {
      const ratingBoost = movie.userRating == null ? 0 : movie.userRating * 0.35;

      recommendationRequests.push(
        fetchTmdbMovieList(
          `${TMDB_API_BASE_URL}/movie/${movie.id}/recommendations?api_key=${apiKey}&language=en-US&page=${shouldShuffle ? getRandomPages(1, 8)[0] : 1}`
        ).then((movies) => ({ movies, baseScore: 8 + ratingBoost }))
      );
    });
  }

  // A broad, quality-controlled source guarantees useful candidates when a
  // taste signal is new, niche, or absent from TMDb's recommendation graph.
  const backupPages = shouldShuffle
    ? shuffleMovies(Array.from({ length: 8 }, (_, index) => index + 1))
    : [1, 2];

  backupPages.forEach((page) => {
    recommendationRequests.push(
      fetchTmdbMovieList(
        `${TMDB_API_BASE_URL}/discover/movie?api_key=${apiKey}&sort_by=popularity.desc&vote_count.gte=250&vote_average.gte=6&include_adult=false&page=${page}${ageCertificationQuery}`
      ).then((movies) => ({ movies, baseScore: 1 }))
    );
  });

  const settledSources = await Promise.allSettled(recommendationRequests);
  const successfulSources = settledSources
    .filter(
      (result): result is PromiseFulfilledResult<RecommendationSource> =>
        result.status === 'fulfilled'
    )
    .map((result) => result.value);

  if (successfulSources.length === 0) {
    throw new Error('All TMDb recommendation sources failed.');
  }

  const rankedCandidates = rankRecommendationCandidates(
    successfulSources,
    genreIds,
    highlightGenreWeights,
    ratingGenreWeights,
    shouldShuffle
  );

  const shuffledCandidates = shouldShuffle
    ? shuffleMovies(rankedCandidates)
    : rankedCandidates;

  return selectRecommendations(
    shuffledCandidates,
    savedMovieIdSet,
    currentRecommendationIdSet,
    seenRecommendationIdSet,
    notInterestedIdSet,
    limit
  );
}

export async function searchMoviesByTitle(
  apiKey: string,
  query: string,
  limit = 20
) {
  const encodedQuery = encodeURIComponent(query.trim());

  const movies = await fetchTmdbMovieList(
    `${TMDB_API_BASE_URL}/search/movie?api_key=${apiKey}&query=${encodedQuery}&include_adult=false&language=en-US&page=1`
  );

  return movies.slice(0, limit);
}

export async function discoverMoviesByGenre(
  apiKey: string,
  genreId: number,
  limit = 20
) {
  const movies = await fetchTmdbMovieList(
    `${TMDB_API_BASE_URL}/discover/movie?api_key=${apiKey}&sort_by=popularity.desc&vote_count.gte=100&vote_average.gte=5.5&include_adult=false&with_genres=${genreId}&page=1`
  );

  return movies.slice(0, limit);
}

export async function searchMoviesOrGenre({
  apiKey,
  query,
  limit = 20,
}: SearchMoviesOrGenreParams): Promise<SearchMoviesOrGenreResult> {
  const trimmedQuery = query.trim();

  if (!trimmedQuery) {
    return {
      movies: [],
      searchType: 'title',
      label: '',
    };
  }

  const genreId = getGenreIdFromSearch(trimmedQuery);

  if (genreId != null) {
    const movies = await discoverMoviesByGenre(apiKey, genreId, limit);

    return {
      movies,
      searchType: 'genre',
      label: GENRE_ID_TO_NAME[genreId] ?? trimmedQuery,
    };
  }

  const movies = await searchMoviesByTitle(apiKey, trimmedQuery, limit);

  return {
    movies,
    searchType: 'title',
    label: trimmedQuery,
  };
}
