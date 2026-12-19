import { render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { Adaptations as AdaptationsList, Title } from '../../api/types';
import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { Adaptations } from './Adaptations';

const title = (overrides: Partial<Title>): Title =>
  ({
    id: 'dune',
    mediaType: 'book',
    name: 'Dune',
    originalName: null,
    year: 1965,
    status: null,
    coverUrl: null,
    genres: [],
    score: null,
    completeness: 'basic',
    ...overrides,
  }) as Title;

describe('Adaptations', () => {
  let router: ReturnType<typeof createMemoryRouter>;

  const show = (
    adaptations: AdaptationsList,
    language: string | null = 'en-US',
    words: typeof es | null = null,
  ) => {
    router = createMemoryRouter([
      { path: '/', element: <Adaptations adaptations={adaptations} language={language} /> },
    ]);
    const page = <RouterProvider router={router} />;
    render(words ? <WordsContext value={words}>{page}</WordsContext> : page);
  };
  const region = (name: string) => screen.queryByRole('region', { name });

  describe('render', () => {
    describe('when a film is based on a book', () => {
      beforeEach(() => {
        show({ basedOn: [title({})], adaptations: [] });
      });

      it('should show it under "Based on", linking to its page', () => {
        const link = within(region('Based on') as HTMLElement).getByRole('link', {
          name: 'Dune 1965 · Book',
        });

        expect([link.getAttribute('href'), region('Adaptations')]).toEqual(['/title/dune', null]);
      });
    });

    describe('when a book has adaptations, one undated', () => {
      beforeEach(() => {
        show({
          basedOn: [],
          adaptations: [
            title({ id: 'd2', mediaType: 'movie', name: 'Dune: Part Two', year: 2024 }),
            title({ id: 'fhd', mediaType: 'tv', name: 'Frank Herbert’s Dune', year: null }),
          ],
        });
      });

      it('should list them in order under "Adaptations", each with what it is', () => {
        const links = within(region('Adaptations') as HTMLElement).getAllByRole('link');

        expect(links).toHaveLength(2);
        expect(links[0]).toHaveAccessibleName('Dune: Part Two 2024 · Film');
        expect(links[1]).toHaveAccessibleName('Frank Herbert’s Dune Series');
      });
    });

    describe('when there are none', () => {
      beforeEach(() => {
        show({ basedOn: [], adaptations: [] });
      });

      it('should show nothing', () => {
        expect(screen.queryAllByRole('region')).toEqual([]);
      });
    });

    describe('when the names are in Spanish, on a Spanish page', () => {
      beforeEach(() => {
        show(
          {
            basedOn: [],
            adaptations: [title({ id: 'd2', mediaType: 'movie', name: 'Dune: Parte dos' })],
          },
          'es-ES',
          es,
        );
      });

      it('should say it in Spanish, and mark the names with their language', () => {
        const link = within(region('Adaptaciones') as HTMLElement).getByRole('link', {
          name: 'Dune: Parte dos 1965 · Película',
        });

        expect(
          within(link).getByText('Dune: Parte dos', { ignore: '[aria-hidden] *' }),
        ).toHaveAttribute('lang', 'es-ES');
      });
    });

    describe('when the language of the names is unknown', () => {
      beforeEach(() => {
        show({ basedOn: [title({})], adaptations: [] }, null);
      });

      it("should leave them in the page's language", () => {
        expect(screen.getByText('Dune', { ignore: '[aria-hidden] *' })).not.toHaveAttribute('lang');
      });
    });
  });
});
