import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { ApiError } from '../../api/client';
import { getImport } from '../../api/imports';
import type { Import } from '../../api/types';
import { createSessionStore } from '../../lib/session';
import { SessionContext } from '../../lib/sessionContext';
import { ImportPage } from './ImportPage';

vi.mock('../../api/imports');

const matching: Import = {
  id: 'i1',
  source: 'letterboxd',
  status: 'matching',
  rowCount: 3,
  counts: { pending: 3, sure: 0, doubtful: 0, notFound: 0, skipped: 0 },
  problems: [],
  createdAt: '2026-12-25T10:00:00Z',
  finishedAt: null,
};

describe('ImportPage', () => {
  const open = () => {
    const session = createSessionStore();
    session.signIn({ id: '1', name: 'Ana', picture: null, language: 'en-US' });
    const router = createMemoryRouter(
      [{ path: '/library/import/:importId', element: <ImportPage /> }],
      { initialEntries: ['/library/import/i1'] },
    );
    render(
      <SessionContext value={{ store: session, signInOffered: true }}>
        <RouterProvider router={router} />
      </SessionContext>,
    );
  };

  describe('ImportPage', () => {
    describe('when the import is being matched', () => {
      beforeEach(async () => {
        vi.mocked(getImport).mockResolvedValue({ import: matching, rows: [], nextCursor: null });
        open();
        await screen.findByRole('status');
      });

      it('should name it by its source and day, say so, and link back', () => {
        expect([
          screen.getByRole('heading', { level: 1 }).textContent,
          screen.getByRole('status').textContent,
          screen.getByRole('link', { name: '‹ Import your lists' }).getAttribute('href'),
        ]).toEqual(['Letterboxd · Dec 25, 2026', 'Matching your titles…', '/library/import']);
      });
    });

    describe('when there is no such import', () => {
      beforeEach(async () => {
        vi.mocked(getImport).mockRejectedValue(new ApiError(404));
        open();
        await screen.findByText('There is no such import.');
      });

      it('should say so', () => {
        expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Import your lists');
      });
    });
  });
});
