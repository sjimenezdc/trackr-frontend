import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { getTitle } from '../../api/catalog';
import { ApiError } from '../../api/client';
import type { TitleDetail } from '../../api/types';
import { TitlePage } from './TitlePage';

vi.mock('../../api/catalog');

describe('TitlePage', () => {
  let router: ReturnType<typeof createMemoryRouter>;
  let user: ReturnType<typeof userEvent.setup>;

  const breakingBad: TitleDetail = {
    id: 'bb',
    mediaType: 'tv',
    name: 'Breaking Bad',
    originalName: null,
    year: 2008,
    status: 'finished',
    synopsis: 'A chemistry teacher.',
    coverUrl: 'https://image.tmdb.org/t/p/w500/bb.jpg',
    genres: [],
    runtimeMinutes: null,
    score: null,
    completeness: 'full',
    externalIds: {},
    credits: { creators: [{ name: 'Vince Gilligan' }], cast: [] },
    seasons: [{ number: 1, name: 'Season 1', episodeCount: 7, airDate: null, episodes: null }],
  };
  const stub: TitleDetail = {
    ...breakingBad,
    year: null,
    status: null,
    synopsis: null,
    coverUrl: null,
    completeness: 'stub',
    credits: null,
    seasons: [],
  };

  const settle = () => act(async () => {});
  const open = async (...addresses: string[]) => {
    router = createMemoryRouter(
      [
        { path: '/', element: <h1>Home</h1> },
        { path: '/search', element: <h1>Results</h1> },
        { path: '/title/:titleId', element: <TitlePage /> },
      ],
      { initialEntries: addresses },
    );
    render(<RouterProvider router={router} />);
    await settle();
  };
  const heading = () => screen.getByRole('heading', { level: 1 });
  const status = () => screen.getByRole('status').textContent;
  const skeleton = () => screen.queryByTestId('title-skeleton');
  const back = () => user.click(screen.getByRole('button', { name: 'Back' }));
  const retry = () => user.click(screen.getByRole('button', { name: 'Try again' }));
  const asked = () => vi.mocked(getTitle).mock.calls.map(([id]) => id);
  const signal = (index: number) => vi.mocked(getTitle).mock.calls[index]?.[1];

  beforeEach(() => {
    user = userEvent.setup();
    vi.mocked(getTitle).mockReset();
    vi.mocked(getTitle).mockResolvedValue(breakingBad);
  });

  describe('title', () => {
    describe('when it has everything', () => {
      beforeEach(async () => {
        await open('/title/bb');
      });

      it('should ask for the title in the address, once', () => {
        expect(asked()).toEqual(['bb']);
      });

      it('should show what is known of it', () => {
        expect(heading()).toHaveTextContent('Breaking Bad');
        expect(screen.getByText('2008 · Finished')).toBeVisible();
        expect(screen.getByRole('region', { name: 'Synopsis' })).toBeVisible();
        expect(screen.getByRole('region', { name: 'Seasons' })).toBeVisible();
        expect(screen.getByText('Creator')).toBeVisible();
        expect(screen.getByText('Vince Gilligan')).toBeVisible();
        expect(screen.getByRole('presentation')).toHaveAttribute('src', breakingBad.coverUrl);
      });

      it('should say that it is there', () => {
        expect(status()).toBe('Breaking Bad');
      });

      it('should have no skeleton left', () => {
        expect(skeleton()).not.toBeInTheDocument();
      });

      it('should name the tab after it', () => {
        expect(document.title).toBe('Breaking Bad · Trackr');
      });
    });

    describe('when it is a stub', () => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockResolvedValue(stub);
        await open('/title/bb');
      });

      it('should show its name and a gradient', () => {
        expect(heading()).toHaveTextContent('Breaking Bad');
        expect(screen.getByTestId('poster-fallback')).toBeInTheDocument();
      });

      it('should have no other blocks', () => {
        expect(screen.queryByRole('region')).not.toBeInTheDocument();
      });
    });

    describe('when the address changes to another title', () => {
      beforeEach(async () => {
        await open('/title/bb');
        vi.mocked(getTitle).mockReturnValue(new Promise(() => {}));
        await act(() => router.navigate('/title/dune'));
      });

      it('should load that one', () => {
        expect(asked()).toEqual(['bb', 'dune']);
      });

      it('should not show the one before it meanwhile', () => {
        expect(screen.queryByRole('heading')).not.toBeInTheDocument();
        expect(document.title).toBe('Trackr');
      });
    });
  });

  describe('loading', () => {
    describe('when the title has not arrived', () => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockReturnValue(new Promise(() => {}));
        await open('/', '/title/bb');
      });

      it('should show a skeleton and say so', () => {
        expect(skeleton()).toBeInTheDocument();
        expect(status()).toBe('Loading…');
      });

      it('should already offer the way back', async () => {
        await back();

        expect(heading()).toHaveTextContent('Home');
      });

      it('should stop if the visitor leaves', async () => {
        await act(() => router.navigate('/'));

        expect(signal(0)?.aborted).toBe(true);
      });
    });
  });

  describe('back', () => {
    describe('when coming from the results', () => {
      beforeEach(async () => {
        await open('/search?q=bad');
        await act(() => router.navigate('/title/bb'));
      });

      it('should return to them', async () => {
        await back();

        expect(router.state.location).toMatchObject({ pathname: '/search', search: '?q=bad' });
        expect(router.state.historyAction).toBe('POP');
      });
    });

    describe('when the page was opened directly', () => {
      beforeEach(async () => {
        await open('/title/bb');
      });

      it('should go Home, in place of this page', async () => {
        await back();

        expect(heading()).toHaveTextContent('Home');
        expect(router.state.historyAction).toBe('REPLACE');
      });
    });
  });

  describe('not found', () => {
    describe.each([400, 404])('when the API answers %i', (code) => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockRejectedValue(
          new ApiError(code, { title: 'x', status: code, detail: 'secret detail' } as never),
        );
        await open('/title/nope');
      });

      it('should say so', () => {
        expect(heading()).toHaveTextContent('Title not found');
        expect(document.title).toBe('Title not found · Trackr');
      });

      it('should not offer to try again', () => {
        expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
      });

      it('should not show technical details', () => {
        expect(document.body).not.toHaveTextContent('secret detail');
      });

      it('should offer the way to Home', async () => {
        await user.click(screen.getByRole('link', { name: 'Go to Home' }));

        expect(heading()).toHaveTextContent('Home');
      });
    });
  });

  describe('errors', () => {
    describe.each([
      ['there are too many requests', new ApiError(429), /^Too many requests\. Wait a moment/],
      ['the API fails', new ApiError(500), /^Something went wrong while loading/],
      ['there is no connection', new ApiError(null), /can’t be reached/],
      ['something else breaks', new Error('secret detail'), /^Something went wrong while loading/],
    ])('when %s', (_label, error, message) => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockRejectedValueOnce(error);
        await open('/title/bb');
      });

      it('should say so, as an alert', () => {
        expect(screen.getByRole('alert')).toHaveTextContent(message);
        expect(heading()).toHaveTextContent('Title not available');
      });

      it('should say nothing else to screen readers', () => {
        expect(status()).toBe('');
      });

      it('should load it on retry', async () => {
        await retry();

        expect(heading()).toHaveTextContent('Breaking Bad');
        expect(asked()).toEqual(['bb', 'bb']);
      });

      it('should keep the focus in the content on retry', async () => {
        await retry();

        expect(document.activeElement).toContainElement(heading());
        expect(document.body).not.toHaveFocus();
      });
    });
  });
});
