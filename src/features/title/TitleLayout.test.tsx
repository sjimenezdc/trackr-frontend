import { render, screen } from '@testing-library/react';
import type { MediaType, TitleDetail } from '../../api/types';
import { TitleLayout, TitleSkeleton } from './TitleLayout';

describe('TitleLayout', () => {
  const dune: TitleDetail = {
    id: 'dune',
    mediaType: 'movie',
    name: 'Dune',
    originalName: null,
    year: 2021,
    status: null,
    synopsis: null,
    synopsisLanguage: null,
    synopsisSource: null,
    coverUrl: 'https://image.tmdb.org/t/p/w500/dune.jpg',
    genres: [],
    runtimeMinutes: null,
    score: null,
    completeness: 'full',
    externalIds: {},
    credits: null,
  };
  const layout = () => screen.getByRole('article');

  describe('render', () => {
    describe.each([
      ['movie', true],
      ['tv', true],
      ['book', false],
      ['anime', false],
      ['manga', false],
    ] as [MediaType, boolean][])('when it is a %s', (mediaType, wide) => {
      beforeEach(() => {
        render(
          <TitleLayout title={{ ...dune, mediaType } as TitleDetail}>
            <p>Body</p>
          </TitleLayout>,
        );
      });

      it(`should ${wide ? '' : 'not '}have the wide picture of design v3`, () => {
        expect(layout().hasAttribute('data-wide')).toBe(wide);
      });

      it('should have the cover, the header and the body, in that order', () => {
        expect(layout()).toHaveTextContent(/^Dune.*Body$/);
        expect(layout().firstElementChild).toContainElement(screen.getByRole('presentation'));
      });
    });
  });

  describe('TitleSkeleton', () => {
    const skeleton = () => screen.getByTestId('title-skeleton');

    describe.each([
      ['unknown', null, true],
      ['a movie', 'movie', true],
      ['a series', 'tv', true],
      ['a book', 'book', false],
      ['an anime', 'anime', false],
    ] as [string, MediaType | null, boolean][])(
      'when the type is %s',
      (_label, mediaType, wide) => {
        beforeEach(() => {
          render(<TitleSkeleton mediaType={mediaType} />);
        });

        it(`should ${wide ? '' : 'not '}have the shape of the wide picture`, () => {
          expect(skeleton().hasAttribute('data-wide')).toBe(wide);
        });

        it('should be hidden from screen readers', () => {
          expect(skeleton()).toHaveAttribute('aria-hidden', 'true');
        });
      },
    );
  });
});
