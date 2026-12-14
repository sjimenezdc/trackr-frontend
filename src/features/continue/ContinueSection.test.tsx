import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import type { BookContinueItem, SeriesContinueItem } from '../../api/types';
import { SIGN_IN_PANEL_ID } from '../../lib/sessionContext';
import { ContinueSection, type ContinueState } from './ContinueSection';

describe('ContinueSection', () => {
  const item = (
    id: string,
    name: string,
    overrides: Partial<SeriesContinueItem> = {},
  ): SeriesContinueItem => ({
    kind: 'episodes',
    title: {
      id,
      mediaType: 'tv',
      name,
      originalName: null,
      year: 2008,
      status: 'finished',
      synopsis: null,
      coverUrl: null,
      genres: [],
      score: null,
      completeness: 'full',
      externalIds: {},
    },
    watchedCount: 3,
    airedCount: 62,
    next: { season: 1, episode: 4, name: 'Cancer Man', airDate: '2008-02-17' },
    ...overrides,
  });
  const breakingBad = item('bb', 'Breaking Bad');
  const severance = item('sev', 'Severance', {
    watchedCount: 9,
    airedCount: 10,
    next: { season: 2, episode: 10, name: null, airDate: '2025-03-21' },
  });

  const show = (state: ContinueState) =>
    render(
      <MemoryRouter>
        <ContinueSection state={state} />
      </MemoryRouter>,
    );
  const section = () => within(screen.getByRole('region', { name: 'Continue' }));

  describe('ContinueSection', () => {
    describe('when nobody is signed in and sign-in is offered', () => {
      beforeEach(() => {
        show({ status: 'signedOut', canSignIn: true });
      });

      it('should say what signing in gives', () => {
        expect(section().getByText(/Sign in to see the series you are watching/)).toBeVisible();
      });

      it('should open the sign-in panel with its button', () => {
        expect(section().getByRole('button', { name: 'Sign in' })).toHaveAttribute(
          'popovertarget',
          SIGN_IN_PANEL_ID,
        );
      });

      it('should have no cards, and no See all', () => {
        expect([section().queryByRole('article'), section().queryByRole('link')]).toEqual([
          null,
          null,
        ]);
      });
    });

    describe('when nobody can sign in', () => {
      beforeEach(() => {
        show({ status: 'signedOut', canSignIn: false });
      });

      it('should not offer it', () => {
        expect(section().queryByRole('button')).toBeNull();
        expect(section().getByText(/Nothing to continue yet/)).toBeVisible();
      });
    });

    describe('when it is loading', () => {
      beforeEach(() => {
        show({ status: 'loading' });
      });

      it('should hold the place of the cards, hidden from screen readers', () => {
        expect(section().getByTestId('continue-skeleton')).toHaveAttribute('aria-busy', 'true');
        expect(section().queryByRole('article')).toBeNull();
      });
    });

    describe('when it could not be loaded', () => {
      let onRetry: ReturnType<typeof vi.fn<() => void>>;

      beforeEach(() => {
        onRetry = vi.fn<() => void>();
        show({ status: 'error', message: 'It couldn’t be loaded.', onRetry });
      });

      it('should say so', () => {
        expect(section().getByRole('alert')).toHaveTextContent('It couldn’t be loaded.');
      });

      describe('when Try again is pressed', () => {
        beforeEach(async () => {
          await userEvent.click(section().getByRole('button', { name: 'Try again' }));
        });

        it('should try again', () => {
          expect(onRetry).toHaveBeenCalledTimes(1);
        });
      });
    });

    describe('when there is nothing to continue', () => {
      beforeEach(() => {
        show({ status: 'ready', items: [], language: 'en-US' });
      });

      it('should say when series show up', () => {
        expect(section().getByText(/when they have an episode next/)).toBeVisible();
      });

      it('should not offer to see all', () => {
        expect(section().queryByRole('link')).toBeNull();
      });
    });

    describe('when there are series', () => {
      beforeEach(() => {
        show({ status: 'ready', items: [breakingBad, severance], language: 'en-US' });
      });

      it('should list them in order', () => {
        const items = section().getAllByRole('listitem');

        expect(items.map((li) => within(li).getByRole('heading').textContent)).toEqual([
          'Breaking Bad',
          'Severance',
        ]);
      });

      it('should offer to see all', () => {
        expect(section().getByRole('link', { name: /^See all/ })).toHaveAttribute(
          'href',
          '/library',
        );
      });
    });
  });

  describe('ContinueCard', () => {
    describe('when the names are in Spanish', () => {
      beforeEach(() => {
        show({ status: 'ready', items: [breakingBad], language: 'es-ES' });
      });

      it('should mark the name with it, for screen readers', () => {
        expect(section().getByRole('link', { name: 'Breaking Bad' })).toHaveAttribute(
          'lang',
          'es-ES',
        );
      });
    });

    describe('when the next episode has a name', () => {
      beforeEach(() => {
        show({ status: 'ready', items: [breakingBad], language: 'en-US' });
      });

      it('should say what it is, and which episode is next', () => {
        const card = within(section().getByRole('article'));

        expect(card.getByText('Series')).toBeVisible();
        expect(card.getByText('S1 · E4 · Cancer Man')).toBeVisible();
      });

      it('should have one link, to its page', () => {
        const links = within(section().getByRole('article')).getAllByRole('link');

        expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
          ['Breaking Bad', '/title/bb'],
        ]);
      });

      it('should show how much is watched of what aired, in words too', () => {
        const bar = section().getByRole('progressbar', {
          name: 'Breaking Bad: 3 of 62 episodes watched',
        });

        expect([bar.getAttribute('value'), bar.getAttribute('max')]).toEqual(['3', '62']);
      });
    });

    describe('when the next episode has no name', () => {
      beforeEach(() => {
        show({ status: 'ready', items: [severance], language: 'en-US' });
      });

      it('should say only where it is', () => {
        expect(within(section().getByRole('article')).getByText('S2 · E10')).toBeVisible();
      });
    });

    describe('when it is an anime', () => {
      beforeEach(() => {
        const anime = item('a', 'Frieren');
        show({
          status: 'ready',
          items: [
            {
              ...anime,
              title: { ...anime.title, mediaType: 'anime', format: 'series', runtimeMinutes: null },
            },
          ],
          language: 'en-US',
        });
      });

      it('should say so', () => {
        expect(within(section().getByRole('article')).getByText('Anime')).toBeVisible();
      });
    });

    describe.each([
      ['with the pages of your edition', 120, 605, 'Page 120 of 605', true],
      ['with only the typical count', 120, null, 'Page 120 of about 660', false],
      ['without a page', null, null, 'Reading', false],
    ])('when it is a book %s', (_label, currentPage, pageTotal, text, hasBar) => {
      beforeEach(() => {
        const book: BookContinueItem = {
          kind: 'pages',
          title: {
            ...breakingBad.title,
            id: 'ak',
            mediaType: 'book',
            name: 'Anna Karenina',
            pageCount: 660,
            series: null,
          },
          currentPage,
          pageTotal,
        };
        show({ status: 'ready', items: [book], language: 'en-US' });
      });

      it(`should say "${text}"`, () => {
        const card = within(section().getByRole('article'));

        expect(card.getByText('Book')).toBeVisible();
        expect(card.getByText(text)).toBeVisible();
      });

      it(`should ${hasBar ? '' : 'not '}show a bar`, () => {
        expect(section().queryAllByRole('progressbar')).toHaveLength(hasBar ? 1 : 0);
      });
    });

    describe('when the website is in Spanish', () => {
      let card: (name: string) => ReturnType<typeof within>;

      beforeEach(() => {
        const book = (id: string, pageTotal: number | null): BookContinueItem => ({
          kind: 'pages',
          title: {
            ...breakingBad.title,
            id,
            mediaType: 'book',
            name: id,
            pageCount: 660,
            series: null,
          },
          currentPage: 120,
          pageTotal,
        });
        render(
          <WordsContext value={es}>
            <MemoryRouter>
              <ContinueSection
                state={{
                  status: 'ready',
                  items: [breakingBad, severance, book('ak', null), book('dune', 605)],
                  language: 'es-ES',
                }}
              />
            </MemoryRouter>
          </WordsContext>,
        );
        const region = within(screen.getByRole('region', { name: 'Continuar' }));
        card = (name) => within(region.getByRole('link', { name }).closest('article')!);
      });

      it('should say where you are in Spanish', () => {
        expect(card('Severance').getByText('T2 · E10')).toBeVisible();
        expect(card('Severance').getByText('Serie')).toBeVisible();
        expect(card('ak').getByText('Página 120 de unas 660')).toBeVisible();
      });

      it('should name the bars in Spanish', () => {
        expect(
          card('Severance').getByRole('progressbar', {
            name: 'Severance: 9 de 10 episodios vistos',
          }),
        ).toBeInTheDocument();
        expect(
          card('dune').getByRole('progressbar', { name: 'dune: página 120 de 605' }),
        ).toBeInTheDocument();
      });

      it('should offer to see all, in Spanish', () => {
        expect(
          screen.getByRole('link', { name: 'Ver todo lo que estás leyendo y viendo' }),
        ).toHaveTextContent('Ver todo');
      });
    });

    describe('when the website is in Spanish and nobody is signed in', () => {
      beforeEach(() => {
        render(
          <WordsContext value={es}>
            <MemoryRouter>
              <ContinueSection state={{ status: 'signedOut', canSignIn: false }} />
            </MemoryRouter>
          </WordsContext>,
        );
      });

      it('should say what will show up, in Spanish', () => {
        expect(screen.getByText(/^Aún no hay nada que continuar/)).toBeVisible();
      });
    });

    describe('when a book has the pages of your edition', () => {
      beforeEach(() => {
        const book: BookContinueItem = {
          kind: 'pages',
          title: {
            ...breakingBad.title,
            id: 'ak',
            mediaType: 'book',
            name: 'Anna Karenina',
            pageCount: 660,
            series: null,
          },
          currentPage: 120,
          pageTotal: 605,
        };
        show({ status: 'ready', items: [book], language: 'en-US' });
      });

      it('should say on the bar how far it is read', () => {
        const bar = section().getByRole('progressbar', { name: 'Anna Karenina: page 120 of 605' });

        expect([bar.getAttribute('value'), bar.getAttribute('max')]).toEqual(['120', '605']);
      });
    });
  });
});
