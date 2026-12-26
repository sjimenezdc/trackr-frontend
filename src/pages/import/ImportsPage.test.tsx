import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { ApiError } from '../../api/client';
import { deleteImport, listImports, listImportSources, startImport } from '../../api/imports';
import type { Import, ImportSource } from '../../api/types';
import { createSessionStore, type SessionStore } from '../../lib/session';
import { SessionContext } from '../../lib/sessionContext';
import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { ImportsPage } from './ImportsPage';

vi.mock('../../api/imports', async (original) => ({
  ...(await original<typeof import('../../api/imports')>()),
  listImportSources: vi.fn(),
  listImports: vi.fn(),
  startImport: vi.fn(),
  deleteImport: vi.fn(),
}));

const MB = 1024 * 1024;
const SOURCES: ImportSource[] = [
  {
    source: 'goodreads',
    mediaTypes: ['book'],
    fileType: 'csv',
    contentTypes: ['text/csv', 'application/vnd.ms-excel'],
    maxBytes: 5 * MB,
  },
  {
    source: 'tvtime',
    mediaTypes: ['tv', 'movie'],
    fileType: 'zip',
    contentTypes: ['application/zip'],
    maxBytes: 20 * MB,
  },
  {
    source: 'storygraph',
    mediaTypes: ['book'],
    fileType: 'csv',
    contentTypes: ['text/csv'],
    maxBytes: 5 * MB,
  },
];
const anImport = (overrides: Partial<Import> = {}): Import => ({
  id: 'i1',
  source: 'goodreads',
  status: 'ready',
  rowCount: 1204,
  counts: { pending: 0, sure: 1200, doubtful: 4, notFound: 0, skipped: 0 },
  problems: [],
  createdAt: '2026-12-24T10:00:00Z',
  finishedAt: '2026-12-24T10:05:00Z',
  ...overrides,
});
const csv = (size = 10) => new File([new Uint8Array(size)], 'export.csv', { type: 'text/csv' });

describe('ImportsPage', () => {
  let user: ReturnType<typeof userEvent.setup>;
  let session: SessionStore;
  let router: ReturnType<typeof createMemoryRouter>;

  const open = (path = '/library/import', words = undefined as typeof es | undefined) => {
    session.signIn({ id: '1', name: 'Ana', picture: null, language: 'en-US' });
    router = createMemoryRouter(
      [
        { path: '/library/import', element: <ImportsPage /> },
        { path: '/library/import/:importId', element: <p>The import</p> },
      ],
      { initialEntries: [path] },
    );
    const page = (
      <SessionContext value={{ store: session, signInOffered: true }}>
        <RouterProvider router={router} />
      </SessionContext>
    );
    render(words ? <WordsContext value={words}>{page}</WordsContext> : page);
  };
  const uploadFile = async (file: File) => {
    await user.upload(await screen.findByLabelText('Export file'), file);
    await user.click(screen.getByRole('button', { name: 'Upload' }));
  };

  beforeEach(() => {
    user = userEvent.setup({ applyAccept: false });
    session = createSessionStore();
    vi.mocked(listImportSources).mockResolvedValue(SOURCES);
    vi.mocked(listImports).mockResolvedValue([]);
    vi.mocked(startImport).mockResolvedValue(anImport({ id: 'new', status: 'matching' }));
  });

  afterEach(() => {
    vi.mocked(startImport).mockReset();
    vi.mocked(deleteImport).mockReset();
  });

  describe('ImportsPage', () => {
    describe('when it opens', () => {
      beforeEach(async () => {
        open();
        await screen.findByRole('group', { name: 'Import from' });
      });

      it('should offer each source with what it has, and no upload yet', () => {
        expect(
          screen.getAllByRole('radio').map((radio) => radio.closest('label')?.textContent),
        ).toEqual(['GoodreadsBooks', 'TV TimeSeries and Films', 'storygraphBooks']);
        expect(screen.queryByLabelText('Export file')).toBeNull();
      });
    });

    describe('when TV Time is picked', () => {
      beforeEach(async () => {
        open();
        await user.click(await screen.findByRole('radio', { name: /^TV Time/ }));
      });

      it('should say how to get its export, keep it in the address, and take a zip', () => {
        expect([
          screen.getByText('TV Time closed in July 2026 and no longer makes exports.'),
          router.state.location.search,
          screen.getByLabelText('Export file').getAttribute('accept'),
        ]).toEqual([expect.anything(), '?source=tvtime', '.zip,application/zip']);
      });
    });

    describe('when a source the website has no words for is in the address', () => {
      beforeEach(async () => {
        open('/library/import?source=storygraph');
        await screen.findByLabelText('Export file');
      });

      it('should still offer the upload, in plain words', () => {
        expect(screen.getByText('Upload the export from storygraph.')).toBeInTheDocument();
      });
    });

    describe('when a file is uploaded', () => {
      beforeEach(async () => {
        open('/library/import?source=goodreads');
        await uploadFile(csv());
        await screen.findByText('The import');
      });

      it("should send it as the source's, and open the import", () => {
        const [source, , type] = vi.mocked(startImport).mock.calls[0] ?? [];
        expect([source, type, router.state.location.pathname]).toEqual([
          'goodreads',
          'text/csv',
          '/library/import/new',
        ]);
      });
    });

    describe('when the file is too large', () => {
      beforeEach(async () => {
        open('/library/import?source=goodreads');
        await uploadFile(csv(5 * MB + 1));
      });

      it('should say so, without sending it', () => {
        expect([screen.getByRole('alert').textContent, vi.mocked(startImport).mock.calls]).toEqual([
          'This file is too large: at most 5 MB.',
          [],
        ]);
      });
    });

    describe('when Upload is pressed with no file', () => {
      beforeEach(async () => {
        open('/library/import?source=goodreads');
        await user.click(await screen.findByRole('button', { name: 'Upload' }));
      });

      it('should ask for the file', () => {
        expect([screen.getByRole('alert').textContent, vi.mocked(startImport).mock.calls]).toEqual([
          'Choose the file first.',
          [],
        ]);
      });
    });

    describe('when another import is being matched', () => {
      beforeEach(async () => {
        vi.mocked(startImport).mockRejectedValue(new ApiError(409));
        vi.mocked(listImports)
          .mockResolvedValueOnce([])
          .mockResolvedValue([anImport({ id: 'busy', status: 'matching' })]);
        open('/library/import?source=goodreads');
        await uploadFile(csv());
        await within(screen.getByRole('alert')).findByRole('link', { name: 'See it' });
      });

      it('should say so, with a link to it', () => {
        expect([
          screen.getByRole('alert').textContent,
          within(screen.getByRole('alert')).getByRole('link').getAttribute('href'),
        ]).toEqual([
          'You have an import still being matched. Wait for it to finish, or delete it, before another. See it',
          '/library/import/busy',
        ]);
      });
    });

    describe('when the file has nothing to import', () => {
      beforeEach(async () => {
        vi.mocked(startImport).mockRejectedValue(
          new ApiError(422, {
            type: 'about:blank',
            title: 'Nothing to import',
            status: 422,
            problems: [
              { row: null, file: null, reason: 'not_this_source', detail: null },
              { row: 12, file: 'diary.csv', reason: 'no_name', detail: null },
            ],
          } as never),
        );
        open('/library/import?source=goodreads');
        await uploadFile(csv());
        await screen.findByRole('alert');
      });

      it('should say why, row by row', () => {
        expect(
          within(screen.getByRole('alert'))
            .getAllByRole('listitem')
            .map((item) => item.textContent),
        ).toEqual(['this isn’t an export from this service', 'diary.csv, line 12: no name']);
      });
    });

    describe('when the user has imported before', () => {
      beforeEach(async () => {
        vi.mocked(listImports).mockResolvedValue([anImport()]);
        open();
        await screen.findByRole('heading', { name: 'Your imports' });
      });

      it('should list it, with a link, its status and size', () => {
        expect([
          screen.getByRole('link', { name: 'Goodreads · Dec 24, 2026' }).getAttribute('href'),
          screen.getByText(/Ready to check/).textContent,
        ]).toEqual(['/library/import/i1', 'Ready to check · 1204 titles']);
      });
    });

    describe('deleting', () => {
      const older = anImport({ id: 'i0', source: 'tvtime', createdAt: '2026-12-20T10:00:00Z' });
      const deleteButton = (name: string) => screen.getByRole('button', { name: `Delete ${name}` });
      const asked = () => within(screen.getByRole('group', { name: /^Delete / }));

      beforeEach(async () => {
        vi.mocked(listImports).mockResolvedValue([anImport(), older]);
        open();
        await screen.findByRole('heading', { name: 'Your imports' });
      });

      describe('when Delete is pressed', () => {
        beforeEach(async () => {
          await user.click(deleteButton('Goodreads · Dec 24, 2026'));
        });

        it('should ask once, with focus on deleting, and delete nothing yet', () => {
          expect([
            asked().getByText(/^Delete this import\?/).textContent,
            document.activeElement === asked().getByRole('button', { name: 'Delete' }),
            vi.mocked(deleteImport).mock.calls,
          ]).toEqual(['Delete this import? What it added stays on your list.', true, []]);
        });
      });

      describe('when it is kept', () => {
        beforeEach(async () => {
          await user.click(deleteButton('Goodreads · Dec 24, 2026'));
          await user.click(asked().getByRole('button', { name: 'Keep it' }));
        });

        it('should ask no more, focus Delete again, and delete nothing', () => {
          expect([
            screen.queryByText(/^Delete this import\?/),
            document.activeElement === deleteButton('Goodreads · Dec 24, 2026'),
            vi.mocked(deleteImport).mock.calls,
          ]).toEqual([null, true, []]);
        });
      });

      describe('when deleting is confirmed', () => {
        beforeEach(async () => {
          vi.mocked(deleteImport).mockResolvedValue(undefined);
          await user.click(deleteButton('Goodreads · Dec 24, 2026'));
          await user.click(asked().getByRole('button', { name: 'Delete' }));
          await screen.findByText('Import deleted');
        });

        it('should delete it, take it off the list, and focus the next one', () => {
          expect([
            vi.mocked(deleteImport).mock.calls,
            screen.getAllByRole('listitem').map((item) => item.firstChild?.textContent),
            document.activeElement?.textContent,
          ]).toEqual([[['i1']], ['TV Time · Dec 20, 2026'], 'TV Time · Dec 20, 2026']);
        });
      });

      describe('when it cannot be deleted', () => {
        beforeEach(async () => {
          vi.mocked(deleteImport).mockRejectedValue(new Error('offline'));
          await user.click(deleteButton('Goodreads · Dec 24, 2026'));
          await user.click(asked().getByRole('button', { name: 'Delete' }));
          await screen.findByRole('alert');
        });

        it('should say so, keep it, and let it be tried again', () => {
          expect([
            screen.getByRole('alert').textContent,
            screen.getAllByRole('listitem').length,
            asked().getByRole('button', { name: 'Delete' }).hasAttribute('disabled'),
          ]).toEqual(['It couldn’t be deleted. Try again.', 2, false]);
        });
      });
    });

    describe('when it is in Spanish', () => {
      beforeEach(async () => {
        vi.mocked(listImports).mockResolvedValue([anImport()]);
        open('/library/import?source=goodreads', es);
        await screen.findByRole('heading', { name: 'Tus importaciones' });
      });

      it('should say everything in Spanish', () => {
        expect([
          screen.getByRole('heading', { level: 1 }).textContent,
          screen.getByRole('button', { name: 'Subir' }),
          screen.getByText(/Lista para revisar/).textContent,
        ]).toEqual(['Importar tus listas', expect.anything(), 'Lista para revisar · 1204 títulos']);
      });
    });

    describe('when signed out', () => {
      beforeEach(() => {
        router = createMemoryRouter([{ path: '/library/import', element: <ImportsPage /> }], {
          initialEntries: ['/library/import'],
        });
        session.signOut();
        render(
          <SessionContext value={{ store: session, signInOffered: true }}>
            <RouterProvider router={router} />
          </SessionContext>,
        );
      });

      it('should ask to sign in', () => {
        expect(
          screen.getByText(
            'Sign in to import your lists from Goodreads, Letterboxd, IMDb, TV Time or Showly.',
          ),
        ).toBeInTheDocument();
      });
    });
  });
});
