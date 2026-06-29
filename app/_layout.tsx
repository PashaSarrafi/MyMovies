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
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="search" options={{ title: 'Search Movies' }} />
        <Stack.Screen name="watchlist" options={{ title: 'My Movies' }} />
        <Stack.Screen
          name="recommendations"
          options={{ title: 'Taste Profile' }}
        />
        <Stack.Screen name="movie/[id]" options={{ title: 'Movie Details' }} />
      </Stack>
    </WatchlistStoreProvider>
  );
}