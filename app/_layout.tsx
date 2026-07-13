import { Stack } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import {
  AccountStoreProvider,
  useAccountStore,
} from '../src/context/account-store';
import { WatchlistStoreProvider } from '../src/context/watchlist-store';

export default function RootLayout() {
  return (
    <AccountStoreProvider>
      <AppNavigator />
    </AccountStoreProvider>
  );
}

function AppNavigator() {
  const { userId, isLoaded } = useAccountStore();

  if (!isLoaded) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#60a5fa" />
      </View>
    );
  }

  const stack = (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#121212' },
        headerTintColor: '#ffffff',
        contentStyle: { backgroundColor: '#121212' },
      }}
    >
      <Stack.Protected guard={!userId}>
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Protected guard={Boolean(userId)}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="search" options={{ title: 'Search Movies' }} />
        <Stack.Screen name="watchlist" options={{ title: 'My Movies' }} />
        <Stack.Screen name="profile" options={{ title: 'Profile' }} />
        <Stack.Screen
          name="recommendations"
          options={{ title: 'Taste Profile' }}
        />
        <Stack.Screen name="movie/[id]" options={{ title: 'Movie Details' }} />
      </Stack.Protected>
    </Stack>
  );

  if (!userId) return stack;

  return (
    <WatchlistStoreProvider userId={userId}>
      {stack}
    </WatchlistStoreProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#121212',
  },
});
