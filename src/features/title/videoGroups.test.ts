import type { Video } from '../../api/types';
import { firstVideo, groupVideos } from './videoGroups';

const video = (key: string, fields: Partial<Video> = {}): Video => ({
  key,
  name: key,
  type: 'trailer',
  language: 'en',
  official: true,
  publishedAt: '2026-10-02T16:00:00.000Z',
  shape: 'wide',
  ...fields,
});
const keys = (videos: Video[]) => videos.map(({ key }) => key);

describe('videoGroups', () => {
  describe('groupVideos', () => {
    describe('when there are videos of every kind and shape', () => {
      it('should put wide trailers and teasers first, vertical ones apart, the rest after, in order', () => {
        const groups = groupVideos([
          video('clip', { type: 'clip' }),
          video('trailer'),
          video('verticalTeaser', { type: 'teaser', shape: 'vertical' }),
          video('teaser', { type: 'teaser', shape: null }),
          video('verticalClip', { type: 'clip', shape: 'vertical' }),
          video('featurette', { type: 'featurette', shape: null }),
        ]);

        expect({
          trailers: keys(groups.trailers),
          shorts: keys(groups.shorts),
          more: keys(groups.more),
        }).toEqual({
          trailers: ['trailer', 'teaser'],
          shorts: ['verticalTeaser', 'verticalClip'],
          more: ['clip', 'featurette'],
        });
      });
    });
  });

  describe('firstVideo', () => {
    describe.each([
      ['a trailer', [video('clip', { type: 'clip' }), video('trailer')], 'trailer'],
      [
        'no trailer, but a Short',
        [video('clip', { type: 'clip' }), video('short', { shape: 'vertical' })],
        'short',
      ],
      ['only other videos', [video('clip', { type: 'clip' })], 'clip'],
      ['nothing', [], null],
    ])('when there is %s', (_, videos, expected) => {
      it(`should be ${expected}`, () => {
        expect(firstVideo(groupVideos(videos))?.key ?? null).toBe(expected);
      });
    });
  });
});
