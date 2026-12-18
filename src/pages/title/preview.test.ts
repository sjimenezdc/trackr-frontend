import type { TitlePreview } from '../../api/types';
import { asTitle, previewFrom } from './preview';

describe('preview', () => {
  const dune: TitlePreview = {
    id: 'dune',
    mediaType: 'movie',
    name: 'Dune',
    year: 2021,
    coverUrl: 'https://image.tmdb.org/t/p/w500/dune.jpg',
  };

  describe('previewFrom', () => {
    describe.each([
      ['a full preview', dune],
      ['no year or cover', { ...dune, year: null, coverUrl: null }],
    ])('when the state has %s', (_label, preview) => {
      it('should return it', () => {
        expect(previewFrom({ preview }, 'dune')).toEqual(preview);
      });
    });

    describe('when the state has more than a preview', () => {
      it('should return only the preview', () => {
        expect(previewFrom({ preview: { ...dune, extra: 1 }, other: 2 }, 'dune')).toEqual(dune);
      });
    });

    describe.each([
      ['no state', null],
      ['a text', 'dune'],
      ['no preview', { other: 1 }],
      ['a preview that is no object', { preview: 'dune' }],
      ['a null preview', { preview: null }],
      ['another title', { preview: { ...dune, id: 'alien' } }],
      ['an unknown type', { preview: { ...dune, mediaType: 'podcast' } }],
      ['a type that every object has', { preview: { ...dune, mediaType: 'constructor' } }],
      ['no name', { preview: { ...dune, name: undefined } }],
      ['a blank name', { preview: { ...dune, name: '  ' } }],
      ['a name that is no text', { preview: { ...dune, name: 42 } }],
      ['a year that is text', { preview: { ...dune, year: '2021' } }],
      ['a year with decimals', { preview: { ...dune, year: 2021.5 } }],
      ['a cover that is no address', { preview: { ...dune, coverUrl: 'javascript:alert(1)' } }],
      ['a cover without https', { preview: { ...dune, coverUrl: 'http://image.tmdb.org/a.jpg' } }],
      ['no cover field', { preview: { ...dune, coverUrl: undefined } }],
    ])('when the state has %s', (_label, state) => {
      it('should ignore it', () => {
        expect(previewFrom(state, 'dune')).toBeNull();
      });
    });
  });

  describe('asTitle', () => {
    describe('when given a preview', () => {
      it('should keep what it knows and leave the rest empty', () => {
        expect(asTitle(dune)).toEqual({
          ...dune,
          originalName: null,
          status: null,
          synopsis: null,
          synopsisLanguage: null,
          synopsisSource: null,
          genres: [],
          score: null,
          completeness: 'stub',
          externalIds: {},
          credits: null,
          runtimeMinutes: null,
        });
      });
    });

    describe.each([
      ['tv', { seasons: [] }],
      [
        'book',
        {
          pageCount: null,
          series: null,
          otherNames: [],
          originalLanguage: null,
          editionCount: null,
          readers: null,
          characters: [],
          places: [],
          wikipedia: null,
          authors: [],
        },
      ],
      ['anime', { format: null, runtimeMinutes: null, seasons: [] }],
      ['manga', {}],
    ] as const)('when given a preview of a %s', (mediaType, own) => {
      it(`should add the empty fields of a ${mediaType}`, () => {
        expect(asTitle({ ...dune, mediaType })).toEqual({
          ...asTitle({ ...dune, mediaType: 'manga' }),
          mediaType,
          ...own,
        });
      });
    });
  });
});
