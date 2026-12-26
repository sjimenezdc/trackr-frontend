import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { ListSummary, ListSummaryPage } from '../../api/types';
import { createSessionStore, type SessionStore } from '../../lib/session';
import { SessionContext } from '../../lib/sessionContext';
import { ListsPage } from './ListsPage';

describe('ListsPage', () => {
  let user: ReturnType<typeof userEvent.setup>;
  let fetch: ReturnType<typeof vi.fn<typeof globalThis.fetch>>;
  let session: SessionStore;
  /** What the API answers, by the query it gets: a page, or an error's status. */
  let pages: Record<string, ListSummaryPage | number>;

  const person = { id: '1', name: 'Ana', picture: null, language: 'en-US' };
  const list = (index: number): ListSummary => ({
    id: `l${index}`,
    name: `List ${index}`,
    description: null,
    ranked: false,
    visibility: 'private',
    shareToken: null,
    itemCount: index,
    covers: [],
    coverTitleId: null,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  });
  const requests = () => fetch.mock.calls.map(([url]) => String(url).replace('/v1/me/lists', ''));
  /** Where the banners shown link to, in order: "New list" first. */
  const banners = () =>
    screen
      .getAllByRole('link', { name: /^(List \d+|New list|Make your first list)/ })
      .map((link) => link.getAttribute('href'));

  function open(signedIn = true, signInOffered = true): void {
    if (signedIn) session.signIn(person);
    const router = createMemoryRouter([{ path: '/lists', element: <ListsPage /> }], {
      initialEntries: ['/lists'],
    });
    render(
      <SessionContext value={{ store: session, signInOffered }}>
        <RouterProvider router={router} />
      </SessionContext>,
    );
  }

  beforeEach(() => {
    user = userEvent.setup();
    session = createSessionStore();
    pages = { '': { items: [list(1), list(2)], nextCursor: null } };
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
            headers: { 'content-type': 'application/json' },
          });
    });
    vi.stubGlobal('fetch', fetch);
  });

  describe('ListsPage', () => {
    describe('when nobody is signed in', () => {
      beforeEach(() => {
        open(false);
      });

      it('should offer to sign in, without asking the API', () => {
        expect(screen.getByRole('button', { name: 'Sign in' })).toHaveAttribute(
          'popovertarget',
          'sign-in',
        );
        expect(fetch).not.toHaveBeenCalled();
      });
    });

    describe('when nobody can sign in', () => {
      beforeEach(() => {
        open(false, false);
      });

      it('should say what will be here', () => {
        expect(screen.getByText('Lists you make show up here.')).toBeVisible();
      });
    });

    describe('when the lists are loading', () => {
      beforeEach(() => {
        delete pages[''];
        open();
      });

      it('should hold their places', () => {
        expect(screen.getByTestId('lists-skeleton')).toHaveAttribute('aria-busy', 'true');
      });
    });

    describe('when the user has two lists', () => {
      beforeEach(async () => {
        open();
        await screen.findByRole('link', { name: /^List 1/ });
      });

      it('should show New list, then each list', () => {
        expect(banners()).toEqual(['/lists/new', '/lists/l1', '/lists/l2']);
      });

      it('should have the page’s heading', () => {
        expect(screen.getByRole('heading', { level: 1, name: 'Lists' })).toBeVisible();
      });

      it('should not offer more', () => {
        expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
      });
    });

    describe('when the user has no lists', () => {
      beforeEach(async () => {
        pages = { '': { items: [], nextCursor: null } };
        open();
        await screen.findByRole('link', { name: /Make your first list/ });
      });

      it('should say so and offer to make the first', () => {
        expect(screen.getByText(/^No lists yet/)).toBeVisible();
        expect(banners()).toEqual(['/lists/new']);
      });
    });

    describe('when they couldn’t be loaded', () => {
      beforeEach(async () => {
        pages = { '': 500 };
        open();
        await screen.findByRole('button', { name: 'Try again' });
      });

      it('should say so', () => {
        expect(screen.getByText('Your lists couldn’t be loaded.')).toBeVisible();
      });

      describe('when Try again is pressed and it works', () => {
        beforeEach(async () => {
          pages = { '': { items: [list(1)], nextCursor: null } };
          await user.click(screen.getByRole('button', { name: 'Try again' }));
          await screen.findByRole('link', { name: /^List 1/ });
        });

        it('should show the lists', () => {
          expect(banners()).toEqual(['/lists/new', '/lists/l1']);
        });
      });
    });

    describe('when there are more pages', () => {
      beforeEach(async () => {
        pages = {
          '': { items: [list(1)], nextCursor: 'c1' },
          'cursor=c1': { items: [list(2)], nextCursor: 'c2' },
          'cursor=c2': { items: [list(3)], nextCursor: null },
        };
        open();
        await screen.findByRole('link', { name: /^List 1/ });
      });

      it('should offer them', () => {
        expect(screen.getByRole('button', { name: 'Load more' })).toBeEnabled();
      });

      describe('when Load more is pressed until the end', () => {
        beforeEach(async () => {
          await user.click(screen.getByRole('button', { name: 'Load more' }));
          await screen.findByRole('link', { name: /^List 2/ });
          await user.click(screen.getByRole('button', { name: 'Load more' }));
          await screen.findByRole('link', { name: /^List 3/ });
        });

        it('should add each page after the last, once', () => {
          expect(banners()).toEqual(['/lists/new', '/lists/l1', '/lists/l2', '/lists/l3']);
          expect(requests()).toEqual(['', '?cursor=c1', '?cursor=c2']);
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

        it('should say so, keep what it has, and offer to try again', () => {
          expect(screen.getByRole('alert')).toHaveTextContent('More lists couldn’t be loaded.');
          expect(banners()).toEqual(['/lists/new', '/lists/l1']);
          expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled();
        });
      });
    });
  });
});
