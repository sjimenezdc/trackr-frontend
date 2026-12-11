/** How many of a country's services show before "Show all" (W9). */
export const FIRST_SERVICES = 24;

/** The services a title streams on, arranged by the user's own (`watch-providers.md` P12). */
export interface Arranged<T> {
  /** The main button: the first of yours that has it, else the first. */
  main: T | undefined;
  /** Your other services that have it. Empty when signed out or with none chosen. */
  yours: T[];
  /** The rest. */
  others: T[];
  /** What the rest are called: "Elsewhere" beside yours, else "Also on". */
  othersLabel: 'Elsewhere' | 'Also on';
}

/**
 * Arranges services already in P12's order (subscription, then free, then ads, each in TMDB's
 * order). `mine` is null when signed out, or until the user's services are known.
 */
export function arrangeServices<T>(
  services: readonly T[],
  idOf: (service: T) => number,
  mine: ReadonlySet<number> | null,
): Arranged<T> {
  const isMine = (service: T) => mine !== null && mine.has(idOf(service));
  const main = services.find(isMine) ?? services[0];
  const rest = services.filter((service) => service !== main);
  const yours = rest.filter(isMine);
  const anyMine = yours.length > 0 || (main !== undefined && isMine(main));
  return {
    main,
    yours,
    others: rest.filter((service) => !isMine(service)),
    othersLabel: anyMine ? 'Elsewhere' : 'Also on',
  };
}

/**
 * What the page of services shows: the first ones of the country, and every one the user has
 * wherever it is in the list, so none of theirs is ever hidden. Everything once "Show all" is used.
 */
export function shownServices<T>(
  services: readonly T[],
  idOf: (service: T) => number,
  mine: ReadonlySet<number>,
  all: boolean,
): T[] {
  return all
    ? [...services]
    : services.filter((service, index) => index < FIRST_SERVICES || mine.has(idOf(service)));
}
