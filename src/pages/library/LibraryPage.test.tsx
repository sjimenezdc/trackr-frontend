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
  const requests = () => fetch.mock.calls.map(([url]) => String(url));
  const names = () => screen.getAllByRole('heading', { level: 2 }).map((name) => name.textContent);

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
    pages = { '': { items: [item(1, 'in_progress'), item(2, 'completed')], nextCursor: null } };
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
    describe('when the list is in Spanish', () => {
      beforeEach(async () => {
        language = 'es-ES';
        open();
        await screen.findAllByRole('link', { name: /^Title/ });
      });

      it('should mark the names with it, for screen readers', () => {
        expect(
          screen.getAllByRole('link', { name: /^Title/ }).map((link) => link.getAttribute('lang')),
        ).toEqual(['es-ES', 'es-ES']);
      });
    });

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

      it('should have no filter', () => {
        expect(screen.queryByRole('group', { name: 'Status' })).toBeNull();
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

    describe('when the list is loading', () => {
      beforeEach(() => {
        pages = {};
        open();
      });

      it('should hold its place', () => {
        expect(screen.getByTestId('library-skeleton')).toBeInTheDocument();
      });
    });

    describe('when the list has titles', () => {
      beforeEach(async () => {
        open();
        await screen.findAllByRole('heading', { level: 2 });
      });

      it('should ask for the list, with no token: the browser sends the cookie', () => {
        expect(fetch).toHaveBeenCalledWith('/v1/me/entries', {
          headers: { accept: 'application/json' },
          signal: expect.any(AbortSignal),
        });
      });

      it('should show them in order, each with its type, year and status', () => {
        const rows = screen.getAllByRole('listitem');

        expect(
          rows.map((row) => [
            within(row).getByRole('heading').textContent,
            within(row).getByText(/·/).textContent,
          ]),
        ).toEqual([
          ['Title 1', 'Film · 2001 · In progress'],
          ['Title 2', 'Series · 2002 · Completed'],
        ]);
      });

      it('should link each to its page', () => {
        expect(screen.getByRole('link', { name: 'Title 1' })).toHaveAttribute('href', '/title/t1');
      });

      it('should have All chosen', () => {
        expect(screen.getByRole('radio', { name: 'All' })).toBeChecked();
      });

      it('should not offer more', () => {
        expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
      });
    });

    describe.each([
      ['with the pages of their edition', 120, 864, 'Book · 1876 · Repeating · Page 120 of 864'],
      ['with only the typical count', 120, null, 'Book · 1876 · Repeating · Page 120 of about 660'],
      ['without a page', null, null, 'Book · 1876 · Repeating'],
    ])('when the list has a book %s', (_label, currentPage, pageTotal, facts) => {
      beforeEach(async () => {
        const book: LibraryItem = {
          entry: { ...item(3).entry, titleId: 'ak', status: 'repeating', currentPage, pageTotal },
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
        pages = { '': { items: [book], nextCursor: null } };
        open();
        await screen.findAllByRole('heading', { level: 2 });
      });

      it(`should say "${facts}"`, () => {
        expect(within(screen.getByRole('listitem')).getByText(/·/)).toHaveTextContent(facts);
      });
    });

    describe('when a status is in the address', () => {
      beforeEach(async () => {
        pages = { 'status=paused': { items: [item(3, 'paused')], nextCursor: null } };
        open('/library?status=paused');
        await screen.findByRole('heading', { level: 2 });
      });

      it('should ask for that status only', () => {
        expect(requests()).toEqual(['/v1/me/entries?status=paused']);
      });

      it('should have it chosen, and not repeat it on each row', () => {
        expect(screen.getByRole('radio', { name: 'Paused' })).toBeChecked();
        expect(within(screen.getByRole('listitem')).getByText(/·/)).toHaveTextContent(
          /^Film · 2003$/,
        );
      });
    });

    describe('when the status in the address is not one', () => {
      beforeEach(async () => {
        open('/library?status=watched');
        await screen.findAllByRole('heading', { level: 2 });
      });

      it('should ask for all', () => {
        expect(requests()).toEqual(['/v1/me/entries']);
      });

      it('should have All chosen', () => {
        expect(screen.getByRole('radio', { name: 'All' })).toBeChecked();
      });
    });

    describe('when a status is chosen', () => {
      beforeEach(async () => {
        pages['status=completed'] = { items: [item(2, 'completed')], nextCursor: null };
        open();
        await screen.findAllByRole('heading', { level: 2 });
        await user.click(screen.getByRole('radio', { name: 'Completed' }));
        await screen.findByText('Series · 2002');
      });

      it('should show only those', () => {
        expect(names()).toEqual(['Title 2']);
      });

      it('should put it in the address, without adding to the history', () => {
        expect(router.state.location.search).toBe('?status=completed');
        expect(router.state.historyAction).toBe('REPLACE');
      });
    });

    describe('when the list is empty', () => {
      beforeEach(() => {
        pages = { '': { items: [], nextCursor: null } };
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

    describe('when a status has nothing', () => {
      beforeEach(() => {
        pages = { 'status=dropped': { items: [], nextCursor: null } };
        open('/library?status=dropped');
      });

      it('should say so', async () => {
        expect(await screen.findByText('Nothing dropped on your list.')).toBeVisible();
      });
    });

    describe('when the list fails to load', () => {
      beforeEach(() => {
        pages = { '': 500 };
        open();
      });

      it('should say so, with a way to try again', async () => {
        expect(await screen.findByRole('alert')).toHaveTextContent('Your list couldn’t be loaded.');
        expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible();
      });
    });

    describe('when there is more', () => {
      beforeEach(async () => {
        pages = {
          '': { items: [item(1)], nextCursor: 'c1' },
          'cursor=c1': { items: [item(2)], nextCursor: 'c2' },
          'cursor=c2': { items: [item(3)], nextCursor: null },
        };
        open();
        await screen.findByRole('heading', { level: 2 });
      });

      it('should offer it', () => {
        expect(screen.getByRole('button', { name: 'Load more' })).toBeEnabled();
      });

      describe('when Load more is pressed until the end', () => {
        beforeEach(async () => {
          await user.click(screen.getByRole('button', { name: 'Load more' }));
          await screen.findByRole('heading', { name: 'Title 2' });
          await user.click(screen.getByRole('button', { name: 'Load more' }));
          await screen.findByRole('heading', { name: 'Title 3' });
        });

        it('should add each page after the last, once', () => {
          expect(names()).toEqual(['Title 1', 'Title 2', 'Title 3']);
          expect(requests()).toEqual([
            '/v1/me/entries',
            '/v1/me/entries?cursor=c1',
            '/v1/me/entries?cursor=c2',
          ]);
        });

        it('should offer no more', () => {
          expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
        });
      });

      describe('when the next page is loading', () => {
        beforeEach(async () => {
          delete pages['cursor=c1'];
          await user.click(screen.getByRole('button', { name: 'Load more' }));
        });

        it('should say so, and not ask twice', () => {
          expect(screen.getByRole('button', { name: 'Loading…' })).toBeDisabled();
        });
      });

      describe('when the next page fails', () => {
        beforeEach(async () => {
          pages['cursor=c1'] = 500;
          await user.click(screen.getByRole('button', { name: 'Load more' }));
          await screen.findByRole('alert');
        });

        it('should say so, and keep what is shown', () => {
          expect(screen.getByRole('alert')).toHaveTextContent(
            'The rest of your list couldn’t be loaded.',
          );
          expect(names()).toEqual(['Title 1']);
        });

        describe('when Try again is pressed and it works', () => {
          beforeEach(async () => {
            pages['cursor=c1'] = { items: [item(2)], nextCursor: null };
            await user.click(screen.getByRole('button', { name: 'Try again' }));
            await screen.findByRole('heading', { name: 'Title 2' });
          });

          it('should add the page', () => {
            expect(names()).toEqual(['Title 1', 'Title 2']);
            expect(screen.queryByRole('alert')).toBeNull();
          });
        });
      });

      describe('when another status is chosen while more is loading', () => {
        beforeEach(async () => {
          delete pages['cursor=c1'];
          await user.click(screen.getByRole('button', { name: 'Load more' }));
          pages['status=paused'] = { items: [item(9, 'paused')], nextCursor: null };
          await user.click(screen.getByRole('radio', { name: 'Paused' }));
          await screen.findByRole('heading', { name: 'Title 9' });
        });

        it('should stop loading the old list', () => {
          const call = fetch.mock.calls.find(([url]) => String(url).includes('cursor=c1'));

          expect(call?.[1]?.signal?.aborted).toBe(true);
        });
      });

      describe('when another status is chosen after loading more', () => {
        beforeEach(async () => {
          await user.click(screen.getByRole('button', { name: 'Load more' }));
          await screen.findByRole('heading', { name: 'Title 2' });
          pages['status=paused'] = { items: [item(9, 'paused')], nextCursor: null };
          await user.click(screen.getByRole('radio', { name: 'Paused' }));
          await screen.findByRole('heading', { name: 'Title 9' });
        });

        it('should show only the new list', () => {
          expect(names()).toEqual(['Title 9']);
        });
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

    describe('when All is chosen again', () => {
      beforeEach(async () => {
        pages['status=paused'] = { items: [item(3, 'paused')], nextCursor: null };
        open('/library?status=paused');
        await screen.findByRole('heading', { name: 'Title 3' });
        await user.click(screen.getByRole('radio', { name: 'All' }));
        await screen.findByRole('heading', { name: 'Title 1' });
      });

      it('should take the status out of the address', () => {
        expect(router.state.location.search).toBe('');
      });
    });

    describe('when the user signs out', () => {
      beforeEach(async () => {
        open();
        await screen.findAllByRole('heading', { level: 2 });
        act(() => session.signOut());
      });

      it('should remove the list at once', () => {
        expect(screen.queryByRole('heading', { name: 'Title 1' })).toBeNull();
        expect(screen.getByRole('button', { name: 'Sign in' })).toBeVisible();
      });
    });
  });
});
