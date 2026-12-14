import { en } from './words/index';

/**
 * The media types, in the order in which they are shown, with their English names. On screen, use
 * `words.mediaTypes` (website-language.md W4); this is for callers in areas not yet in the words.
 */
export const MEDIA_TYPES = en.mediaTypes;

export type MediaTypeName = keyof typeof MEDIA_TYPES;

/** For text that comes from outside, like the address. */
export function isMediaType(text: string | null): text is MediaTypeName {
  return text !== null && Object.hasOwn(MEDIA_TYPES, text);
}
