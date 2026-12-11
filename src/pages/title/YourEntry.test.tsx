import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { LibraryEntry, MediaType } from '../../api/types';
import { createSessionStore, type SessionStore } from '../../lib/session';
import { SessionContext } from '../../lib/sessionContext';
import { YourEntry } from './YourEntry';

describe('YourEntry', () => {
  const NOW = Date.parse('2026-12-05T12:00:00Z');
  let user: ReturnType<typeof userEvent.setup>;
  let session: SessionStore;
  let fetch: ReturnType<typeof vi.fn<typeof globalThis.fetch>>;
  /** What the API answers to each method, in turn. */
  let answers: Record<string, (Response | Promise<Response>)[]>;
  let onPageChanged: ReturnType<typeof vi.fn<() => void>>;

  const saved: LibraryEntry = {
    titleId: 'bb',
    status: 'paused',
    startedOn: '2026-01-02',
    finishedOn: '2026-02-03',
    notes: 'Great',
    createdAt: '2026-01-02T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    currentPage: null,
    pageTotal: null,
  };
  /** Who Trackr says is signed in. */
  const person = (id = '1') => ({ id, name: 'Ana', picture: null, language: 'en-US' });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': status < 300 ? 'application/json' : 'application/problem+json' },
    });
  const select = () => screen.getByRole('combobox', { name: 'Status' });
  const notOnList = () => screen.getByRole('region', { name: 'Not in your library yet' });
  const calls = (method: string) =>
    fetch.mock.calls.filter(([, init]) => (init?.method ?? 'GET') === method);
  const show = (signedIn = true, mediaType: MediaType = 'tv') => {
    if (signedIn) session.signIn(person());
    render(
      <SessionContext value={{ store: session, signInOffered: true }}>
        <YourEntry titleId="bb" mediaType={mediaType} onPageChanged={onPageChanged} />
      </SessionContext>,
    );
  };

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    user = userEvent.setup();
    session = createSessionStore();
    onPageChanged = vi.fn<() => void>();
    answers = { GET: [json({ entry: saved })] };
    fetch = vi.fn<typeof globalThis.fetch>(async (_url, init) => {
      const next = answers[init?.method ?? 'GET']?.shift();
      return next ?? new Promise<Response>(() => {});
    });
    vi.stubGlobal('fetch', fetch);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('YourEntry', () => {
    describe('when it is not known yet whether someone is signed in', () => {
      beforeEach(() => {
        session = createSessionStore({ status: 'unknown' });
        show(false);
      });

      it('should show nothing, and ask nothing', () => {
        expect(screen.queryByRole('combobox')).toBeNull();
        expect(fetch).not.toHaveBeenCalled();
      });
    });

    describe('when nobody is signed in', () => {
      beforeEach(() => {
        show(false);
      });

      it('should show nothing, and ask nothing', () => {
        expect(screen.queryByRole('combobox')).toBeNull();
        expect(fetch).not.toHaveBeenCalled();
      });
    });

    describe('when the title is on the list', () => {
      beforeEach(async () => {
        show();
        await screen.findByRole('combobox');
      });

      it('should ask for the entry, with no token: the browser sends the cookie', () => {
        expect(fetch).toHaveBeenCalledWith('/v1/me/entries/bb', {
          headers: { accept: 'application/json' },
          signal: expect.any(AbortSignal),
        });
      });

      it('should show its status', () => {
        expect(select()).toHaveDisplayValue('Paused');
      });
    });

    describe('when the title is not on the list', () => {
      beforeEach(async () => {
        answers.GET = [json({})];
        show();
        await screen.findByRole('region', { name: 'Not in your library yet' });
      });

      it('should say so, with the buttons of its media type', () => {
        expect(notOnList()).toBeVisible();
        expect(screen.getByRole('button', { name: 'Start watching' })).toBeVisible();
      });
    });

    describe('when the entry is loading', () => {
      beforeEach(() => {
        answers.GET = [];
        show();
      });

      it('should have nothing to change yet', () => {
        expect(screen.queryByRole('combobox')).toBeNull();
      });
    });

    describe('when the entry fails to load', () => {
      beforeEach(async () => {
        answers.GET = [json({ title: 'Error', status: 500 }, 500), json({ entry: saved })];
        show();
        await screen.findByRole('alert');
      });

      it('should say so', () => {
        expect(screen.getByRole('alert')).toHaveTextContent(
          'Where it is on your list couldn’t be loaded.',
        );
      });

      describe('when Try again is pressed', () => {
        beforeEach(async () => {
          await user.click(screen.getByRole('button', { name: 'Try again' }));
          await screen.findByRole('combobox');
        });

        it('should show the status', () => {
          expect(select()).toHaveDisplayValue('Paused');
        });
      });
    });

    describe('when another status is chosen', () => {
      beforeEach(async () => {
        answers.PUT = [json({ ...saved, status: 'completed' })];
        show();
        await screen.findByRole('combobox');
        await user.selectOptions(select(), 'Completed');
      });

      it('should save it, keeping the dates and notes', () => {
        const [url, init] = calls('PUT')[0]!;

        expect([url, JSON.parse(String(init?.body))]).toEqual([
          '/v1/me/entries/bb',
          {
            status: 'completed',
            startedOn: '2026-01-02',
            finishedOn: '2026-02-03',
            notes: 'Great',
          },
        ]);
      });

      it('should show what was saved, without loading it again', () => {
        expect(select()).toHaveDisplayValue('Completed');
        expect(calls('GET')).toHaveLength(1);
      });
    });

    describe('when a title that is not on the list is added', () => {
      beforeEach(async () => {
        answers.GET = [json({})];
        answers.PUT = [json({ ...saved, status: 'planned', startedOn: null, notes: null })];
        show();
        await user.click(await screen.findByRole('button', { name: 'Want to watch' }));
        await screen.findByRole('combobox');
      });

      it('should send its status, with no dates or notes', () => {
        expect(JSON.parse(String(calls('PUT')[0]![1]?.body))).toEqual({
          status: 'planned',
          startedOn: null,
          finishedOn: null,
          notes: null,
        });
      });

      it('should show what was saved, and move the focus to it', () => {
        expect(select()).toHaveDisplayValue('Planned');
        expect(select()).toHaveFocus();
      });
    });

    describe('when adding a title fails', () => {
      beforeEach(async () => {
        answers.GET = [json({})];
        answers.PUT = [json({ title: 'Error', status: 500 }, 500)];
        show();
        await user.click(await screen.findByRole('button', { name: 'Start watching' }));
        await screen.findByText(/couldn’t be changed/);
      });

      it('should still say it is not on the list, and why', () => {
        expect(notOnList()).toHaveTextContent('Your list couldn’t be changed. Try again.');
      });

      it('should keep the focus on the button', () => {
        expect(screen.getByRole('button', { name: 'Start watching' })).toHaveFocus();
      });
    });

    describe('when Not on my list is chosen', () => {
      beforeEach(async () => {
        answers.DELETE = [new Response(null, { status: 204 })];
        show();
        await screen.findByRole('combobox');
        await user.selectOptions(select(), 'Not on my list');
      });

      it('should remove it, and say so', () => {
        expect(calls('DELETE').map(([url]) => url)).toEqual(['/v1/me/entries/bb']);
        expect(screen.getByRole('region', { name: 'Removed from your library' })).toBeVisible();
      });

      it('should send no body', () => {
        expect(calls('DELETE')[0]![1]?.body).toBeUndefined();
      });
    });

    describe('when Stop tracking is pressed', () => {
      beforeEach(async () => {
        answers.DELETE = [new Response(null, { status: 204 })];
        show();
        await user.click(await screen.findByRole('button', { name: 'Stop tracking' }));
        await screen.findByRole('region', { name: 'Removed from your library' });
      });

      it('should remove it', () => {
        expect(calls('DELETE').map(([url]) => url)).toEqual(['/v1/me/entries/bb']);
      });

      it('should say so, with the focus on Undo, and offer to add it again', () => {
        expect(screen.getByRole('button', { name: 'Undo' })).toHaveFocus();
        expect(screen.getByRole('button', { name: 'Start watching' })).toBeVisible();
      });

      it('should say its page changed', () => {
        expect(onPageChanged).toHaveBeenCalledTimes(1);
      });

      describe('when Undo is pressed', () => {
        beforeEach(async () => {
          answers.PUT = [json(saved)];
          await user.click(screen.getByRole('button', { name: 'Undo' }));
          await screen.findByRole('region', { name: 'In your library' });
        });

        it('should put back its status, dates and notes', () => {
          const [url, init] = calls('PUT')[0]!;

          expect([url, JSON.parse(String(init?.body))]).toEqual([
            '/v1/me/entries/bb',
            { status: 'paused', startedOn: '2026-01-02', finishedOn: '2026-02-03', notes: 'Great' },
          ]);
        });

        it('should put back no page, as it had none', () => {
          expect(calls('PUT')).toHaveLength(1);
          expect(onPageChanged).toHaveBeenCalledTimes(1);
        });

        it('should show it, with the focus on its status', () => {
          expect(select()).toHaveDisplayValue('Paused');
          expect(select()).toHaveFocus();
        });
      });

      describe('when Undo is saving', () => {
        beforeEach(async () => {
          answers.PUT = [];
          await user.click(screen.getByRole('button', { name: 'Undo' }));
        });

        it('should say so on the button', () => {
          expect(screen.getByRole('button', { name: 'Restoring…' })).toBeVisible();
        });
      });

      describe('when adding it again fails', () => {
        beforeEach(async () => {
          answers.PUT = [json({ title: 'Error', status: 500 }, 500)];
          await user.click(screen.getByRole('button', { name: 'Want to watch' }));
          await screen.findByText(/couldn’t be changed/);
        });

        it('should still offer to undo', () => {
          expect(screen.getByRole('button', { name: 'Undo' })).toBeVisible();
        });
      });

      describe('when Undo fails', () => {
        beforeEach(async () => {
          answers.PUT = [json({ title: 'Error', status: 500 }, 500)];
          answers.GET = [json({})];
          await user.click(screen.getByRole('button', { name: 'Undo' }));
          await screen.findByText(/couldn’t be put back/);
        });

        it('should still say it was removed, and why', () => {
          expect(
            screen.getByRole('region', { name: 'Removed from your library' }),
          ).toHaveTextContent('It couldn’t be put back. Try again.');
        });

        describe('when it is tried again and works', () => {
          beforeEach(async () => {
            answers.PUT = [json(saved)];
            await user.click(screen.getByRole('button', { name: 'Undo' }));
            await screen.findByRole('region', { name: 'In your library' });
          });

          it('should show it', () => {
            expect(select()).toHaveDisplayValue('Paused');
          });
        });
      });

      describe('when it is added again', () => {
        beforeEach(async () => {
          answers.PUT = [json({ ...saved, status: 'planned' })];
          await user.click(screen.getByRole('button', { name: 'Want to watch' }));
          await screen.findByRole('region', { name: 'In your library' });
        });

        it('should show its status, with the focus on it', () => {
          expect(select()).toHaveDisplayValue('Planned');
          expect(select()).toHaveFocus();
        });
      });
    });

    describe('when a book with a page is removed and put back', () => {
      const book: LibraryEntry = {
        ...saved,
        status: 'completed',
        currentPage: 120,
        pageTotal: 600,
      };

      beforeEach(async () => {
        answers.GET = [json({ entry: book })];
        answers.DELETE = [new Response(null, { status: 204 })];
        answers.PUT = [new Response(null, { status: 204 }), json(book)];
        show(true, 'book');
        await user.click(await screen.findByRole('button', { name: 'Stop tracking' }));
        await user.click(await screen.findByRole('button', { name: 'Undo' }));
        await screen.findByRole('region', { name: 'In your library' });
      });

      it('should put back the page first, then the entry', () => {
        expect(calls('PUT').map(([url, init]) => [url, JSON.parse(String(init?.body))])).toEqual([
          ['/v1/me/progress/bb', { currentPage: 120, pageTotal: 600 }],
          [
            '/v1/me/entries/bb',
            {
              status: 'completed',
              startedOn: '2026-01-02',
              finishedOn: '2026-02-03',
              notes: 'Great',
            },
          ],
        ]);
      });

      it('should say its page changed, when removed and when put back', () => {
        expect(onPageChanged).toHaveBeenCalledTimes(2);
      });

      it('should show its status', () => {
        expect(select()).toHaveDisplayValue('Completed');
      });
    });

    describe('when a book’s page is put back but its entry is not', () => {
      const book: LibraryEntry = {
        ...saved,
        status: 'completed',
        currentPage: 120,
        pageTotal: 600,
      };

      beforeEach(async () => {
        answers.GET = [
          json({ entry: book }),
          // What the page made of it.
          json({ entry: { ...book, status: 'in_progress', notes: null } }),
        ];
        answers.DELETE = [new Response(null, { status: 204 })];
        answers.PUT = [
          new Response(null, { status: 204 }),
          json({ title: 'Error', status: 500 }, 500),
        ];
        show(true, 'book');
        await user.click(await screen.findByRole('button', { name: 'Stop tracking' }));
        await user.click(await screen.findByRole('button', { name: 'Undo' }));
        await screen.findByRole('region', { name: 'In your library' });
      });

      it('should show it as the page left it, and say what is missing', () => {
        expect(select()).toHaveDisplayValue('In progress');
        expect(screen.getByRole('status')).toHaveTextContent(
          'Its status, dates and notes couldn’t be put back.',
        );
      });
    });

    describe('when a book’s page can’t be put back', () => {
      const book: LibraryEntry = { ...saved, currentPage: 120, pageTotal: null };

      beforeEach(async () => {
        answers.GET = [json({ entry: book })];
        answers.DELETE = [new Response(null, { status: 204 })];
        answers.PUT = [json({ title: 'Error', status: 500 }, 500)];
        show(true, 'book');
        await user.click(await screen.findByRole('button', { name: 'Stop tracking' }));
        await user.click(await screen.findByRole('button', { name: 'Undo' }));
        await screen.findByText(/couldn’t be put back/);
      });

      it('should not try the entry', () => {
        expect(calls('PUT').map(([url]) => url)).toEqual(['/v1/me/progress/bb']);
      });

      it('should still offer to undo', () => {
        expect(screen.getByRole('button', { name: 'Undo' })).toBeVisible();
      });
    });

    describe('when it is removed, then added again', () => {
      beforeEach(async () => {
        answers.DELETE = [new Response(null, { status: 204 })];
        answers.PUT = [json({ ...saved, status: 'planned', startedOn: null, notes: null })];
        show();
        await user.click(await screen.findByRole('button', { name: 'Stop tracking' }));
        await user.click(await screen.findByRole('button', { name: 'Want to watch' }));
        await screen.findByRole('region', { name: 'In your library' });
        answers.DELETE = [new Response(null, { status: 204 })];
        await user.click(screen.getByRole('button', { name: 'Stop tracking' }));
        await screen.findByRole('region', { name: 'Removed from your library' });
        answers.PUT = [json(saved)];
        await user.click(screen.getByRole('button', { name: 'Undo' }));
        await screen.findByRole('region', { name: 'In your library' });
      });

      it('should undo only the last removal', () => {
        expect(JSON.parse(String(calls('PUT')[1]![1]?.body))).toEqual({
          status: 'planned',
          startedOn: null,
          finishedOn: '2026-02-03',
          notes: null,
        });
      });
    });

    describe('when stopping tracking fails', () => {
      beforeEach(async () => {
        answers.DELETE = [json({ title: 'Error', status: 500 }, 500)];
        show();
        await user.click(await screen.findByRole('button', { name: 'Stop tracking' }));
        await screen.findByText(/couldn’t be changed/);
      });

      it('should still show it in the library, and say why', () => {
        expect(screen.getByRole('region', { name: 'In your library' })).toHaveTextContent(
          'Your list couldn’t be changed. Try again.',
        );
        expect(select()).toHaveDisplayValue('Paused');
      });

      it('should keep the focus on the button', () => {
        expect(screen.getByRole('button', { name: 'Stop tracking' })).toHaveFocus();
      });
    });

    describe('when it is saving', () => {
      beforeEach(async () => {
        answers.PUT = [];
        show();
        await screen.findByRole('combobox');
        await user.selectOptions(select(), 'Completed');
      });

      it("should say so, and can't be changed again", () => {
        expect(select()).toBeDisabled();
        expect(screen.getByRole('status')).toHaveTextContent('Saving…');
      });
    });

    describe('when saving fails', () => {
      beforeEach(async () => {
        answers.PUT = [json({ title: 'Error', status: 500 }, 500)];
        show();
        await screen.findByRole('combobox');
        await user.selectOptions(select(), 'Completed');
        await screen.findByText(/couldn’t be changed/);
      });

      it('should show the saved status, and say why', () => {
        expect(select()).toHaveDisplayValue('Paused');
        expect(screen.getByRole('status')).toHaveTextContent(
          'Your list couldn’t be changed. Try again.',
        );
      });

      describe('when it is changed again and works', () => {
        beforeEach(async () => {
          answers.PUT = [json({ ...saved, status: 'dropped' })];
          await user.selectOptions(select(), 'Dropped');
        });

        it('should save it, and the message should go', () => {
          expect(select()).toHaveDisplayValue('Dropped');
          expect(screen.getByRole('status')).toBeEmptyDOMElement();
        });
      });
    });

    describe('when another user signs in', () => {
      beforeEach(async () => {
        answers.GET = [json({ entry: saved }), json({})];
        show();
        await screen.findByRole('combobox');
        act(() => {
          session.signOut();
          session.signIn(person('2'));
        });
        await screen.findByRole('region', { name: 'Not in your library yet' });
      });

      it('should load theirs, not show the first one', () => {
        expect(calls('GET')).toHaveLength(2);
        expect(screen.queryByRole('combobox')).toBeNull();
      });
    });

    describe('when the user signs out', () => {
      beforeEach(async () => {
        show();
        await screen.findByRole('combobox');
        act(() => session.signOut());
      });

      it('should remove it at once', () => {
        expect(screen.queryByRole('combobox')).toBeNull();
      });
    });
  });
});
