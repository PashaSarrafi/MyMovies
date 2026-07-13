import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  isSupabaseConfigured,
  supabase,
} from '../lib/supabase';

export type AccountProfile = {
  displayName: string;
  age: number | null;
  gender: string | null;
  updatedAt: string;
  pendingSync: boolean;
};

type SaveProfileInput = Pick<AccountProfile, 'displayName' | 'age' | 'gender'>;

type AuthResult = {
  error: string | null;
  needsEmailConfirmation?: boolean;
};

type AccountStoreType = {
  session: Session | null;
  userId: string | null;
  email: string | null;
  isLoaded: boolean;
  isConfigured: boolean;
  profile: AccountProfile | null;
  profileSyncMessage: string;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (
    email: string,
    password: string,
    displayName: string
  ) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  saveProfile: (profile: SaveProfileInput) => Promise<void>;
  syncProfile: () => Promise<void>;
};

type RemoteProfile = {
  display_name: string | null;
  age: number | null;
  gender: string | null;
  updated_at: string;
};

const AccountStore = createContext<AccountStoreType | null>(null);

function getProfileStorageKey(userId: string) {
  return `movie-list-profile:${userId}`;
}

function createEmptyProfile(displayName = ''): AccountProfile {
  return {
    displayName,
    age: null,
    gender: null,
    updatedAt: new Date(0).toISOString(),
    pendingSync: false,
  };
}

function fromRemoteProfile(profile: RemoteProfile): AccountProfile {
  return {
    displayName: profile.display_name ?? '',
    age: profile.age,
    gender: profile.gender,
    updatedAt: profile.updated_at,
    pendingSync: false,
  };
}

async function saveLocalProfile(userId: string, profile: AccountProfile) {
  await AsyncStorage.setItem(
    getProfileStorageKey(userId),
    JSON.stringify(profile)
  );
}

export function AccountStoreProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [profileSyncMessage, setProfileSyncMessage] = useState('');

  const userId = session?.user.id ?? null;
  const email = session?.user.email ?? null;

  const pushProfile = useCallback(
    async (nextProfile: AccountProfile) => {
      if (!userId || !isSupabaseConfigured) return false;

      try {
        const { error } = await supabase.from('profiles').upsert({
          id: userId,
          display_name: nextProfile.displayName || null,
          age: nextProfile.age,
          gender: nextProfile.gender,
          updated_at: nextProfile.updatedAt,
        });

        if (error) throw error;

        const syncedProfile = { ...nextProfile, pendingSync: false };
        setProfile(syncedProfile);
        await saveLocalProfile(userId, syncedProfile);
        setProfileSyncMessage('Profile synced.');
        return true;
      } catch (error) {
        console.log('Profile sync unavailable:', error);
        setProfileSyncMessage('Saved on this device. Waiting to sync.');
        return false;
      }
    },
    [userId]
  );

  const loadProfile = useCallback(
    async (activeUserId: string, displayName = '') => {
      let localProfile = createEmptyProfile(displayName);

      try {
        const savedProfile = await AsyncStorage.getItem(
          getProfileStorageKey(activeUserId)
        );

        if (savedProfile) {
          localProfile = { ...localProfile, ...JSON.parse(savedProfile) };
        }
      } catch (error) {
        console.log('Could not load the local profile:', error);
      }

      setProfile(localProfile);

      if (!isSupabaseConfigured) return;

      try {
        if (localProfile.pendingSync) {
          await pushProfile(localProfile);
          return;
        }

        const { data, error } = await supabase
          .from('profiles')
          .select('display_name, age, gender, updated_at')
          .eq('id', activeUserId)
          .maybeSingle();

        if (error) throw error;

        if (data) {
          const remoteProfile = fromRemoteProfile(data as RemoteProfile);
          setProfile(remoteProfile);
          await saveLocalProfile(activeUserId, remoteProfile);
          setProfileSyncMessage('Profile synced.');
        } else {
          await pushProfile({
            ...localProfile,
            updatedAt: new Date().toISOString(),
            pendingSync: true,
          });
        }
      } catch (error) {
        console.log('Using the offline profile:', error);
        setProfileSyncMessage('Offline profile loaded from this device.');
      }
    },
    [pushProfile]
  );

  useEffect(() => {
    let isMounted = true;

    async function loadSession() {
      if (!isSupabaseConfigured) {
        if (isMounted) setIsLoaded(true);
        return;
      }

      const { data } = await supabase.auth.getSession();

      if (isMounted) {
        setSession(data.session);
        setIsLoaded(true);
      }
    }

    loadSession();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (isMounted) {
          setSession(nextSession);
          setIsLoaded(true);
        }
      }
    );

    return () => {
      isMounted = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!userId) {
      setProfile(null);
      setProfileSyncMessage('');
      return;
    }

    const displayName = String(session?.user.user_metadata.display_name ?? '');
    loadProfile(userId, displayName);
  }, [loadProfile, session?.user.user_metadata.display_name, userId]);

  useEffect(() => {
    if (!profile?.pendingSync || !userId) return;

    const retryTimer = setInterval(() => {
      pushProfile(profile);
    }, 30_000);

    return () => clearInterval(retryTimer);
  }, [profile, pushProfile, userId]);

  async function signIn(
    signInEmail: string,
    password: string
  ): Promise<AuthResult> {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase has not been configured for this build.' };
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: signInEmail.trim(),
      password,
    });

    return { error: error?.message ?? null };
  }

  async function signUp(
    signUpEmail: string,
    password: string,
    displayName: string
  ): Promise<AuthResult> {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase has not been configured for this build.' };
    }

    const { data, error } = await supabase.auth.signUp({
      email: signUpEmail.trim(),
      password,
      options: {
        data: { display_name: displayName.trim() },
      },
    });

    return {
      error: error?.message ?? null,
      needsEmailConfirmation: !error && !data.session,
    };
  }

  async function signOut() {
    setSession(null);
    setProfile(null);

    if (isSupabaseConfigured) {
      try {
        await supabase.auth.signOut({ scope: 'local' });
      } catch (error) {
        console.log('Local sign-out completed while offline:', error);
      }
    }
  }

  async function saveProfile(input: SaveProfileInput) {
    if (!userId) return;

    const nextProfile: AccountProfile = {
      ...input,
      updatedAt: new Date().toISOString(),
      pendingSync: true,
    };

    setProfile(nextProfile);
    await saveLocalProfile(userId, nextProfile);
    setProfileSyncMessage('Saved on this device. Syncing...');
    await pushProfile(nextProfile);
  }

  async function syncProfile() {
    if (profile?.pendingSync) {
      await pushProfile(profile);
    } else if (userId) {
      await loadProfile(userId, profile?.displayName);
    }
  }

  const value = useMemo(
    () => ({
      session,
      userId,
      email,
      isLoaded,
      isConfigured: isSupabaseConfigured,
      profile,
      profileSyncMessage,
      signIn,
      signUp,
      signOut,
      saveProfile,
      syncProfile,
    }),
    // Auth functions intentionally use the current provider state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [session, userId, email, isLoaded, profile, profileSyncMessage]
  );

  return <AccountStore.Provider value={value}>{children}</AccountStore.Provider>;
}

export function useAccountStore() {
  const context = useContext(AccountStore);

  if (!context) {
    throw new Error('useAccountStore must be used inside AccountStoreProvider');
  }

  return context;
}
