import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import type { ListSummary, Title } from '../../api/types';
import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { YourListsSection, type YourListsState } from './YourListsSection';

describe('YourListsSection', () => {
  const title = (id: string, name: string): Title => ({
    id,
    mediaType: 'movie',
    name,
    originalName: null,
    year: 2024,
    status: 'released',
    synopsis: null,
    coverUrl: null,
    genres: [],
    runtimeMinutes: null,
    score: null,
    completeness: 'basic',
    externalIds: {},
  });
  const list = (id: string, name: string, overrides: Partial<ListSummary> = {}): ListSummary => ({
    id,
    name,
    description: null,
    ranked: false,
    visibility: 'private',
    shareToken: null,
    itemCount: 0,
    covers: [],
    coverTitleId: null,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  });
  const best = list('l1', 'Best of 2025', {
    visibility: 'link',
    shareToken: 'q3Vb0nW1x9yTz8LmRk2PfA',
    itemCount: 8,
    covers: [title('t1', 'Dune: Part Two'), title('t2', 'Severance')],
  });
  const comfort = list('l2', 'Comfort rewatches', {
    itemCount: 1,
    covers: [title('t3', 'Paprika')],
  });

  const show = (state: YourListsState, words = undefined as typeof es | undefined) =>
    render(
      <MemoryRouter>
        {words ? (
          <WordsContext value={words}>
            <YourListsSection state={state} />
          </WordsContext>
        ) : (
          <YourListsSection state={state} />
        )}
      </MemoryRouter>,
    );
  const section = (name = 'Your lists') => within(screen.getByRole('region', { name }));
  const links = () =>
    section()
      .getAllByRole('link')
      .map((link) => [link.textContent, link.getAttribute('href')]);

  describe('YourListsSection', () => {
    describe('when nobody is signed in', () => {
      beforeEach(() => {
        show({ status: 'hidden' });
      });

      it('should show no row', () => {
        expect(screen.queryByRole('region')).toBeNull();
      });
    });

    describe('when the lists are loading', () => {
      beforeEach(() => {
        show({ status: 'loading' });
      });

      it('should hold their places, with no links', () => {
        expect([section().getByTestId('lists-skeleton'), section().queryByRole('link')]).toEqual([
          expect.any(HTMLElement),
          null,
        ]);
      });
    });

    describe('when they couldn’t be loaded', () => {
      let onRetry: ReturnType<typeof vi.fn<() => void>>;

      beforeEach(async () => {
        onRetry = vi.fn<() => void>();
        show({ status: 'error', message: 'Your lists couldn’t be loaded.', onRetry });
        await userEvent.click(section().getByRole('button', { name: 'Try again' }));
      });

      it('should say so and try again when asked', () => {
        expect(section().getByText('Your lists couldn’t be loaded.')).toBeVisible();
        expect(onRetry).toHaveBeenCalledOnce();
      });
    });

    describe('when the user has two lists', () => {
      beforeEach(() => {
        show({ status: 'ready', lists: [best, comfort] });
      });

      it('should link to each, with who can see it and its titles, then New list', () => {
        expect(links()).toEqual([
          ['See all', '/lists'],
          ['Best of 2025Link · 8 titles', '/lists/l1'],
          ['Comfort rewatchesOnly you · 1 title', '/lists/l2'],
          ['+New list', '/lists/new'],
        ]);
      });

      it('should name See all for what it opens', () => {
        expect(section().getByRole('link', { name: 'See all your lists' })).toBeVisible();
      });
    });

    describe('when the user has no lists', () => {
      beforeEach(() => {
        show({ status: 'ready', lists: [] });
      });

      it('should offer only to make the first, with no See all', () => {
        expect(links()).toEqual([['+Make your first list', '/lists/new']]);
      });
    });

    describe('when the words are Spanish', () => {
      beforeEach(() => {
        show({ status: 'ready', lists: [best, comfort] }, es);
      });

      it('should say it in Spanish', () => {
        expect(
          section('Tus listas')
            .getAllByRole('link')
            .map((link) => link.textContent),
        ).toEqual([
          'Ver todas',
          'Best of 2025Enlace · 8 títulos',
          'Comfort rewatchesSolo tú · 1 título',
          '+Nueva lista',
        ]);
      });
    });
  });
});
