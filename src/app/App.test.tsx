import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, Link, type RouteObject } from 'react-router';
import { App } from './App';
import { routes, withShell } from './routes';
import { sessionStore } from './sessionStore';

describe('App', () => {
  beforeEach(() => {
    // As when Trackr has said that this browser has no session.
    sessionStore.signOut();
  });

  const open = (path: string, pages: RouteObject[] = routes) => {
    render(<App router={createMemoryRouter(pages, { initialEntries: [path] })} />);
  };
  const heading = () => screen.getByRole('heading', { level: 1 });

  describe('routes', () => {
    describe.each([
      ['/', 'Home', 'Trackr'],
      ['/search', 'Search', 'Search · Trackr'],
      ['/search?q=matrix', 'Search', 'matrix · Search · Trackr'],
      ['/feed', 'Feed', 'Feed · Trackr'],
      ['/library', 'Library', 'Library · Trackr'],
      ['/discover', 'Discover', 'Discover · Trackr'],
      ['/nowhere', 'Page not found', 'Page not found · Trackr'],
      ['/feed/more', 'Page not found', 'Page not found · Trackr'],
      ['/title', 'Page not found', 'Page not found · Trackr'],
    ])('when the path is %s', (path, title, tab) => {
      beforeEach(() => {
        open(path);
      });

      it(`should show the heading "${title}"`, () => {
        expect(heading()).toHaveTextContent(title);
      });

      it(`should name the browser tab "${tab}"`, () => {
        expect(document.title).toBe(tab);
      });

      it('should have one main region', () => {
        expect(screen.getAllByRole('main')).toHaveLength(1);
      });
    });

    describe('when the path is a title', () => {
      beforeEach(() => {
        open('/title/00000000-0000-4000-8000-000000000001');
      });

      it('should show its page', async () => {
        // Tests have no network.
        expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
          'Title not available',
        );
      });
    });

    describe('when the tab /discover is empty', () => {
      beforeEach(() => {
        open('/discover');
      });

      it('should say so', () => {
        expect(screen.getByText(/Nothing here yet/)).toBeVisible();
      });
    });

    describe('when Feed is open and nobody is signed in', () => {
      beforeEach(() => {
        open('/feed');
      });

      it('should offer to sign in', () => {
        expect(screen.getByText(/Sign in to see new episodes/)).toBeVisible();
      });
    });

    describe('when Library is open and nobody is signed in', () => {
      beforeEach(() => {
        open('/library');
      });

      it('should offer to sign in', () => {
        expect(screen.getByText(/Sign in to see your list/)).toBeVisible();
      });
    });

    describe('when the page does not exist', () => {
      let user: ReturnType<typeof userEvent.setup>;

      beforeEach(() => {
        user = userEvent.setup();
        open('/nowhere');
      });

      it('should offer the way to Home', async () => {
        await user.click(screen.getByRole('link', { name: 'Go to Home' }));

        expect(heading()).toHaveTextContent('Home');
      });
    });
  });

  describe('crashes', () => {
    let user: ReturnType<typeof userEvent.setup>;
    const Bomb = () => {
      throw new Error('secret detail');
    };
    const pages = withShell([
      { index: true, element: <Link to="/bomb">Go</Link> },
      { path: 'bomb', element: <Bomb /> },
      { path: 'fine', element: <h1>Fine</h1> },
    ]);

    beforeEach(() => {
      user = userEvent.setup();
      // React reports the crash here too.
      vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.spyOn(console, 'warn').mockImplementation(() => {});
    });

    describe('when a page crashes', () => {
      beforeEach(() => {
        open('/bomb', pages);
      });

      it('should say so, inside the shell', () => {
        expect(screen.getByRole('main')).toContainElement(heading());
        expect(heading()).toHaveTextContent('Something went wrong');
      });

      it('should not show technical details', () => {
        expect(document.body).not.toHaveTextContent('secret detail');
      });
    });

    describe('when the visitor goes to another page', () => {
      let router: ReturnType<typeof createMemoryRouter>;

      beforeEach(async () => {
        router = createMemoryRouter(pages, { initialEntries: ['/'] });
        render(<App router={router} />);
        await user.click(screen.getByRole('link', { name: 'Go' }));
      });

      it('should leave the error behind', async () => {
        await router.navigate('/fine');

        expect(await screen.findByRole('heading', { name: 'Fine' })).toBeVisible();
      });
    });
  });
});
