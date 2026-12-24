import { act, render, screen, within } from '@testing-library/react';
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
  let onCompleted: ReturnType<typeof vi.fn<() => void>>;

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
    rating: null,
  };
  /** Only a finished title can be rated (rating-when-finished.md F1). */
  const finished: LibraryEntry = { ...saved, status: 'completed' };
  /** Who Trackr says is signed in. */
  const person = (id = '1') => ({ id, name: 'Ana', picture: null, language: 'en-US' });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': status < 300 ? 'application/json' : 'application/problem+json' },
    });
  const select = () => screen.getByRole('combobox', { name: 'Status' });
  const notOnList = () => screen.getByRole('region', { name: 'Not in your library yet' });
  /** What the tracking bar says, apart from the rating's own message. */
  const barStatus = () =>
    within(screen.getByRole('region', { name: 'In your library' })).getByRole('status');
  const calls = (method: string) =>
    fetch.mock.calls.filter(([, init]) => (init?.method ?? 'GET') === method);
  const rating = (name: string) => screen.getByRole('region', { name });
  const page = (version: number) => (
    <SessionContext value={{ store: session, signInOffered: true }}>
      <YourEntry titleId="bb" mediaType="tv" version={version} onPageChanged={onPageChanged} />
    </SessionContext>
  );
  const show = (signedIn = true, mediaType: MediaType = 'tv') => {
    if (signedIn) session.signIn(person());
    render(
      <SessionContext value={{ store: session, signInOffered: true }}>
        <YourEntry
          titleId="bb"
          mediaType={mediaType}
          onPageChanged={onPageChanged}
          onCompleted={onCompleted}
        />
      </SessionContext>,
    );
  };

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    user = userEvent.setup();
    session = createSessionStore();
    onPageChanged = vi.fn<() => void>();
    onCompleted = vi.fn<() => void>();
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

      it('should offer no stars', () => {
        expect(screen.queryByRole('button', { name: 'Rate 1 star' })).toBeNull();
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

      it('should say it became completed, as its episodes were marked with it', () => {
        expect(onCompleted).toHaveBeenCalledTimes(1);
      });
    });

    describe('when completing it is refused, as it is still airing (complete-series.md C1)', () => {
      beforeEach(async () => {
        answers.PUT = [json({ title: 'Conflict', status: 409, detail: 'Still airing' }, 409)];
        show();
        await screen.findByRole('combobox');
        await user.selectOptions(select(), 'Completed');
        await screen.findByText(/still airing/);
      });

      it('should say why, and keep the status it had', () => {
        expect(barStatus()).toHaveTextContent(
          'It’s still airing: you can complete it once it has ended.',
        );
        expect(select()).toHaveDisplayValue('Paused');
      });

      it('should not say it became completed', () => {
        expect(onCompleted).not.toHaveBeenCalled();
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

      it('should not say it became completed', () => {
        expect(onCompleted).not.toHaveBeenCalled();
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

    describe('when a completed series is removed, then put back', () => {
      beforeEach(async () => {
        answers.GET = [json({ entry: finished })];
        answers.DELETE = [new Response(null, { status: 204 })];
        answers.PUT = [json(finished)];
        show();
        await user.selectOptions(
          await screen.findByRole('combobox', { name: 'Status' }),
          'Remove from library',
        );
        await user.click(await screen.findByRole('button', { name: 'Undo' }));
        await screen.findByRole('region', { name: 'In your library' });
      });

      it('should say it became completed, as the API marked its episodes again', () => {
        expect(onCompleted).toHaveBeenCalledTimes(1);
      });
    });

    describe('when Remove from library is chosen', () => {
      beforeEach(async () => {
        answers.DELETE = [new Response(null, { status: 204 })];
        show();
        await user.selectOptions(
          await screen.findByRole('combobox', { name: 'Status' }),
          'Remove from library',
        );
        await screen.findByRole('region', { name: 'Removed from your library' });
      });

      it('should remove it, with no body', () => {
        expect(calls('DELETE').map(([url]) => url)).toEqual(['/v1/me/entries/bb']);
        expect(calls('DELETE')[0]![1]?.body).toBeUndefined();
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

        it('should not say it became completed', () => {
          expect(onCompleted).not.toHaveBeenCalled();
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
        await user.selectOptions(
          await screen.findByRole('combobox', { name: 'Status' }),
          'Remove from library',
        );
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
        await user.selectOptions(
          await screen.findByRole('combobox', { name: 'Status' }),
          'Remove from library',
        );
        await user.click(await screen.findByRole('button', { name: 'Undo' }));
        await screen.findByRole('region', { name: 'In your library' });
      });

      it('should show it as the page left it, and say what is missing', () => {
        expect(select()).toHaveDisplayValue('In progress');
        expect(barStatus()).toHaveTextContent('Its status, dates and notes couldn’t be put back.');
      });
    });

    describe('when a book’s page can’t be put back', () => {
      const book: LibraryEntry = { ...saved, currentPage: 120, pageTotal: null };

      beforeEach(async () => {
        answers.GET = [json({ entry: book })];
        answers.DELETE = [new Response(null, { status: 204 })];
        answers.PUT = [json({ title: 'Error', status: 500 }, 500)];
        show(true, 'book');
        await user.selectOptions(
          await screen.findByRole('combobox', { name: 'Status' }),
          'Remove from library',
        );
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
        await user.selectOptions(
          await screen.findByRole('combobox', { name: 'Status' }),
          'Remove from library',
        );
        await user.click(await screen.findByRole('button', { name: 'Want to watch' }));
        await screen.findByRole('region', { name: 'In your library' });
        answers.DELETE = [new Response(null, { status: 204 })];
        await user.selectOptions(select(), 'Remove from library');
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

    describe('when removing it fails', () => {
      beforeEach(async () => {
        answers.DELETE = [json({ title: 'Error', status: 500 }, 500)];
        show();
        await user.selectOptions(
          await screen.findByRole('combobox', { name: 'Status' }),
          'Remove from library',
        );
        await screen.findByText(/couldn’t be changed/);
      });

      it('should still show it in the library, and say why', () => {
        expect(screen.getByRole('region', { name: 'In your library' })).toHaveTextContent(
          'Your list couldn’t be changed. Try again.',
        );
        expect(select()).toHaveDisplayValue('Paused');
      });

      it('should put the focus back on the status', () => {
        expect(select()).toHaveFocus();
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
        expect(barStatus()).toHaveTextContent('Saving…');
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
        expect(barStatus()).toHaveTextContent('Your list couldn’t be changed. Try again.');
      });

      describe('when it is changed again and works', () => {
        beforeEach(async () => {
          answers.PUT = [json({ ...saved, status: 'dropped' })];
          await user.selectOptions(select(), 'Dropped');
        });

        it('should save it, and the message should go', () => {
          expect(select()).toHaveDisplayValue('Dropped');
          expect(barStatus()).toBeEmptyDOMElement();
        });
      });
    });

    describe.each(['planned', 'in_progress', 'paused', 'dropped'] as const)(
      'when the title is on the list and %s',
      (status) => {
        beforeEach(async () => {
          answers.GET = [json({ entry: { ...saved, status } })];
          show();
          await screen.findByRole('combobox');
        });

        it('should offer no stars: only a finished title can be rated', () => {
          expect(screen.queryByRole('region', { name: 'Your rating' })).toBeNull();
          expect(screen.queryByRole('button', { name: /^Rate \d/ })).toBeNull();
        });
      },
    );

    describe('when the title is being repeated', () => {
      beforeEach(async () => {
        answers.GET = [json({ entry: { ...saved, status: 'repeating' } })];
        show();
        await screen.findByRole('combobox');
      });

      it('should offer five stars, with nothing to clear', () => {
        expect(
          within(rating('Your rating')).getAllByRole('button', { name: /^Rate \d/ }),
        ).toHaveLength(5);
        expect(screen.queryByRole('button', { name: 'Clear your rating' })).toBeNull();
      });
    });

    describe('when a rated title is back in progress', () => {
      beforeEach(async () => {
        answers.GET = [
          json({ entry: { ...saved, status: 'in_progress', rating: { value: 9, parts: {} } } }),
        ];
        answers.PUT = [json({ ...saved, status: 'completed', rating: { value: 9, parts: {} } })];
        show();
        await screen.findByRole('combobox');
      });

      it('should keep its rating out of sight', () => {
        expect(screen.queryByRole('region', { name: 'Your rating' })).toBeNull();
      });

      describe('when it is completed again', () => {
        beforeEach(async () => {
          await user.selectOptions(select(), 'Completed');
        });

        it('should show the rating it kept', () => {
          expect(rating('How was it?')).toHaveTextContent('4,5 stars');
        });
      });
    });

    describe('when 4 stars are pressed', () => {
      beforeEach(async () => {
        answers.GET = [json({ entry: finished })];
        answers.PUT = [];
        show();
        await screen.findByRole('combobox');
        await user.click(screen.getByRole('button', { name: 'Rate 4 stars' }));
      });

      it('should save 8, keeping no parts', () => {
        const [url, init] = calls('PUT')[0]!;

        expect([url, JSON.parse(String(init?.body))]).toEqual([
          '/v1/me/ratings/bb',
          { value: 8, parts: {} },
        ]);
      });

      it('should show the new rating while it saves, and say so', () => {
        expect(rating('Your rating')).toHaveTextContent('4 stars');
        expect(within(rating('Your rating')).getByRole('status')).toHaveTextContent('Saving…');
      });
    });

    describe('when a rating is saved', () => {
      beforeEach(async () => {
        answers.GET = [json({ entry: finished })];
        answers.PUT = [json({ ...finished, rating: { value: 7, parts: {} } })];
        show();
        await screen.findByRole('combobox');
        await user.click(screen.getByRole('button', { name: 'Rate 4 stars' }));
        await screen.findByText('3,5');
      });

      it('should show what was saved', () => {
        expect(rating('Your rating')).toHaveTextContent('3,5 stars');
        expect(within(rating('Your rating')).getByRole('status')).toBeEmptyDOMElement();
      });

      describe('when it is cleared', () => {
        beforeEach(async () => {
          answers.DELETE = [new Response(null, { status: 204 })];
          await user.click(screen.getByRole('button', { name: 'Rate the parts' }));
          await user.click(screen.getByRole('button', { name: 'Clear your rating' }));
          await screen.findByText('not rated');
        });

        it('should remove it', () => {
          expect(calls('DELETE')[0]![0]).toBe('/v1/me/ratings/bb');
          expect(rating('Your rating')).not.toHaveTextContent(/stars?$/);
        });
      });
    });

    describe('when saving a rating fails', () => {
      beforeEach(async () => {
        answers.GET = [json({ entry: finished })];
        answers.PUT = [json({ title: 'Error', status: 500 }, 500)];
        show();
        await screen.findByRole('combobox');
        await user.click(screen.getByRole('button', { name: 'Rate 5 stars' }));
        await screen.findByText('Your rating couldn’t be saved.');
      });

      it('should go back to the saved rating, and say why', () => {
        expect(rating('Your rating')).not.toHaveTextContent('5 stars');
        expect(screen.queryByRole('button', { name: 'Clear your rating' })).toBeNull();
      });
    });

    describe('when the title is completed with the status', () => {
      beforeEach(async () => {
        answers.PUT = [
          json({ ...saved, status: 'completed' }),
          json({ ...saved, status: 'completed', rating: { value: 10, parts: {} } }),
        ];
        show();
        await screen.findByRole('combobox');
        await user.selectOptions(select(), 'Completed');
      });

      it('should ask how it was', () => {
        expect(rating('How was it?')).toBeVisible();
      });

      describe('when it is rated', () => {
        beforeEach(async () => {
          await user.click(screen.getByRole('button', { name: 'Rate 5 stars' }));
          await screen.findByRole('region', { name: 'Your rating' });
        });

        it('should ask no more', () => {
          expect(screen.queryByRole('region', { name: 'How was it?' })).toBeNull();
        });
      });
    });

    describe('when the last episode completes it, and it is loaded again', () => {
      beforeEach(async () => {
        answers.GET!.push(json({ entry: { ...saved, status: 'completed' } }));
        const { rerender } = render(page(0));
        session.signIn(person());
        rerender(page(0));
        await screen.findByRole('combobox');
        rerender(page(1));
        await screen.findByRole('region', { name: 'How was it?' });
      });

      it('should ask how it was', () => {
        expect(rating('How was it?')).toBeVisible();
      });
    });

    describe('when the title was completed already', () => {
      beforeEach(async () => {
        answers.GET = [json({ entry: { ...saved, status: 'completed' } })];
        show();
        await screen.findByRole('combobox');
      });

      it('should show the rating, without asking', () => {
        expect(rating('Your rating')).toBeVisible();
        expect(screen.queryByRole('region', { name: 'How was it?' })).toBeNull();
      });
    });

    describe('when a part is rated', () => {
      beforeEach(async () => {
        answers.GET = [json({ entry: { ...finished, rating: { value: 8, parts: { story: 6 } } } })];
        answers.PUT = [];
        show();
        await user.click(await screen.findByRole('button', { name: 'Edit the parts' }));
        await user.click(screen.getByRole('button', { name: 'Rate characters 4 stars' }));
      });

      it('should save the rating with all its parts', () => {
        const [url, init] = calls('PUT')[0]!;

        expect([url, JSON.parse(String(init?.body))]).toEqual([
          '/v1/me/ratings/bb',
          { value: 8, parts: { story: 6, characters: 8 } },
        ]);
      });
    });

    describe('when a rated, completed title is removed and put back', () => {
      const rated: LibraryEntry = {
        ...saved,
        status: 'completed',
        rating: { value: 9, parts: { story: 8 } },
      };

      beforeEach(async () => {
        answers.GET = [json({ entry: rated })];
        answers.DELETE = [new Response(null, { status: 204 })];
        answers.PUT = [json({ ...rated, rating: null }), json(rated)];
        show();
        await screen.findByRole('combobox');
        await user.selectOptions(select(), 'Remove from library');
        await user.click(await screen.findByRole('button', { name: 'Undo' }));
        await screen.findByText('4,5');
      });

      it('should put back its rating and parts, after the entry', () => {
        const [url, init] = calls('PUT')[1]!;

        expect([url, JSON.parse(String(init?.body))]).toEqual([
          '/v1/me/ratings/bb',
          { value: 9, parts: { story: 8 } },
        ]);
      });

      it('should show it, without asking how it was', () => {
        expect(rating('Your rating')).toHaveTextContent('4,5 stars');
      });
    });

    describe('when a title in progress with a kept rating is removed and put back', () => {
      const kept: LibraryEntry = {
        ...saved,
        status: 'in_progress',
        rating: { value: 9, parts: {} },
      };

      beforeEach(async () => {
        answers.GET = [json({ entry: kept })];
        answers.DELETE = [new Response(null, { status: 204 })];
        answers.PUT = [json({ ...kept, rating: null })];
        show();
        await screen.findByRole('combobox');
        await user.selectOptions(select(), 'Remove from library');
        await user.click(await screen.findByRole('button', { name: 'Undo' }));
        await screen.findByRole('combobox');
      });

      it('should put back the entry alone, as the API refuses its rating', () => {
        expect(calls('PUT').map(([url]) => url)).toEqual(['/v1/me/entries/bb']);
        expect(barStatus()).toBeEmptyDOMElement();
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
