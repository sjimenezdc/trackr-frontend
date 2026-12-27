import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { ApiError } from '../../api/client';
import { getSharedList } from '../../api/lists';
import type { SharedList, SharedListItem, Title } from '../../api/types';
import { createSessionStore, type SessionStore } from '../../lib/session';
import { SessionContext } from '../../lib/sessionContext';
import { SharedListPage } from './SharedListPage';

vi.mock('../../api/lists');

describe('SharedListPage', () => {
  let session: SessionStore;

  const aTitle = (index: number): Title => ({
    id: `t${index}`,
    mediaType: 'movie',
    name: `Title ${index}`,
    originalName: null,
    year: 2000 + index,
    status: null,
    coverUrl: null,
    genres: [],
    score: null,
    completeness: 'basic',
    synopsis: null,
    externalIds: {},
    runtimeMinutes: null,
  });
  const anItem = (index: number): SharedListItem => ({
    position: index,
    note: index === 2 ? 'Watch it twice.' : null,
    addedAt: '2026-12-01T10:00:00.000Z',
    title: aTitle(index),
  });
  const shared: SharedList = {
    name: 'Best of 2025',
    description: 'The ones I keep telling people about.',
    ranked: true,
    itemCount: 3,
    covers: [aTitle(1)],
    updatedAt: '2026-12-01T10:00:00.000Z',
    owner: { firstName: 'Ana' },
    items: [anItem(1), anItem(2), anItem(3)],
  };
  const robots = () => document.head.querySelector('meta[name="robots"]')?.getAttribute('content');

  function open(): void {
    const router = createMemoryRouter([{ path: '/l/:token', element: <SharedListPage /> }], {
      initialEntries: ['/l/q3Vb0nW1x9yTz8LmRk2PfA'],
    });
    render(
      <SessionContext value={{ store: session, signInOffered: true }}>
        <RouterProvider router={router} />
      </SessionContext>,
    );
  }

  beforeEach(() => {
    session = createSessionStore();
    vi.mocked(getSharedList).mockResolvedValue({ data: shared, language: 'en-US' });
  });

  describe('SharedListPage', () => {
    describe('when someone signed out opens a shared list', () => {
      beforeEach(async () => {
        session.signOut();
        open();
        await screen.findByRole('heading', { level: 1 });
      });

      it('should show it by its link: name, owner, titles in order and notes', () => {
        expect(vi.mocked(getSharedList).mock.calls[0]?.[0]).toBe('q3Vb0nW1x9yTz8LmRk2PfA');
        expect(screen.getByRole('heading', { level: 1, name: 'Best of 2025' })).toBeInTheDocument();
        expect(screen.getByText(/^By Ana · changed/)).toBeInTheDocument();
        expect(
          screen
            .getAllByRole('link', { name: /^Title \d/ })
            .map((link) => link.getAttribute('href')),
        ).toEqual(['/title/t1', '/title/t2', '/title/t3']);
        expect(screen.getByText('Watch it twice.')).toBeInTheDocument();
      });

      it('should offer nothing to change', () => {
        expect(screen.queryByRole('button', { name: /^More for/ })).toBeNull();
        expect(screen.queryByRole('link', { name: 'Edit list' })).toBeNull();
      });

      it('should say what Trackr is, and keep the page out of search engines', () => {
        expect(screen.getByRole('complementary')).toHaveTextContent(
          'Trackr keeps the films, series, books and manga you follow in one place.',
        );
        expect(screen.getByRole('link', { name: 'Try Trackr' })).toHaveAttribute('href', '/');
        expect(robots()).toBe('noindex');
      });
    });

    describe('when someone signed in opens it', () => {
      beforeEach(async () => {
        session.signIn({ id: '2', name: 'Bo', picture: null, language: 'en-US' });
        open();
        await screen.findByRole('heading', { level: 1 });
      });

      it('should show it without telling them what Trackr is', () => {
        expect(screen.getByRole('heading', { level: 1, name: 'Best of 2025' })).toBeInTheDocument();
        expect(screen.queryByRole('complementary')).toBeNull();
      });
    });

    describe('when the link isn’t shared, or changed', () => {
      beforeEach(async () => {
        vi.mocked(getSharedList).mockRejectedValue(new ApiError(404));
        session.signOut();
        open();
        await screen.findByText('This list isn’t shared, or the link changed.');
      });

      it('should say so, with a way Home', () => {
        expect(screen.getByRole('link', { name: 'Go to Home' })).toHaveAttribute('href', '/');
        expect(screen.queryByRole('heading', { level: 1, name: 'Best of 2025' })).toBeNull();
      });
    });

    describe('when it can’t be loaded', () => {
      beforeEach(async () => {
        vi.mocked(getSharedList).mockRejectedValue(new ApiError(500));
        session.signOut();
        open();
        await screen.findByRole('alert');
      });

      it('should say so, offering to try again', () => {
        expect(screen.getByRole('alert')).toHaveTextContent('This list couldn’t be loaded.');
        expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
      });
    });
  });
});
