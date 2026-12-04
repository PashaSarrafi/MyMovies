import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useContext,
  useEffect,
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

type WatchlistStoreType = {
  watchlist: Movie[];
  notInterestedIds: number[];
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
  markNotInterested: (movieId: number) => void;
  unmarkNotInterested: (movieId: number) => void;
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
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadedStorageKey, setLoadedStorageKey] = useState<string | null>(null);
  const storageKey = `${STORAGE_KEY}:${userId}`;
  const notInterestedStorageKey = `${NOT_INTERESTED_STORAGE_KEY}:${userId}`;

  useEffect(() => {
    async function loadWatchlist() {
      setIsLoaded(false);
      setLoadedStorageKey(null);
      setWatchlist([]);
      setNotInterestedIds([]);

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
          const parsedIds = JSON.parse(savedNotInterested);

          if (Array.isArray(parsedIds)) {
            setNotInterestedIds(
              parsedIds.filter((id): id is number => typeof id === 'number')
            );
          }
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
        await AsyncStorage.setItem(storageKey, JSON.stringify(watchlist));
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
        await AsyncStorage.setItem(
          notInterestedStorageKey,
          JSON.stringify(notInterestedIds)
        );
      } catch (error) {
        console.log('Failed to save not interested list:', error);
      }
    }

    saveNotInterested();
  }, [
    notInterestedIds,
    isLoaded,
    loadedStorageKey,
    notInterestedStorageKey,
    storageKey,
  ]);

  function addMovie(movie: NewMovie) {
    setWatchlist((current) => {
      const exists = current.some((item) => item.id === movie.id);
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
      const exists = current.some((item) => item.id === movie.id);

      if (exists) {
        return current.map((item) =>
          item.id === movie.id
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
    setWatchlist((current) => current.filter((item) => item.id !== id));
  }

  function markAsWatched(id: string) {
    setWatchlist((current) =>
      current.map((item) =>
        item.id === id ? { ...item, status: 'watched' } : item
      )
    );
  }

  function moveToWatchlist(id: string) {
    setWatchlist((current) =>
      current.map((item) =>
        item.id === id ? { ...item, status: 'watchlist' } : item
      )
    );
  }

  function setUserRating(id: string, value: number) {
    setWatchlist((current) =>
      current.map((item) =>
        item.id === id ? { ...item, userRating: value } : item
      )
    );
  }

  function clearUserRating(id: string) {
    setWatchlist((current) =>
      current.map((item) =>
        item.id === id ? { ...item, userRating: null } : item
      )
    );
  }

  function toggleMovieHighlight(id: string, highlight: string) {
    setWatchlist((current) =>
      current.map((item) => {
        if (item.id !== id) return item;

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
        item.id === id ? { ...item, highlights: [] } : item
      )
    );
  }

  function markNotInterested(movieId: number) {
    if (!Number.isFinite(movieId)) return;

    setNotInterestedIds((current) =>
      current.includes(movieId) ? current : [...current, movieId]
    );
  }

  function unmarkNotInterested(movieId: number) {
    setNotInterestedIds((current) =>
      current.filter((item) => item !== movieId)
    );
  }

  return (
    <WatchlistStore.Provider
      value={{
        watchlist,
        notInterestedIds,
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
