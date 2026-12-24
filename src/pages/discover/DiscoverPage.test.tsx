import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { createSessionStore, type SessionStore } from '../../lib/session';
import { SessionContext } from '../../lib/sessionContext';
import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { DiscoverPage } from './DiscoverPage';

describe('DiscoverPage', () => {
  let router: ReturnType<typeof createMemoryRouter>;
  let user: ReturnType<typeof userEvent.setup>;
  let fetch: ReturnType<typeof vi.fn<typeof globalThis.fetch>>;
  let session: SessionStore;

  const person = () => ({ id: '1', name: 'Ana', picture: null, language: 'en-US' });
  const title = (id: string, name: string, mediaType = 'movie', year: number | null = 2026) => ({
    id,
    mediaType,
    name,
    originalName: null,
    year,
    status: 'released',
    synopsis: null,
    coverUrl: `https://img/${id}.jpg`,
    genres: [],
    score: null,
    completeness: 'stub',
    externalIds: {},
  });
  const trending = [title('dune-3', 'Dune: Part Three'), title('shogun', 'Shōgun', 'tv', 2024)];
  const books = [title('atomic', 'Atomic Habits', 'book', 2016)];
  const publicRows = (fields: object = {}) => ({ trending, books, unavailable: [], ...fields });
  const myRows = (fields: object = {}, services: object = {}) => ({
    ...publicRows(),
    services: {
      titles: [title('ray-gunn', 'Ray Gunn'), title('el-cuerpo', 'El cuerpo', 'tv')],
      hasServices: true,
      country: 'ES',
      ...services,
    },
    ...fields,
  });
  const answer = (status: number, body: unknown, language = 'en-US') =>
    fetch.mockImplementation(
      async () =>
        new Response(JSON.stringify(body), {
          status,
          headers: {
            'content-type': status < 300 ? 'application/json' : 'application/problem+json',
            'content-language': language,
          },
        }),
    );
  const open = () =>
    render(
      <SessionContext value={{ store: session, signInOffered: true }}>
        <RouterProvider router={router} />
      </SessionContext>,
    );
  const openInSpanish = () =>
    render(
      <WordsContext value={es}>
        <SessionContext value={{ store: session, signInOffered: true }}>
          <RouterProvider router={router} />
        </SessionContext>
      </WordsContext>,
    );
  const headings = () =>
    screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
  const cardNames = (row: string) =>
    within(screen.getByRole('region', { name: row }))
      .getAllByRole('listitem')
      .map((item) => within(item).getByRole('link').textContent);

  beforeEach(() => {
    fetch = vi.fn<typeof globalThis.fetch>();
    vi.stubGlobal('fetch', fetch);
    user = userEvent.setup();
    session = createSessionStore();
    localStorage.setItem('trackr-country', 'ES');
    router = createMemoryRouter(
      [
        { path: '/discover', element: <DiscoverPage /> },
        { path: '/title/:id', element: <p>Title page</p> },
        { path: '/services', element: <p>Services page</p> },
      ],
      { initialEntries: ['/discover'] },
    );
  });

  afterEach(() => {
    localStorage.clear();
  });

  describe('DiscoverPage', () => {
    describe('when nobody is signed in', () => {
      beforeEach(async () => {
        answer(200, publicRows());
        open();
        await screen.findByRole('region', { name: 'Trending films and series' });
      });

      it('should show the trending rows, and no row of services', () => {
        expect(screen.getByRole('heading', { level: 1, name: 'Discover' })).toBeVisible();
        expect(headings()).toEqual(['Trending films and series', 'Trending books']);
      });

      it('should show each title by its name, year and kind', () => {
        expect(cardNames('Trending films and series')).toEqual([
          'Dune: Part Three 2026 · Film',
          'Shōgun 2024 · Series',
        ]);
        expect(cardNames('Trending books')).toEqual(['Atomic Habits 2016 · Book']);
      });

      it('should ask for the public rows', () => {
        expect(fetch).toHaveBeenCalledWith('/v1/discover', expect.anything());
      });

      describe('when a title is opened', () => {
        beforeEach(async () => {
          await user.click(screen.getByRole('link', { name: /^Shōgun/ }));
        });

        it('should go to its page, with what it already knows of it', () => {
          expect(screen.getByText('Title page')).toBeVisible();
          expect([router.state.location.pathname, router.state.location.state]).toEqual([
            '/title/shogun',
            {
              preview: {
                id: 'shogun',
                mediaType: 'tv',
                name: 'Shōgun',
                year: 2024,
                coverUrl: 'https://img/shogun.jpg',
              },
            },
          ]);
        });
      });
    });

    describe('when it is not known yet whether someone is signed in', () => {
      beforeEach(() => {
        session = createSessionStore({ status: 'unknown' });
        open();
      });

      it('should be loading, and ask nothing', () => {
        expect(screen.getAllByTestId('discover-skeleton')).toHaveLength(2);
        expect(fetch).not.toHaveBeenCalled();
      });
    });

    describe('when the rows of someone signed in are on their way', () => {
      beforeEach(() => {
        fetch.mockReturnValue(new Promise(() => {}));
        session.signIn(person());
        open();
      });

      it('should show the three rows loading, the services one in the country', () => {
        expect(headings()).toEqual([
          'Recent on your services in Spain',
          'Trending films and series',
          'Trending books',
        ]);
        expect(screen.getAllByTestId('discover-skeleton')).toHaveLength(3);
      });
    });

    describe('when someone signed in has services', () => {
      beforeEach(async () => {
        answer(200, myRows(), 'es-ES');
        session.signIn(person());
        open();
        await screen.findByRole('region', { name: 'Recent on your services in Spain' });
      });

      it('should show what is recent on them first, then the trending rows', () => {
        expect(headings()).toEqual([
          'Recent on your services in Spain',
          'Trending films and series',
          'Trending books',
        ]);
        expect(cardNames('Recent on your services in Spain')).toEqual([
          'Ray Gunn 2026 · Film',
          'El cuerpo 2026 · Series',
        ]);
      });

      it('should ask for their rows in the country', () => {
        expect(fetch).toHaveBeenCalledWith('/v1/me/discover?country=ES', expect.anything());
      });

      it('should credit JustWatch, in a new tab', () => {
        const region = within(
          screen.getByRole('region', { name: 'Recent on your services in Spain' }),
        );
        expect(region.getByText(/^Availability from/)).toBeVisible();
        expect(
          region.getByRole('link', { name: 'JustWatch (opens in a new tab)' }),
        ).toHaveAttribute('href', 'https://www.justwatch.com');
      });

      it('should mark the names with the language they are in', () => {
        expect(screen.getByText('Ray Gunn')).toHaveAttribute('lang', 'es-ES');
      });
    });

    describe('when someone signed in has no services', () => {
      beforeEach(async () => {
        answer(200, myRows({}, { titles: [], hasServices: false }));
        session.signIn(person());
        open();
        await screen.findByRole('region', { name: 'Recent on your services in Spain' });
      });

      it('should offer to choose them', () => {
        expect(
          screen.getByText('Choose your streaming services to see what’s recent on them.'),
        ).toBeVisible();
        expect(screen.getByRole('link', { name: 'Choose your services' })).toHaveAttribute(
          'href',
          '/services',
        );
        expect(screen.queryByText(/^Availability from/)).toBeNull();
      });
    });

    describe('when nothing recent on the services is off the list', () => {
      beforeEach(async () => {
        answer(200, myRows({}, { titles: [] }));
        session.signIn(person());
        open();
        await screen.findByRole('region', { name: 'Recent on your services in Spain' });
      });

      it('should say so', () => {
        expect(
          screen.getByText('Nothing recent on your services that isn’t on your list already.'),
        ).toBeVisible();
      });
    });

    describe('when every trending film and series is on the list', () => {
      beforeEach(async () => {
        answer(200, myRows({ trending: [] }));
        session.signIn(person());
        open();
        await screen.findByRole('region', { name: 'Trending books' });
      });

      it('should leave that row out', () => {
        expect(headings()).toEqual(['Recent on your services in Spain', 'Trending books']);
      });
    });

    describe('when the services row and the books row could not be loaded', () => {
      beforeEach(async () => {
        answer(200, myRows({ books: [], unavailable: ['books', 'services'] }, { titles: [] }));
        session.signIn(person());
        open();
        await screen.findByRole('region', { name: 'Trending books' });
      });

      it('should say so in each, and show the other', () => {
        const unavailable = (row: string) =>
          within(screen.getByRole('region', { name: row })).queryByText(
            'This row couldn’t be loaded right now.',
          );
        expect([
          unavailable('Recent on your services in Spain'),
          unavailable('Trending films and series'),
          unavailable('Trending books'),
        ]).toEqual([expect.anything(), null, expect.anything()]);
      });

      describe("when the services row's Try again is pressed", () => {
        beforeEach(async () => {
          answer(200, myRows());
          await user.click(
            within(
              screen.getByRole('region', { name: 'Recent on your services in Spain' }),
            ).getByRole('button', { name: 'Try again' }),
          );
          await screen.findByText('Ray Gunn');
        });

        it('should ask again, and show them', () => {
          expect([fetch.mock.calls.length, cardNames('Recent on your services in Spain')]).toEqual([
            2,
            ['Ray Gunn 2026 · Film', 'El cuerpo 2026 · Series'],
          ]);
        });
      });

      describe('when Try again is pressed', () => {
        beforeEach(async () => {
          answer(200, myRows());
          await user.click(
            within(screen.getByRole('region', { name: 'Trending books' })).getByRole('button', {
              name: 'Try again',
            }),
          );
          await screen.findByText('Atomic Habits');
        });

        it('should ask again, and show them', () => {
          expect([fetch.mock.calls.length, cardNames('Trending books')]).toEqual([
            2,
            ['Atomic Habits 2016 · Book'],
          ]);
        });
      });
    });

    describe('when Discover could not be loaded', () => {
      beforeEach(async () => {
        answer(503, { status: 503, title: 'Unavailable' });
        open();
        await screen.findByText('Discover couldn’t be loaded.');
      });

      it('should say so, and offer to try again', () => {
        expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible();
      });
    });

    describe('when the website is in Spanish', () => {
      beforeEach(async () => {
        answer(200, myRows(), 'es-ES');
        session.signIn(person());
        openInSpanish();
        await screen.findByRole('region', { name: 'Reciente en tus servicios en España' });
      });

      it('should say it all in Spanish', () => {
        expect(screen.getByRole('heading', { level: 1, name: 'Descubrir' })).toBeVisible();
        expect(headings()).toEqual([
          'Reciente en tus servicios en España',
          'Películas y series en tendencia',
          'Libros en tendencia',
        ]);
        expect(cardNames('Libros en tendencia')).toEqual(['Atomic Habits 2016 · Libro']);
        expect(screen.getByText(/^Disponibilidad de/)).toBeVisible();
      });
    });
  });
});
