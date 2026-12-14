import type { MediaType } from '../../api/types';
import { PARTS_OF } from './ratingParts';

describe('ratingParts', () => {
  describe('PARTS_OF', () => {
    describe.each<[MediaType, string[]]>([
      ['movie', ['story', 'acting', 'visuals', 'music']],
      ['tv', ['story', 'characters', 'pacing', 'ending']],
      ['anime', ['story', 'characters', 'visuals', 'pacing', 'ending']],
      ['book', ['writing', 'characters', 'story', 'pacing', 'ending']],
      ['manga', ['art', 'story', 'characters', 'pacing', 'ending']],
    ])('when it is a %s', (mediaType, expected) => {
      it('should have its parts, in order', () => {
        expect(PARTS_OF[mediaType]).toEqual(expected);
      });
    });
  });
});
