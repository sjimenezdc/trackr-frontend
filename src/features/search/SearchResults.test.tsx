import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { SearchItem } from '../../api/types';
import { SearchResults, SearchResultsSkeleton } from './SearchResults';

describe('SearchResults', () => {
  const dune: SearchItem = {
    id: 'dune-1',
    mediaType: 'movie',
    name: 'Dune',
    originalName: null,
    year: 2021,
    status: 'released',
    synopsis: null,
    coverUrl: 'https://image.tmdb.org/t/p/w500/dune.jpg',
    genres: [],
    runtimeMinutes: null,
    score: null,
    completeness: 'stub',
    externalIds: {},
    creators: null,
  };
  const book: SearchItem = {
    ...dune,
    id: 'dune-book',
    mediaType: 'book',
    year: 1965,
    pageCount: 605,
    series: null,
    creators: [{ name: 'Frank Herbert' }],
  };
  const show = (query: string, ...titles: SearchItem[]) =>
    render(
      <MemoryRouter>
        <SearchResults titles={titles} query={query} />
      </MemoryRouter>,
    );
  const row = () => within(screen.getByRole('listitem'));
  const marks = () => [...document.querySelectorAll('mark')].map((mark) => mark.textContent);

  describe('render', () => {
    describe('when the names are in Spanish', () => {
      beforeEach(() => {
        render(
          <MemoryRouter>
            <SearchResults titles={[{ ...dune, name: 'Duna' }]} query="duna" language="es-ES" />
          </MemoryRouter>,
        );
      });

      it('should mark each name with it, for screen readers', () => {
        expect(row().getByRole('link', { name: /^Duna/ })).toHaveAttribute('lang', 'es-ES');
      });
    });

    describe('when their language is not known', () => {
      beforeEach(() => {
        show('dune', dune);
      });

      it("should leave the names in the page's language", () => {
        expect(row().getByRole('link', { name: /^Dune/ })).not.toHaveAttribute('lang');
      });
    });

    describe('when there are several titles', () => {
      beforeEach(() => {
        show('a', dune, { ...dune, id: 'alien-1', name: 'Alien' });
      });

      it('should be one list, in order, each row a link to its page', () => {
        const links = within(screen.getByRole('list')).getAllByRole('link');

        expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
          ['Dune', '/title/dune-1'],
          ['Alien', '/title/alien-1'],
        ]);
      });
    });

    describe('when a title has everything', () => {
      beforeEach(() => {
        show('dune', dune);
      });

      it('should have its name as a heading, read out whole', () => {
        expect(row().getByRole('heading', { level: 2 })).toHaveAccessibleName('Dune');
      });

      it('should say what it is and its year', () => {
        expect(row().getByText('Film · 2021')).toBeVisible();
      });

      it('should show its cover', () => {
        expect(row().getByRole('presentation')).toHaveAttribute('src', dune.coverUrl);
      });
    });

    describe('when a title is only a name', () => {
      beforeEach(() => {
        show('dune', { ...dune, year: null, coverUrl: null });
      });

      it('should only say what it is', () => {
        expect(row().getByRole('paragraph')).toHaveTextContent(/^Film$/);
      });

      it('should have a gradient for a cover', () => {
        expect(row().getByTestId('poster-fallback')).toBeInTheDocument();
      });
    });

    describe.each([
      ['movie', 'Film'],
      ['tv', 'Series'],
      ['book', 'Book'],
      ['anime', 'Anime'],
      ['manga', 'Manga'],
    ] as const)('when it is a %s', (mediaType, label) => {
      beforeEach(() => {
        // Only the type changes: what each type adds is tested below.
        show('dune', { ...dune, mediaType } as SearchItem);
      });

      it(`should say "${label}"`, () => {
        expect(row().getByText(`${label} · 2021`)).toBeVisible();
      });
    });

    describe.each([
      ['a book with its author and pages', book, 'Book · 1965 · Frank Herbert · 605 pages'],
      [
        'a book by several authors',
        { ...book, creators: ['A', 'B', 'C'].map((name) => ({ name })) },
        'Book · 1965 · A, B and 1 more · 605 pages',
      ],
      [
        'a book whose author and pages are unknown',
        { ...book, creators: null, pageCount: null },
        'Book · 1965',
      ],
      [
        'a film with its director',
        { ...dune, creators: [{ name: 'Denis Villeneuve' }] },
        'Film · 2021',
      ],
    ])('when it is %s', (_label, item, expected) => {
      beforeEach(() => {
        show('dune', item);
      });

      it(`should say "${expected}"`, () => {
        expect(row().getByText(expected)).toBeVisible();
      });
    });

    describe('when the query is in the name', () => {
      beforeEach(() => {
        show('bad', { ...dune, name: 'Breaking Bad' });
      });

      it('should mark it', () => {
        expect(marks()).toEqual(['Bad']);
      });

      it('should still read out the whole name', () => {
        expect(row().getByRole('link')).toHaveAccessibleName('Breaking Bad');
      });
    });

    describe('when the query only matches with a typo', () => {
      beforeEach(() => {
        show('matirx', { ...dune, name: 'The Matrix' });
      });

      it('should mark nothing', () => {
        expect(marks()).toEqual([]);
      });
    });

    describe('when a name looks like HTML', () => {
      beforeEach(() => {
        show('img', { ...dune, name: '<img src=x onerror=alert(1)>' });
      });

      it('should show it as text', () => {
        expect(row().getByRole('link')).toHaveTextContent('<img src=x onerror=alert(1)>');
        expect(document.querySelector('img[src="x"]')).not.toBeInTheDocument();
      });
    });
  });

  describe('SearchResultsSkeleton', () => {
    describe('when shown', () => {
      beforeEach(() => {
        render(<SearchResultsSkeleton />);
      });

      it('should be hidden from screen readers', () => {
        expect(screen.getByTestId('results-skeleton')).toHaveAttribute('aria-hidden', 'true');
      });
    });
  });

  describe('render in Spanish', () => {
    describe('when a book is found', () => {
      beforeEach(() => {
        render(
          <WordsContext value={es}>
            <MemoryRouter>
              <SearchResults
                titles={[{ ...book, creators: [{ name: 'A' }, { name: 'B' }, { name: 'C' }] }]}
                query="dune"
              />
            </MemoryRouter>
          </WordsContext>,
        );
      });

      it('should give its authors and pages in Spanish', () => {
        expect(row().getByText('Libro · 1965 · A, B y 1 más · 605 páginas')).toBeVisible();
      });
    });
  });
});
