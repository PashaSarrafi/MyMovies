# MyMovies

MyMovies is an Expo and React Native movie discovery app. Users can search
TMDb, keep plan-to-watch and watched lists, rate movies, select highlights,
and build a taste profile.

The current release is **v1.5.1**. My Movies includes title search and separate
**Watched**, **Plan to Watch**, and **Not Interested** tabs. Movie details show
regional **Where to Watch** badges for streaming, rental, and purchase options.

## Download for Android (APK)

Download the latest standalone Android APK from the [GitHub Releases page](https://github.com/PashaSarrafi/MyMovies/releases/latest).

To install it on an Android device:

1. Download the `.apk` file from the latest release.
2. Open the downloaded file and allow **Install unknown apps** when prompted by Android.
3. Follow the on-screen prompts to install MyMovies.

## Recommendation signals

Recommendations blend several independent TMDb candidate sources and rank
them using:

- specific watched movies and TMDb's movie-to-movie recommendations;
- positive and negative signals from the user's 1–10 ratings;
- top genres and genre signals inferred from selected highlights;
- community rating, popularity, and age-appropriate certification filters;
- saved, currently displayed, and previously seen recommendation exclusions.

Genre discovery uses OR matching and always includes broad quality-controlled
fallback pages so a niche taste combination does not produce an empty result.

## Account and offline behavior

Supabase provides email/password authentication and synchronizes optional
profile preferences. Authentication sessions, profile preferences, movie
lists, ratings, and highlights are cached with AsyncStorage.

- Creating an account and signing in for the first time require a connection.
- Returning users can open their cached session and use their movie library
  while Supabase or the network is unavailable.
- Profile changes are saved locally first and retried against Supabase.
- Ages under 18 add a PG-13 ceiling to TMDb recommendation discovery.
- TMDb search, posters, new releases, and fresh recommendations still require
  an internet connection.
- Local movie data is separated by Supabase user ID on shared devices.

## Setup

1. Install packages:

   ```bash
   npm install
   ```

2. Create a Supabase project.

3. Run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL editor.

4. Copy `.env.example` to `.env` and add the TMDb API key, Supabase project
   URL, and Supabase publishable key from the project's Connect panel.

5. Start Expo:

   ```bash
   npx expo start
   ```

For email/password accounts, configure email confirmation and redirect URLs in
the Supabase Authentication settings to match the desired release behavior.

## Quality checks

```bash
npx tsc --noEmit
npm run lint
```
