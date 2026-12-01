/** How each media type is called on screen. Kept in the order in which they are shown. */
export const MEDIA_TYPES = {
  movie: { one: 'Film', many: 'Films' },
  tv: { one: 'Series', many: 'Series' },
  book: { one: 'Book', many: 'Books' },
  anime: { one: 'Anime', many: 'Anime' },
  manga: { one: 'Manga', many: 'Manga' },
} as const;

export type MediaTypeName = keyof typeof MEDIA_TYPES;

/** For text that comes from outside, like the address. */
export function isMediaType(text: string | null): text is MediaTypeName {
  return text !== null && Object.hasOwn(MEDIA_TYPES, text);
}
