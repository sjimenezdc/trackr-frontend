import { render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { SeriesBooks, Title } from '../../api/types';
import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { BookSeries } from './BookSeries';

const book = (id: string, name: string): Title =>
  ({
    id,
    mediaType: 'book',
    name,
    originalName: null,
    year: null,
    status: null,
    coverUrl: null,
    genres: [],
    score: null,
    completeness: 'stub',
    synopsis: null,
    externalIds: {},
    pageCount: null,
    series: null,
  }) as Title;

const DUNE: SeriesBooks = {
  name: 'Dune',
  total: 3,
  books: [
    { position: '1', title: book('dune', 'Dune') },
    { position: '2', title: book('messiah', 'Dune Messiah') },
    { position: '3', title: book('children', 'Children of Dune') },
  ],
};

describe('BookSeries', () => {
  const show = (
    series: SeriesBooks,
    titleId = 'messiah',
    language: string | null = 'en-US',
    words: typeof es | null = null,
  ) => {
    const router = createMemoryRouter([
      {
        path: '/',
        element: <BookSeries series={series} titleId={titleId} language={language} />,
      },
    ]);
    const page = <RouterProvider router={router} />;
    render(words ? <WordsContext value={words}>{page}</WordsContext> : page);
  };
  const region = (name: string) => screen.queryByRole('region', { name });

  describe('render', () => {
    describe('when a book is in a series', () => {
      beforeEach(() => {
        show(DUNE);
      });

      it('should list the other books in order, each linking to its page', () => {
        const section = within(region('The Dune series') as HTMLElement);

        expect(section.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
          '/title/dune',
          '/title/children',
        ]);
        expect(section.getByRole('link', { name: 'Dune Book 1' })).toBeVisible();
        expect(section.getByRole('link', { name: 'Children of Dune Book 3' })).toBeVisible();
      });

      it('should mark the book you are on, not as a link', () => {
        const here = screen.getByText('Book 2 · This book').parentElement;

        expect([here?.tagName, here?.getAttribute('aria-current')]).toEqual(['DIV', 'page']);
        expect(screen.queryByRole('link', { name: /Dune Messiah/ })).toBeNull();
      });

      it('should say no range, as all are shown', () => {
        expect(screen.queryByText(/ of 3$/)).toBeNull();
      });

      it('should be where the header links to', () => {
        expect(region('The Dune series')).toHaveAttribute('id', 'book-series');
      });
    });

    describe.each([
      ['The Expanse', 'The Expanse series'],
      ['Discworld series', 'The Discworld series'],
    ])('when the series is called %p', (name, heading) => {
      beforeEach(() => {
        show({ ...DUNE, name });
      });

      it(`should be headed "${heading}"`, () => {
        expect(region(heading)).not.toBeNull();
      });
    });

    describe('when the series is cut, of 84', () => {
      beforeEach(() => {
        show(
          {
            name: 'Geronimo Stilton',
            total: 84,
            books: Array.from({ length: 30 }, (_, index) => ({
              position: String(index + 21),
              title: book(`g${index + 21}`, `Geronimo ${index + 21}`),
            })),
          },
          'g35',
        );
      });

      it('should say which are shown', () => {
        expect(
          within(region('The Geronimo Stilton series') as HTMLElement).getByText('21–50 of 84'),
        ).toBeVisible();
      });
    });

    describe('when the names are in Spanish, on the Spanish site', () => {
      beforeEach(() => {
        show(DUNE, 'messiah', 'es-ES', es);
      });

      it('should say so, in Spanish', () => {
        const section = region('La saga Dune') as HTMLElement;

        expect(within(section).getByRole('link', { name: 'Dune Libro 1' })).toBeVisible();
        expect(within(section).getByText('Libro 2 · Este libro')).toBeVisible();
        expect(
          within(section).getByRole('link', { name: 'Dune Libro 1' }).querySelector('[lang]'),
        ).toHaveAttribute('lang', 'es-ES');
      });
    });

    describe.each([
      ['a series of one', { name: 'Dune', total: 1, books: [DUNE.books[1]!] }],
      ['no series', { name: null, total: 0, books: [] }],
    ])('when there is %s', (_, series) => {
      beforeEach(() => {
        show(series);
      });

      it('should show nothing', () => {
        expect(screen.queryByRole('region')).toBeNull();
      });
    });

    describe('when the row is wider than the screen, the book you are on out of sight', () => {
      let list: HTMLElement;

      beforeEach(() => {
        const box = (left: number, width: number) =>
          ({
            left,
            width,
            right: left + width,
            top: 0,
            bottom: 0,
            height: 0,
            x: left,
            y: 0,
          }) as DOMRect;
        vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(2000);
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400);
        vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
          this: HTMLElement,
        ) {
          return this.tagName === 'LI' ? box(900, 100) : box(0, 400);
        });
        show(DUNE);
        list = screen.getByRole('list');
      });

      afterEach(() => {
        vi.restoreAllMocks();
      });

      it('should scroll the row to put it in the middle', () => {
        expect(list.scrollLeft).toBe(750);
      });
    });
  });
});
