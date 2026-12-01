import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { Title } from '../../api/types';
import { SearchResults, SearchResultsSkeleton } from './SearchResults';

describe('SearchResults', () => {
  const dune: Title = {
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
  };
  const show = (...titles: Title[]) =>
    render(
      <MemoryRouter>
        <SearchResults titles={titles} />
      </MemoryRouter>,
    );
  const result = () => within(screen.getByRole('listitem'));

  describe('render', () => {
    describe('when there are several titles', () => {
      beforeEach(() => {
        show(dune, { ...dune, id: 'alien-1', name: 'Alien' });
      });

      it('should list them in order, each with a link to its page', () => {
        const links = screen.getAllByRole('link');

        expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
          ['Dune', '/title/dune-1'],
          ['Alien', '/title/alien-1'],
        ]);
      });
    });

    describe('when a title has everything', () => {
      beforeEach(() => {
        show(dune);
      });

      it('should have its name as a heading', () => {
        expect(result().getByRole('heading', { level: 2, name: 'Dune' })).toBeVisible();
      });

      it('should show its year', () => {
        expect(result().getByText('2021')).toBeVisible();
      });

      it('should show its cover', () => {
        expect(result().getByRole('presentation')).toHaveAttribute('src', dune.coverUrl);
      });
    });

    describe('when a title is only a name', () => {
      beforeEach(() => {
        show({ ...dune, year: null, coverUrl: null });
      });

      it('should show nothing besides its name and type', () => {
        const heading = result().getByRole('heading');

        expect(heading.parentElement).toHaveTextContent(/^DuneFilm$/);
        expect(result().getByRole('paragraph').children).toHaveLength(1);
      });

      it('should have a gradient for a cover', () => {
        expect(result().getByTestId('poster-fallback')).toBeInTheDocument();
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
        show({ ...dune, mediaType });
      });

      it(`should say "${label}"`, () => {
        expect(result().getByText(label)).toBeVisible();
      });
    });

    describe('when a name looks like HTML', () => {
      beforeEach(() => {
        show({ ...dune, name: '<img src=x onerror=alert(1)>' });
      });

      it('should show it as text', () => {
        expect(result().getByText('<img src=x onerror=alert(1)>')).toBeVisible();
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
});
