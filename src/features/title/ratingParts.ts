import type { MediaType, Rating, RatingPart } from '../../api/types';

/** The parts each kind is rated on, in the order shown (ratings.md D5, as the API's). */
export const PARTS_OF: Record<MediaType, readonly RatingPart[]> = {
  movie: ['story', 'acting', 'visuals', 'music'],
  tv: ['story', 'characters', 'pacing', 'ending'],
  anime: ['story', 'characters', 'visuals', 'pacing', 'ending'],
  book: ['writing', 'characters', 'story', 'pacing', 'ending'],
  manga: ['art', 'story', 'characters', 'pacing', 'ending'],
};

/** "Writing" for writing. */
export function partName(part: RatingPart): string {
  return part[0]!.toUpperCase() + part.slice(1);
}

/** The rated parts of this kind, in its order: parts of another kind are left out. */
export function ratedParts(mediaType: MediaType, parts: Rating['parts']): [RatingPart, number][] {
  return PARTS_OF[mediaType].flatMap((part) => {
    const value = parts[part];
    return value === undefined ? [] : [[part, value] as [RatingPart, number]];
  });
}
