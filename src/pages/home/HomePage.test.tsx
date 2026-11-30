import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { HomePage } from './HomePage';

describe('HomePage', () => {
  let router: ReturnType<typeof createMemoryRouter>;
  let user: ReturnType<typeof userEvent.setup>;
  let fetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    user = userEvent.setup();
    router = createMemoryRouter([
      { path: '/', element: <HomePage /> },
      { path: '/search', element: <p>Results</p> },
    ]);
    render(<RouterProvider router={router} />);
  });

  describe('search', () => {
    describe.each([
      ['the matrix', 'the matrix'],
      ['  dune ', 'dune'],
      ['a&b=c #1 50%+?', 'a&b=c #1 50%+?'],
      ['Shōgun 🎬', 'Shōgun 🎬'],
    ])('when searching for "%s"', (text, expected) => {
      beforeEach(async () => {
        await user.type(screen.getByRole('searchbox'), text);
      });

      it('should open the search page with the text in the address', async () => {
        await user.keyboard('{Enter}');

        const { pathname, search } = router.state.location;
        expect(pathname).toBe('/search');
        expect([...new URLSearchParams(search)]).toEqual([['q', expected]]);
      });
    });

    describe('when searching for nothing', () => {
      it('should stay on Home', async () => {
        await user.click(screen.getByRole('button', { name: 'Search' }));

        expect(router.state.location.pathname).toBe('/');
      });
    });
  });

  describe('Continue', () => {
    describe('when nobody is signed in', () => {
      it('should be empty', () => {
        expect(screen.getByText(/Nothing to continue yet/)).toBeVisible();
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      });
    });
  });

  describe('Feed', () => {
    describe('when nobody is signed in', () => {
      it('should be a preview', () => {
        const feed = within(screen.getByRole('region', { name: 'Feed' }));

        expect(feed.getByText('Preview')).toBeVisible();
      });
    });
  });

  describe('order', () => {
    describe('when Home is open', () => {
      it('should have Continue and then Feed', () => {
        const titles = screen.getAllByRole('heading', { level: 2 });

        expect(titles.map((title) => title.textContent)).toEqual(['Continue', 'Feed']);
      });

      it('should have nothing left to come', () => {
        expect(screen.queryByText(/on (its|their) way/)).not.toBeInTheDocument();
      });
    });
  });

  describe('network', () => {
    describe('when Home is open and someone types', () => {
      beforeEach(async () => {
        await user.type(screen.getByRole('searchbox'), 'matrix');
      });

      it('should not call the API', () => {
        expect(fetch).not.toHaveBeenCalled();
      });
    });
  });
});
