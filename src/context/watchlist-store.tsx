import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  useCallback,
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

type MovieStatus = 'watchlist' | 'watched';

type Movie = {
  id: string;
  title: string;
  year: string;
  genre: string;
  rating: string;
  description: string;
  status: MovieStatus;
  userRating: number | null;
  posterPath?: string | null;
  highlights: string[];
};

type NewMovie = {
  id: string;
  title: string;
  year: string;
  genre: string;
  rating: string;
  description: string;
  posterPath?: string | null;
};

export type NotInterestedMovie = Omit<NewMovie, 'id'> & { id: number };

type WatchlistStoreType = {
  watchlist: Movie[];
  notInterestedIds: number[];
  notInterestedMovies: NotInterestedMovie[];
  isLoaded: boolean;
  addMovie: (movie: NewMovie) => void;
  addWatchedMovie: (movie: NewMovie) => void;
  removeMovie: (id: string) => void;
  markAsWatched: (id: string) => void;
  moveToWatchlist: (id: string) => void;
  setUserRating: (id: string, value: number) => void;
  clearUserRating: (id: string) => void;
  toggleMovieHighlight: (id: string, highlight: string) => void;
  clearMovieHighlights: (id: string) => void;
  markNotInterested: (movie: NotInterestedMovie | number) => void;
  unmarkNotInterested: (movieId: number) => void;
  hydrateNotInterestedMovies: (movies: NotInterestedMovie[]) => void;
};

const STORAGE_KEY = 'movie-list-watchlist';
const NOT_INTERESTED_STORAGE_KEY = 'movie-list-not-interested';

const WatchlistStore = createContext<WatchlistStoreType | null>(null);

export function WatchlistStoreProvider({
  children,
  userId,
}: {
  children: ReactNode;
  userId: string;
}) {
  const [watchlist, setWatchlist] = useState<Movie[]>([]);
  const [notInterestedIds, setNotInterestedIds] = useState<number[]>([]);
  const [notInterestedMovies, setNotInterestedMovies] = useState<NotInterestedMovie[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadedStorageKey, setLoadedStorageKey] = useState<string | null>(null);
  const writeQueue = useRef<Promise<void>>(Promise.resolve());
  const storageKey = `${STORAGE_KEY}:${userId}`;
  const notInterestedStorageKey = `${NOT_INTERESTED_STORAGE_KEY}:${userId}`;

  useEffect(() => {
    async function loadWatchlist() {
      setIsLoaded(false);
      setLoadedStorageKey(null);
      setWatchlist([]);
      setNotInterestedIds([]);
      setNotInterestedMovies([]);

      try {
        let [savedMovies, savedNotInterested] = await Promise.all([
          AsyncStorage.getItem(storageKey),
          AsyncStorage.getItem(notInterestedStorageKey),
        ]);

        // Migrate the original single-user library into the first account.
        if (!savedMovies) {
          savedMovies = await AsyncStorage.getItem(STORAGE_KEY);

          if (savedMovies) {
            await AsyncStorage.setItem(storageKey, savedMovies);
            await AsyncStorage.removeItem(STORAGE_KEY);
          }
        }

        if (savedMovies) {
          const parsedMovies = JSON.parse(savedMovies);

          const updatedMovies = parsedMovies.map((movie: Movie) => ({
            ...movie,
            highlights: movie.highlights ?? [],
          }));

          setWatchlist(updatedMovies);
        }

        if (savedNotInterested) {
          const parsedNotInterested: unknown = JSON.parse(savedNotInterested);
          const savedEntries = Array.isArray(parsedNotInterested)
            ? parsedNotInterested
            : typeof parsedNotInterested === 'object' && parsedNotInterested !== null
              ? (parsedNotInterested as { movies?: unknown[] }).movies ?? []
              : [];
          const savedSummaries = savedEntries.filter(
            (entry): entry is NotInterestedMovie =>
              typeof entry === 'object' && entry !== null &&
              Number.isFinite(Number((entry as { id?: unknown }).id)) &&
              typeof (entry as { title?: unknown }).title === 'string'
          ).map((movie) => ({ ...movie, id: Number(movie.id) }));
          const legacyIds = Array.isArray(parsedNotInterested)
            ? parsedNotInterested.filter((id): id is number =>
                typeof id === 'number' && Number.isFinite(id)
              )
            : typeof parsedNotInterested === 'object' && parsedNotInterested !== null
              ? ((parsedNotInterested as { legacyIds?: unknown[] }).legacyIds ?? [])
                  .filter((id): id is number => Number.isFinite(Number(id)))
                  .map(Number)
              : [];
          const allIds = Array.from(new Set([
            ...savedSummaries.map((movie) => movie.id),
            ...legacyIds,
          ]));
          setNotInterestedMovies(savedSummaries);
          setNotInterestedIds(allIds);
        }
      } catch (error) {
        console.log('Failed to load watchlist:', error);
      } finally {
        setLoadedStorageKey(storageKey);
        setIsLoaded(true);
      }
    }

    loadWatchlist();
  }, [notInterestedStorageKey, storageKey]);

  useEffect(() => {
    async function saveWatchlist() {
      if (!isLoaded || loadedStorageKey !== storageKey) return;

      try {
        const serializedWatchlist = JSON.stringify(watchlist);
        writeQueue.current = writeQueue.current
          .catch(() => undefined)
          .then(() => AsyncStorage.setItem(storageKey, serializedWatchlist));
        await writeQueue.current;
      } catch (error) {
        console.log('Failed to save watchlist:', error);
      }
    }

    saveWatchlist();
  }, [watchlist, isLoaded, loadedStorageKey, storageKey]);

  useEffect(() => {
    async function saveNotInterested() {
      if (!isLoaded || loadedStorageKey !== storageKey) return;

      try {
        const serializedDismissals = JSON.stringify({
            movies: notInterestedMovies,
            legacyIds: notInterestedIds.filter(
              (id) => !notInterestedMovies.some((movie) => Number(movie.id) === Number(id))
            ),
          });
        writeQueue.current = writeQueue.current
          .catch(() => undefined)
          .then(() => AsyncStorage.setItem(notInterestedStorageKey, serializedDismissals));
        await writeQueue.current;
      } catch (error) {
        console.log('Failed to save not interested list:', error);
      }
    }

    saveNotInterested();
  }, [
    notInterestedIds,
    notInterestedMovies,
    isLoaded,
    loadedStorageKey,
    notInterestedStorageKey,
    storageKey,
  ]);

  function addMovie(movie: NewMovie) {
    setWatchlist((current) => {
      const exists = current.some((item) => Number(item.id) === Number(movie.id));
      if (exists) return current;

      return [
        ...current,
        {
          ...movie,
          status: 'watchlist',
          userRating: null,
          posterPath: movie.posterPath ?? null,
          highlights: [],
        },
      ];
    });
  }

  function addWatchedMovie(movie: NewMovie) {
    setWatchlist((current) => {
      const exists = current.some((item) => Number(item.id) === Number(movie.id));

      if (exists) {
        return current.map((item) =>
          Number(item.id) === Number(movie.id)
            ? {
                ...item,
                ...movie,
                status: 'watched',
                posterPath: movie.posterPath ?? item.posterPath ?? null,
                highlights: item.highlights ?? [],
                userRating: item.userRating ?? null,
              }
            : item
        );
      }

      return [
        ...current,
        {
          ...movie,
          status: 'watched',
          userRating: null,
          posterPath: movie.posterPath ?? null,
          highlights: [],
        },
      ];
    });
  }

  function removeMovie(id: string) {
    setWatchlist((current) => current.filter((item) => Number(item.id) !== Number(id)));
  }

  function markAsWatched(id: string) {
    setWatchlist((current) =>
      current.map((item) =>
        Number(item.id) === Number(id) ? { ...item, status: 'watched' } : item
      )
    );
  }

  function moveToWatchlist(id: string) {
    setWatchlist((current) =>
      current.map((item) =>
        Number(item.id) === Number(id) ? { ...item, status: 'watchlist' } : item
      )
    );
  }

  function setUserRating(id: string, value: number) {
    setWatchlist((current) =>
      current.map((item) =>
        Number(item.id) === Number(id)
          ? { ...item, status: 'watched', userRating: value }
          : item
      )
    );
  }

  function clearUserRating(id: string) {
    setWatchlist((current) =>
      current.map((item) =>
        Number(item.id) === Number(id) ? { ...item, userRating: null } : item
      )
    );
  }

  function toggleMovieHighlight(id: string, highlight: string) {
    setWatchlist((current) =>
      current.map((item) => {
        if (Number(item.id) !== Number(id)) return item;

        const currentHighlights = item.highlights ?? [];
        const alreadySelected = currentHighlights.includes(highlight);

        return {
          ...item,
          highlights: alreadySelected
            ? currentHighlights.filter((selected) => selected !== highlight)
            : [...currentHighlights, highlight],
        };
      })
    );
  }

  function clearMovieHighlights(id: string) {
    setWatchlist((current) =>
      current.map((item) =>
        Number(item.id) === Number(id) ? { ...item, highlights: [] } : item
      )
    );
  }

  function markNotInterested(movie: NotInterestedMovie | number) {
    const summary: NotInterestedMovie = typeof movie === 'number'
      ? { id: movie, title: `Movie #${movie}`, year: 'Unknown', genre: 'Unknown Genre', rating: 'N/A', description: 'No description available.', posterPath: null }
      : { ...movie, id: Number(movie.id) };
    if (!Number.isFinite(summary.id)) return;

    setNotInterestedIds((current) => current.includes(summary.id) ? current : [...current, summary.id]);
    setNotInterestedMovies((current) => current.some((item) => Number(item.id) === Number(summary.id))
      ? current.map((item) => Number(item.id) === Number(summary.id) ? { ...item, ...summary } : item)
      : [...current, summary]);
  }

  function unmarkNotInterested(movieId: number) {
    const normalizedId = Number(movieId);
    setNotInterestedIds((current) => current.filter((item) => Number(item) !== normalizedId));
    setNotInterestedMovies((current) => current.filter((item) => Number(item.id) !== normalizedId));
  }

  const hydrateNotInterestedMovies = useCallback((movies: NotInterestedMovie[]) => {
    if (movies.length === 0) return;
    setNotInterestedMovies((current) => {
      const byId = new Map(current.map((movie) => [Number(movie.id), movie]));
      movies.forEach((movie) => byId.set(Number(movie.id), { ...movie, id: Number(movie.id) }));
      return Array.from(byId.values());
    });
  }, []);

  return (
    <WatchlistStore.Provider
      value={{
        watchlist,
        notInterestedIds,
        notInterestedMovies,
        isLoaded,
        addMovie,
        addWatchedMovie,
        removeMovie,
        markAsWatched,
        moveToWatchlist,
        setUserRating,
        clearUserRating,
        toggleMovieHighlight,
        clearMovieHighlights,
        markNotInterested,
        unmarkNotInterested,
        hydrateNotInterestedMovies,
      }}
    >
      {children}
    </WatchlistStore.Provider>
  );
}

export function useWatchlistStore() {
  const context = useContext(WatchlistStore);

  if (!context) {
    throw new Error('useWatchlistStore must be used inside WatchlistStoreProvider');
  }

  return context;
}
