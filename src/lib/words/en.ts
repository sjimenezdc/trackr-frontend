/**
 * The website's own words in English: the source of every other language's (`Words`). One object
 * per area; a word with values is a function. See `.context/website-language.md`.
 */
export const en = {
  /** The language these words are in, for `<html lang>`. */
  language: 'en',
  shell: {
    skip: 'Skip to content',
    back: 'Back',
    toLight: 'Switch to light theme',
    toDark: 'Switch to dark theme',
    mainNav: 'Main',
    home: 'Home',
    feed: 'Feed',
    library: 'Library',
    discover: 'Discover',
    /** TMDB requires this notice wherever its data is used. */
    tmdbNotice: 'This product uses the TMDB API but is not endorsed or certified by TMDB.',
  },
  account: {
    signIn: 'Sign in',
    lead: 'Sign in to see what you are watching and your list.',
    signingIn: 'Signing in…',
    accountOf: (name: string) => `Account of ${name}`,
    yourAccount: 'Your account',
    myServices: 'My services',
    signOut: 'Sign out',
    signingOut: 'Signing out…',
    languages: 'Language of titles',
    changingLanguage: 'Changing the language…',
    languageTooMany: 'Too many changes at once.',
    languageFailed: 'The language couldn’t be changed. Try again.',
    /** Why signing in or out failed: SignInStatus's `reason`. */
    failed: {
      googleUnavailable:
        "Google sign-in isn't available. Check your connection, or whether something blocks accounts.google.com.",
      refused: "Trackr didn't accept this Google account. Try another one.",
      unreachable: "Couldn't reach Trackr. Try again.",
      signOut: "Couldn't sign out. Try again.",
    },
  },
};

/** The shape every language's words must have: all of English's, and nothing else. */
export type Words = typeof en;
