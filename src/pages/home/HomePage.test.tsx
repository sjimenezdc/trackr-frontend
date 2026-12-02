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
    describe('when the search box is clicked', () => {
      it('should open the search page, empty', async () => {
        await user.click(screen.getByRole('link', { name: 'Search titles…' }));

        expect(router.state.location.pathname).toBe('/search');
        expect(router.state.location.search).toBe('');
      });
    });

    describe('when Home is open', () => {
      it('should have nothing to type in', () => {
        expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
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
    describe('when Home is open', () => {
      it('should not call the API', () => {
        expect(fetch).not.toHaveBeenCalled();
      });
    });
  });
});
