import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { getBookSeries, getTitle, listAdaptations } from '../../api/catalog';
import type { BookProgress, TitleDetail } from '../../api/types';
import { createSessionStore, type SessionStore } from '../../lib/session';
import { SessionContext } from '../../lib/sessionContext';
import { TitlePage } from './TitlePage';

vi.mock('../../api/catalog');

/** An answer as the API gives it, in English. */
const inEnglish = <T,>(data: T) => ({ data, language: 'en-US' });

describe('useYourReading', () => {
  let user: ReturnType<typeof userEvent.setup>;
  let session: SessionStore;
  let fetch: ReturnType<typeof vi.fn<typeof globalThis.fetch>>;
  /** Answers by method and path, in turn; a missing one never answers. */
  let answers: Record<string, (Response | number)[]>;

  const book: TitleDetail = {
    id: 'ak',
    mediaType: 'book',
    name: 'Anna Karenina',
    originalName: 'Анна Каренина',
    year: 1876,
    status: null,
    synopsis: null,
    synopsisLanguage: null,
    synopsisSource: null,
    coverUrl: null,
    genres: [],
    score: null,
    completeness: 'basic',
    externalIds: {},
    credits: null,
    pageCount: 660,
    series: null,
    otherNames: [],
    originalLanguage: 'ru',
    editionCount: null,
    readers: null,
    characters: [],
    places: [],
    wikipedia: null,
    authors: [],
  };
  const reading = (currentPage: number | null, pageTotal: number | null = null): BookProgress => ({
    kind: 'pages',
    currentPage,
    pageTotal,
    pageCount: 660,
  });
  const entry = (status: string) => ({
    titleId: 'ak',
    status,
    startedOn: null,
    finishedOn: null,
    notes: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    currentPage: null,
    pageTotal: null,
  });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': status < 300 ? 'application/json' : 'application/problem+json' },
    });
  const sent = (method: string, path: string) =>
    fetch.mock.calls
      .filter(([url, init]) => url === path && (init?.method ?? 'GET') === method)
      .map(([, init]) => (init?.body === undefined ? undefined : JSON.parse(String(init.body))));
  const page = () => screen.getByRole('spinbutton', { name: 'Page' });
  const status = () => screen.getByRole('combobox', { name: 'Status' });
  /** Opens the page field, which is behind + in the tracking bar. */
  const openPage = async () => {
    await user.click(await screen.findByRole('button', { name: 'Update your page' }));
    await screen.findByRole('spinbutton', { name: 'Page' });
  };
  /** Waits until `ready` is true. */
  const until = (ready: () => boolean) =>
    waitFor(() => {
      if (!ready()) throw new Error('not yet');
    });

  async function open(title: TitleDetail = book, signedIn = true): Promise<void> {
    vi.mocked(getTitle).mockResolvedValue(inEnglish(title));
    if (signedIn) session.signIn({ id: '1', name: 'Ana', picture: null, language: 'en-US' });
    const router = createMemoryRouter([{ path: '/title/:titleId', element: <TitlePage /> }], {
      initialEntries: [`/title/${title.id}`],
    });
    render(
      <SessionContext value={{ store: session, signInOffered: true }}>
        <RouterProvider router={router} />
      </SessionContext>,
    );
    await act(async () => {});
  }

  beforeEach(() => {
    user = userEvent.setup();
    session = createSessionStore();
    vi.mocked(listAdaptations).mockReturnValue(new Promise(() => {}));
    vi.mocked(getBookSeries).mockReturnValue(new Promise(() => {}));
    answers = {
      'GET /v1/me/progress/ak': [json(reading(null))],
      'GET /v1/me/entries/ak': [json({ entry: entry('planned') })],
    };
    fetch = vi.fn<typeof globalThis.fetch>(async (url, init) => {
      const next = answers[`${init?.method ?? 'GET'} ${String(url)}`]?.shift();
      if (next === undefined) return new Promise<Response>(() => {});
      return typeof next === 'number' ? new Response(null, { status: next }) : next;
    });
    vi.stubGlobal('fetch', fetch);
  });

  describe('useYourReading', () => {
    describe('when a signed-in user opens a book', () => {
      beforeEach(async () => {
        await open();
        await openPage();
      });

      it('should offer the page, of about the typical count', () => {
        expect(page()).toHaveValue(null);
        expect(screen.getByText('of about 660')).toBeVisible();
      });
    });

    describe('when a page is saved', () => {
      beforeEach(async () => {
        answers['PUT /v1/me/progress/ak'] = [204];
        answers['GET /v1/me/progress/ak']!.push(json(reading(120)));
        answers['GET /v1/me/entries/ak']!.push(json({ entry: entry('in_progress') }));
        await open();
        await openPage();
        await user.type(page(), '120{Enter}');
        await until(
          () => (page() as HTMLInputElement).value === '120' && !page().matches(':disabled'),
        );
      });

      it('should send it', () => {
        expect(sent('PUT', '/v1/me/progress/ak')).toEqual([{ currentPage: 120, pageTotal: null }]);
      });

      it('should load the status again, which the page changed', async () => {
        await until(() => (status() as HTMLSelectElement).value === 'in_progress');

        expect(status()).toHaveDisplayValue('In progress');
      });
    });

    describe('when the API refuses the page, as past your edition', () => {
      beforeEach(async () => {
        // Saved from another device meanwhile: this page doesn't know the total, so can't stop it.
        answers['GET /v1/me/progress/ak'] = [json(reading(120))];
        answers['PUT /v1/me/progress/ak'] = [
          json({ type: 'about:blank', title: 'Unprocessable Content', status: 422 }, 422),
        ];
        await open();
        await openPage();
        await user.clear(page());
        await user.type(page(), '900');
        await user.click(screen.getByRole('button', { name: 'Save' }));
      });

      it('should say why', async () => {
        expect(await screen.findByText('That page is past the end of your edition.')).toBeVisible();
      });
    });

    describe('when nobody is signed in', () => {
      beforeEach(async () => {
        await open(book, false);
      });

      it('should not offer the page, nor ask for it', () => {
        expect(screen.queryByRole('spinbutton', { name: 'Page' })).toBeNull();
        expect(sent('GET', '/v1/me/progress/ak')).toEqual([]);
      });
    });

    describe('when the title is a movie', () => {
      beforeEach(async () => {
        await open({
          id: 'dune',
          mediaType: 'movie',
          name: 'Dune',
          originalName: null,
          year: 2021,
          status: null,
          synopsis: null,
          synopsisLanguage: null,
          synopsisSource: null,
          coverUrl: null,
          genres: [],
          score: null,
          completeness: 'basic',
          externalIds: {},
          credits: null,
          runtimeMinutes: 155,
        });
      });

      it('should not offer a page', () => {
        expect(screen.queryByRole('spinbutton', { name: 'Page' })).toBeNull();
      });
    });
  });
});
