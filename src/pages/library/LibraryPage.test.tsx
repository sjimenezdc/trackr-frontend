import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { LibraryItem, LibraryPage as Page } from '../../api/types';
import { createSessionStore, type SessionStore } from '../../lib/session';
import { SessionContext } from '../../lib/sessionContext';
import { LibraryPage } from './LibraryPage';

describe('LibraryPage', () => {
  const NOW = Date.parse('2026-12-05T12:00:00Z');
  let router: ReturnType<typeof createMemoryRouter>;
  let user: ReturnType<typeof userEvent.setup>;
  let fetch: ReturnType<typeof vi.fn<typeof globalThis.fetch>>;
  let session: SessionStore;
  /** What the API answers, by the query it gets, in order. */
  let pages: Record<string, Page | number>;
  /** Content-Language of the answers, if any. */
  let language: string | undefined;

  const person = { id: '1', name: 'Ana', picture: null, language: 'en-US' };
  const item = (
    index: number,
    status: LibraryItem['entry']['status'] = 'planned',
  ): LibraryItem => ({
    entry: {
      titleId: `t${index}`,
      status,
      startedOn: null,
      finishedOn: null,
      notes: null,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
      currentPage: null,
      pageTotal: null,
      rating: null,
    },
    title: {
      id: `t${index}`,
      mediaType: index % 2 === 0 ? 'tv' : 'movie',
      name: `Title ${index}`,
      originalName: null,
      year: 2000 + index,
      status: 'released',
      synopsis: null,
      coverUrl: null,
      genres: [],
      runtimeMinutes: null,
      score: null,
      completeness: 'basic',
      externalIds: {},
    },
  });
  const STATUSES = ['in_progress', 'planned', 'completed', 'paused', 'dropped', 'repeating'];
  /** A status, and the order it is asked in: by activity, except planned (by added). */
  const query = (status: string) =>
    status === 'planned' ? 'status=planned' : `status=${status}&sort=activity`;
  /** The overview's requests: the first 20 of each status. */
  const SHELF_QUERIES = STATUSES.map((status) => `${query(status)}&limit=20`);
  /** What the API answers for the overview: these items, each in its status, the rest empty. */
  function shelves(items: LibraryItem[], more: string[] = []): Record<string, Page> {
    return Object.fromEntries(
      STATUSES.map((status) => [
        `${query(status)}&limit=20`,
        {
          items: items.filter(({ entry }) => entry.status === status),
          nextCursor: more.includes(status) ? 'more' : null,
        },
      ]),
    );
  }
  const requests = () => fetch.mock.calls.map(([url]) => String(url).replace('/v1/me/entries', ''));
  /** Where the titles shown link to, in order. */
  const cards = () =>
    screen.getAllByRole('link', { name: /^Title \d+/ }).map((link) => link.getAttribute('href'));
  const shelf = (name: string) => screen.getByRole('region', { name });

  function open(path = '/library', signedIn = true, signInOffered = true): void {
    if (signedIn) session.signIn(person);
    router = createMemoryRouter(
      [
        { path: '/library', element: <LibraryPage /> },
        { path: '/search', element: <p>Search</p> },
        { path: '/title/:id', element: <p>Title</p> },
      ],
      { initialEntries: [path] },
    );
    render(
      <SessionContext value={{ store: session, signInOffered }}>
        <RouterProvider router={router} />
      </SessionContext>,
    );
  }

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    user = userEvent.setup();
    session = createSessionStore();
    pages = shelves([
      item(1, 'in_progress'),
      item(2, 'completed'),
      item(3, 'paused'),
      item(4, 'dropped'),
    ]);
    language = undefined;
    fetch = vi.fn<typeof globalThis.fetch>(async (input) => {
      const query = new URL(String(input), 'http://x').search.replace(/^\?/, '');
      const answer = pages[query];
      if (answer === undefined) return new Promise<Response>(() => {});
      return typeof answer === 'number'
        ? new Response(JSON.stringify({ title: 'Error', status: answer }), {
            status: answer,
            headers: { 'content-type': 'application/problem+json' },
          })
        : new Response(JSON.stringify(answer), {
            headers: {
              'content-type': 'application/json',
              ...(language && { 'content-language': language }),
            },
          });
    });
    vi.stubGlobal('fetch', fetch);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('LibraryPage', () => {
    describe('when nobody is signed in', () => {
      beforeEach(() => {
        open('/library', false);
      });

      it('should offer to sign in, without asking the API', () => {
        expect(screen.getByRole('button', { name: 'Sign in' })).toHaveAttribute(
          'popovertarget',
          'sign-in',
        );
        expect(fetch).not.toHaveBeenCalled();
      });

      it('should have no status bar', () => {
        expect(screen.queryByRole('navigation', { name: 'Statuses' })).toBeNull();
      });
    });

    describe('when nobody can sign in', () => {
      beforeEach(() => {
        open('/library', false, false);
      });

      it('should say what will be here', () => {
        expect(screen.getByText(/The titles you track will show up here/)).toBeVisible();
        expect(screen.queryByRole('button')).toBeNull();
      });
    });

    describe('when it is not known yet whether someone is signed in', () => {
      beforeEach(() => {
        session = createSessionStore({ status: 'unknown' });
        open('/library', false);
      });

      it('should be loading: no Sign in flashes, and nothing is asked', () => {
        expect(screen.getByTestId('library-skeleton')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
        expect(fetch).not.toHaveBeenCalled();
      });
    });

    describe('when the shelves are loading', () => {
      beforeEach(() => {
        pages = {};
        open();
      });

      it('should hold their place', () => {
        expect(screen.getByTestId('library-skeleton')).toBeInTheDocument();
      });
    });

    describe('when the list has titles', () => {
      beforeEach(async () => {
        open();
        await screen.findAllByRole('heading', { level: 2 });
      });

      it('should ask for the first 20 of each status at once, with no token: the browser sends the cookie', () => {
        expect(requests()).toEqual(SHELF_QUERIES.map((query) => `?${query}`));
        expect(fetch).toHaveBeenCalledWith(
          '/v1/me/entries?status=in_progress&sort=activity&limit=20',
          {
            headers: { accept: 'application/json' },
            signal: expect.any(AbortSignal),
          },
        );
      });

      it('should show a shelf for each main status with titles, then one list for the others', () => {
        expect(
          screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
        ).toEqual(['In progress', 'Completed', 'Paused and dropped']);
      });

      it('should show each title on its shelf, with its type and year, linking to its page', () => {
        expect(
          within(shelf('In progress')).getByRole('link', { name: 'Title 1 Film · 2001' }),
        ).toHaveAttribute('href', '/title/t1');
        expect(
          within(shelf('Completed')).getByRole('link', { name: 'Title 2 Series · 2002' }),
        ).toHaveAttribute('href', '/title/t2');
      });

      it('should say how many each shelf has', () => {
        expect(shelf('In progress')).toHaveTextContent('1 title');
      });

      it('should offer to see all of each shelf', () => {
        expect(
          within(shelf('Completed')).getByRole('link', { name: 'See all completed ›' }),
        ).toHaveAttribute('href', '/library?status=completed');
      });

      it('should say the status of each in the other list', () => {
        expect(
          within(shelf('Paused and dropped')).getByRole('link', { name: 'Title 3 Paused' }),
        ).toHaveAttribute('href', '/title/t3');
        expect(
          within(shelf('Paused and dropped')).getByRole('link', { name: 'Title 4 Dropped' }),
        ).toHaveAttribute('href', '/title/t4');
      });

      it('should have a bar that jumps to each status, with its count', () => {
        const bar = screen.getByRole('navigation', { name: 'Statuses' });

        expect(
          within(bar)
            .getAllByRole('link')
            .map((link) => [link.textContent, link.getAttribute('href')]),
        ).toEqual([
          ['In progress 1', '#shelf-in_progress'],
          ['Completed 1', '#shelf-completed'],
          ['Paused 1', '#shelf-rest'],
          ['Dropped 1', '#shelf-rest'],
        ]);
      });

      it('should not offer more', () => {
        expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
      });
    });

    describe('when some titles are rated', () => {
      const rated = (index: number, status: LibraryItem['entry']['status'], value: number) => {
        const one = item(index, status);
        return { ...one, entry: { ...one.entry, rating: { value, parts: { story: 4 } } } };
      };

      beforeEach(async () => {
        pages = shelves([
          rated(1, 'in_progress', 9),
          item(2, 'completed'),
          rated(3, 'paused', 6),
          item(4, 'dropped'),
        ]);
        open();
        await screen.findAllByRole('heading', { level: 2 });
      });

      it("should show a rated title's stars on its cover, read once after its name", () => {
        const card = within(shelf('In progress')).getByRole('link', {
          name: 'Title 1 4,5 stars Film · 2001',
        });

        expect(card).toHaveTextContent('★ 4,5');
      });

      it('should show nothing on an unrated cover', () => {
        expect(
          within(shelf('Completed')).getByRole('link', { name: 'Title 2 Series · 2002' }),
        ).not.toHaveTextContent('★');
      });

      it('should add the stars after the status in the other list, only when rated', () => {
        expect(
          within(shelf('Paused and dropped')).getByRole('link', {
            name: 'Title 3 Paused · 3 stars',
          }),
        ).toHaveTextContent('Paused · ★ 3');
        expect(
          within(shelf('Paused and dropped')).getByRole('link', { name: 'Title 4 Dropped' }),
        ).toBeVisible();
      });
    });

    describe('when the list has one status only', () => {
      beforeEach(async () => {
        pages = shelves([item(1, 'planned'), item(2, 'planned')]);
        open();
        await screen.findByRole('heading', { level: 2 });
      });

      it('should show its shelf, without the bar', () => {
        expect(cards()).toEqual(['/title/t1', '/title/t2']);
        expect(screen.queryByRole('navigation', { name: 'Statuses' })).toBeNull();
      });
    });

    describe('when a status has more than came', () => {
      beforeEach(async () => {
        pages = shelves(
          [item(1, 'in_progress'), item(2, 'completed'), item(3, 'paused')],
          ['completed', 'paused'],
        );
        open();
        await screen.findAllByRole('heading', { level: 2 });
      });

      it('should say there are more', () => {
        expect(screen.getByRole('navigation', { name: 'Statuses' })).toHaveTextContent(
          'Completed 1+',
        );
        expect(shelf('Completed')).toHaveTextContent('1+ titles');
      });

      it('should offer to see all of a status in the other list', () => {
        expect(screen.getByRole('link', { name: 'See all paused ›' })).toHaveAttribute(
          'href',
          '/library?status=paused',
        );
      });
    });

    describe.each([
      ['with the pages of their edition', 120, 864, 'Page 120 of 864'],
      ['with only the typical count', 120, null, 'Page 120 of about 660'],
      ['without a page', null, null, 'Book · 1876'],
    ])('when the list has a book %s', (_label, currentPage, pageTotal, facts) => {
      beforeEach(async () => {
        const book: LibraryItem = {
          entry: { ...item(3).entry, titleId: 'ak', status: 'in_progress', currentPage, pageTotal },
          title: {
            id: 'ak',
            mediaType: 'book',
            name: 'Anna Karenina',
            originalName: null,
            year: 1876,
            status: null,
            synopsis: null,
            coverUrl: null,
            genres: [],
            score: null,
            completeness: 'basic',
            externalIds: {},
            pageCount: 660,
            series: null,
          },
        };
        pages = shelves([book]);
        open();
        await screen.findByRole('heading', { level: 2 });
      });

      it(`should say "${facts}"`, () => {
        expect(screen.getByRole('link', { name: /^Anna Karenina/ })).toHaveAccessibleName(
          `Anna Karenina ${facts}`,
        );
      });
    });

    describe.each([
      [
        'started, with a next episode',
        'in_progress',
        {
          watchedCount: 3,
          airedCount: 62,
          next: { season: 1, episode: 4, name: null, airDate: '2008-02-10' },
        },
        'Next: S1 · E4',
      ],
      [
        'caught up, with nothing aired next',
        'in_progress',
        { watchedCount: 8, airedCount: 8, next: null },
        '8 / 8 episodes',
      ],
      ['finished', 'completed', { watchedCount: 62, airedCount: 62, next: null }, 'Series · 2002'],
      [
        'not started',
        'planned',
        {
          watchedCount: 0,
          airedCount: 62,
          next: { season: 1, episode: 1, name: null, airDate: '2008-01-20' },
        },
        'Series · 2002',
      ],
    ] as const)('when the list has a series %s', (_label, status, progress, facts) => {
      beforeEach(async () => {
        pages = shelves([{ ...item(2, status), progress }]);
        open();
        await screen.findAllByRole('heading', { level: 2 });
      });

      it(`should say "${facts}"`, () => {
        expect(screen.getByRole('link', { name: /^Title 2/ })).toHaveAccessibleName(
          `Title 2 ${facts}`,
        );
      });
    });

    describe('when the list is in Spanish', () => {
      beforeEach(async () => {
        language = 'es-ES';
        open();
        await screen.findAllByRole('heading', { level: 2 });
      });

      it('should mark the names with it, for screen readers', () => {
        expect(screen.getByText('Title 1', { selector: '[lang]' })).toHaveAttribute(
          'lang',
          'es-ES',
        );
        expect(screen.getByText('Title 3', { selector: '[lang]' })).toHaveAttribute(
          'lang',
          'es-ES',
        );
      });
    });

    describe('when the list is empty', () => {
      beforeEach(() => {
        pages = shelves([]);
        open();
      });

      it('should say so, with a way to find titles', async () => {
        expect(
          await screen.findByText('Your list is empty. Find a title to add it.'),
        ).toBeVisible();
        expect(screen.getByRole('link', { name: 'Search titles' })).toHaveAttribute(
          'href',
          '/search',
        );
      });
    });

    describe('when a status fails to load', () => {
      beforeEach(async () => {
        pages['status=completed&sort=activity&limit=20'] = 500;
        open();
        await screen.findByRole('alert');
      });

      it('should say so, with a way to try again', () => {
        expect(screen.getByRole('alert')).toHaveTextContent('Your list couldn’t be loaded.');
        expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible();
      });

      describe('when Try again is pressed and it works', () => {
        beforeEach(async () => {
          pages = shelves([item(1, 'in_progress')]);
          fetch.mockClear();
          await user.click(screen.getByRole('button', { name: 'Try again' }));
          await screen.findByRole('heading', { level: 2 });
        });

        it('should ask for all of them again, and show them', () => {
          expect(requests()).toEqual(SHELF_QUERIES.map((query) => `?${query}`));
          expect(cards()).toEqual(['/title/t1']);
        });
      });
    });

    describe('when the status in the address is not one', () => {
      beforeEach(async () => {
        open('/library?status=watched');
        await screen.findAllByRole('heading', { level: 2 });
      });

      it('should show the shelves', () => {
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Library');
        expect(requests()).toEqual(SHELF_QUERIES.map((query) => `?${query}`));
      });
    });

    describe('when See all is pressed', () => {
      beforeEach(async () => {
        pages['status=completed&sort=activity'] = {
          items: [item(2, 'completed')],
          nextCursor: null,
        };
        open();
        await screen.findAllByRole('heading', { level: 2 });
        await user.click(screen.getByRole('link', { name: 'See all completed ›' }));
        await screen.findByRole('heading', { level: 1, name: 'Completed' });
      });

      it('should open that status, as a page of its own', () => {
        expect(router.state.location.search).toBe('?status=completed');
        expect(router.state.historyAction).toBe('PUSH');
      });
    });

    describe('when a status is in the address', () => {
      beforeEach(async () => {
        pages = {
          'status=paused&sort=activity': {
            items: [item(3, 'paused'), item(5, 'paused')],
            nextCursor: null,
          },
        };
        open('/library?status=paused');
        await screen.findByRole('link', { name: /^Title 3/ });
      });

      it('should ask for that status only', () => {
        expect(requests()).toEqual(['?status=paused&sort=activity']);
      });

      it('should be named after it', () => {
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Paused');
        expect(document.title).toBe('Paused · Library · Trackr');
      });

      it('should show its titles in order', () => {
        expect(cards()).toEqual(['/title/t3', '/title/t5']);
      });

      it('should lead back to the shelves', () => {
        expect(screen.getByRole('link', { name: '‹ Library' })).toHaveAttribute('href', '/library');
      });

      it('should have no status bar', () => {
        expect(screen.queryByRole('navigation', { name: 'Statuses' })).toBeNull();
      });
    });

    describe('when a status has nothing', () => {
      beforeEach(() => {
        pages = { 'status=dropped&sort=activity': { items: [], nextCursor: null } };
        open('/library?status=dropped');
      });

      it('should say so, with a way to see all', async () => {
        expect(await screen.findByText('Nothing dropped right now.')).toBeVisible();
        expect(screen.getByRole('link', { name: 'Show all' })).toHaveAttribute('href', '/library');
      });
    });

    describe('when the status in the address fails to load', () => {
      beforeEach(() => {
        pages = { 'status=dropped&sort=activity': 500 };
        open('/library?status=dropped');
      });

      it('should say so, with a way to try again', async () => {
        expect(await screen.findByRole('alert')).toHaveTextContent('Your list couldn’t be loaded.');
        expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible();
      });
    });

    describe('when a status has more', () => {
      beforeEach(async () => {
        pages = {
          'status=planned': { items: [item(1)], nextCursor: 'c1' },
          'status=planned&cursor=c1': { items: [item(2)], nextCursor: 'c2' },
          'status=planned&cursor=c2': { items: [item(3)], nextCursor: null },
        };
        open('/library?status=planned');
        await screen.findByRole('link', { name: /^Title 1/ });
      });

      it('should offer it', () => {
        expect(screen.getByRole('button', { name: 'Load more' })).toBeEnabled();
      });

      describe('when Load more is pressed until the end', () => {
        beforeEach(async () => {
          await user.click(screen.getByRole('button', { name: 'Load more' }));
          await screen.findByRole('link', { name: /^Title 2/ });
          await user.click(screen.getByRole('button', { name: 'Load more' }));
          await screen.findByRole('link', { name: /^Title 3/ });
        });

        it('should add each page after the last, once, of that status', () => {
          expect(cards()).toEqual(['/title/t1', '/title/t2', '/title/t3']);
          expect(requests()).toEqual([
            '?status=planned',
            '?status=planned&cursor=c1',
            '?status=planned&cursor=c2',
          ]);
        });

        it('should offer no more', () => {
          expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
        });
      });

      describe('when the next page is loading', () => {
        beforeEach(async () => {
          delete pages['status=planned&cursor=c1'];
          await user.click(screen.getByRole('button', { name: 'Load more' }));
        });

        it('should say so, and not ask twice', () => {
          expect(screen.getByRole('button', { name: 'Loading…' })).toBeDisabled();
        });
      });

      describe('when the next page fails', () => {
        beforeEach(async () => {
          pages['status=planned&cursor=c1'] = 500;
          await user.click(screen.getByRole('button', { name: 'Load more' }));
          await screen.findByRole('alert');
        });

        it('should say so, and keep what is shown', () => {
          expect(screen.getByRole('alert')).toHaveTextContent(
            'The rest of your list couldn’t be loaded.',
          );
          expect(cards()).toEqual(['/title/t1']);
        });

        describe('when Try again is pressed and it works', () => {
          beforeEach(async () => {
            pages['status=planned&cursor=c1'] = { items: [item(2)], nextCursor: null };
            await user.click(screen.getByRole('button', { name: 'Try again' }));
            await screen.findByRole('link', { name: /^Title 2/ });
          });

          it('should add the page', () => {
            expect(cards()).toEqual(['/title/t1', '/title/t2']);
            expect(screen.queryByRole('alert')).toBeNull();
          });
        });
      });

      describe('when another status is opened while more is loading', () => {
        beforeEach(async () => {
          delete pages['status=planned&cursor=c1'];
          await user.click(screen.getByRole('button', { name: 'Load more' }));
          pages['status=paused&sort=activity'] = { items: [item(9, 'paused')], nextCursor: null };
          await act(() => router.navigate('/library?status=paused'));
          await screen.findByRole('link', { name: /^Title 9/ });
        });

        it('should stop loading the old list', () => {
          const call = fetch.mock.calls.find(([url]) => String(url).includes('cursor=c1'));

          expect(call?.[1]?.signal?.aborted).toBe(true);
        });
      });

      describe('when another status is opened after loading more', () => {
        beforeEach(async () => {
          await user.click(screen.getByRole('button', { name: 'Load more' }));
          await screen.findByRole('link', { name: /^Title 2/ });
          pages['status=paused&sort=activity'] = { items: [item(9, 'paused')], nextCursor: null };
          await act(() => router.navigate('/library?status=paused'));
          await screen.findByRole('link', { name: /^Title 9/ });
        });

        it('should show only the new list', () => {
          expect(cards()).toEqual(['/title/t9']);
        });
      });
    });

    describe('when the user signs out', () => {
      beforeEach(async () => {
        open();
        await screen.findAllByRole('heading', { level: 2 });
        act(() => session.signOut());
      });

      it('should remove the list at once', () => {
        expect(screen.queryByRole('link', { name: /^Title 1/ })).toBeNull();
        expect(screen.getByRole('button', { name: 'Sign in' })).toBeVisible();
      });
    });
  });
});
