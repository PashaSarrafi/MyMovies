import { Stack } from 'expo-router';
import { WatchlistStoreProvider } from '../src/context/watchlist-store';

export default function RootLayout() {
  return (
    <WatchlistStoreProvider>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: '#121212' },
          headerTintColor: '#ffffff',
          contentStyle: { backgroundColor: '#121212' },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Home' }} />
        <Stack.Screen name="search" options={{ title: 'Search Movies' }} />
        <Stack.Screen name="watchlist" options={{ title: 'My Watchlist' }} />
        <Stack.Screen name="movie/[id]" options={{ title: 'Movie Details' }} />
      </Stack>
    </WatchlistStoreProvider>
  );
}