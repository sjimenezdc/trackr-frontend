import { useEffect } from 'react';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { App } from '../App';
import { pageReloads } from '../language';
import { routes, withShell } from '../routes';
import { sessionStore } from '../sessionStore';
import { themeStore } from '../themeStore';

describe('AppShell', () => {
  let user: ReturnType<typeof userEvent.setup>;
  let router: ReturnType<typeof createMemoryRouter>;

  const open = (path: string, pages = routes) => {
    router = createMemoryRouter(pages, { initialEntries: [path] });
    render(<App router={router} />);
  };
  const nav = () => screen.getByRole('navigation', { name: 'Main' });
  const tab = (name: string) => within(nav()).getByRole('link', { name });
  const currentTabs = () =>
    within(nav())
      .getAllByRole('link')
      .filter((link) => link.hasAttribute('aria-current'))
      .map((link) => [link.textContent, link.getAttribute('aria-current')]);

  beforeEach(() => {
    user = userEvent.setup();
    // As when Trackr has said that this browser has no session.
    sessionStore.signOut();
  });

  describe('TabNav', () => {
    describe('when the app is open', () => {
      beforeEach(() => {
        open('/');
      });

      it('should have the four tabs, in order', () => {
        const links = within(nav()).getAllByRole('link');

        expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
          ['Home', '/'],
          ['Feed', '/feed'],
          ['Library', '/library'],
          ['Discover', '/discover'],
        ]);
      });
    });

    describe.each([
      ['/', [['Home', 'page']]],
      ['/feed', [['Feed', 'page']]],
      ['/feed/', [['Feed', 'page']]],
      ['/library', [['Library', 'page']]],
      ['/discover', [['Discover', 'page']]],
      ['/search', [['Home', 'true']]],
      ['/search?q=matrix', [['Home', 'true']]],
      ['/title/00000000-0000-4000-8000-000000000001', []],
      ['/nowhere', []],
    ])('when the path is %s', (path, expected) => {
      beforeEach(() => {
        open(path);
      });

      it(`should mark ${JSON.stringify(expected)} as current`, () => {
        expect(currentTabs()).toEqual(expected);
      });
    });

    describe('when a tab is clicked', () => {
      beforeEach(() => {
        open('/');
      });

      it('should open its page', async () => {
        await user.click(tab('Library'));

        expect(screen.getByRole('heading', { level: 1, name: 'Library' })).toBeVisible();
        expect(currentTabs()).toEqual([['Library', 'page']]);
      });
    });
  });

  describe('TopBar', () => {
    describe('when the brand is clicked', () => {
      beforeEach(() => {
        open('/feed');
      });

      it('should go Home', async () => {
        await user.click(screen.getByRole('link', { name: 'Trackr' }));

        expect(router.state.location.pathname).toBe('/');
      });
    });

    describe('when the theme is light', () => {
      beforeEach(() => {
        if (themeStore.get() === 'dark') themeStore.toggle();
        open('/');
      });

      it('should offer and apply the dark theme', async () => {
        await user.click(screen.getByRole('button', { name: 'Switch to dark theme' }));

        expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
        expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeVisible();
      });
    });

    describe('when the theme is dark', () => {
      beforeEach(() => {
        if (themeStore.get() === 'light') themeStore.toggle();
        open('/');
      });

      it('should offer and apply the light theme', async () => {
        await user.click(screen.getByRole('button', { name: 'Switch to light theme' }));

        expect(document.documentElement).toHaveAttribute('data-theme', 'light');
      });
    });

    describe('when nobody is signed in', () => {
      beforeEach(() => {
        open('/');
      });

      it('should have the theme and Sign in, and no other controls', () => {
        const buttons = within(screen.getByRole('banner')).getAllByRole('button');

        expect(
          buttons.map((button) => button.getAttribute('aria-label') ?? button.textContent),
        ).toEqual([expect.stringMatching(/^Switch to/), 'Sign in']);
      });
    });
  });

  describe('Footer', () => {
    describe.each(['/', '/feed', '/nowhere'])('when the path is %s', (path) => {
      beforeEach(() => {
        open(path);
      });

      it('should have the notice of TMDB', () => {
        expect(screen.getByRole('contentinfo')).toHaveTextContent(
          'This product uses the TMDB API but is not endorsed or certified by TMDB.',
        );
      });
    });
  });

  describe('Back', () => {
    const back = () => screen.queryByRole('button', { name: 'Back' });

    describe.each(['/search', '/search?q=matrix', '/title/00000000-0000-4000-8000-000000000001'])(
      'when the path is %s',
      (path) => {
        beforeEach(async () => {
          await act(async () => open(path));
          // The search page gives its box the focus: start from the top, as a new visit.
          (document.activeElement as HTMLElement | null)?.blur();
        });

        it('should be in the bar', () => {
          expect(screen.getByRole('banner')).toContainElement(back());
        });

        it('should be the first control after the skip link', async () => {
          await user.tab();
          await user.tab();

          expect(back()).toHaveFocus();
        });
      },
    );

    describe.each(['/', '/feed', '/library', '/discover', '/nowhere'])(
      'when the path is %s',
      (path) => {
        beforeEach(() => {
          open(path);
        });

        it('should not be there', () => {
          expect(back()).not.toBeInTheDocument();
        });
      },
    );

    describe('when the page crashed', () => {
      const Bomb = () => {
        throw new Error('secret detail');
      };

      beforeEach(async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        await act(async () =>
          open(
            '/bomb',
            withShell([
              { index: true, element: <h1>Home</h1> },
              { path: 'bomb', element: <Bomb />, handle: { hasBack: true } },
            ]),
          ),
        );
      });

      it('should still work', async () => {
        await user.click(screen.getByRole('button', { name: 'Back' }));

        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Home');
      });
    });
  });

  describe('keyboard', () => {
    beforeEach(() => {
      open('/feed');
    });

    describe('when pressing Tab from the start', () => {
      it('should go through skip link, brand, theme, Sign in and tabs', async () => {
        const names: (string | null | undefined)[] = [];
        for (let i = 0; i < 8; i++) {
          await user.tab();
          const element = document.activeElement;
          names.push(element?.getAttribute('aria-label') ?? element?.textContent);
        }

        expect(names).toEqual([
          'Skip to content',
          'Trackr',
          expect.stringMatching(/^Switch to/),
          'Sign in',
          'Home',
          'Feed',
          'Library',
          'Discover',
        ]);
      });
    });

    describe('when a tab has focus', () => {
      beforeEach(() => {
        tab('Discover').focus();
      });

      it('should open with Enter', async () => {
        await user.keyboard('{Enter}');

        expect(router.state.location.pathname).toBe('/discover');
      });
    });

    describe('when using the skip link', () => {
      it('should point to the content', () => {
        const link = screen.getByRole('link', { name: 'Skip to content' });

        expect(link).toHaveAttribute('href', `#${screen.getByRole('main').id}`);
      });

      it('should give it the focus, without a new page in the history', async () => {
        await user.click(screen.getByRole('link', { name: 'Skip to content' }));

        expect(screen.getByRole('main')).toHaveFocus();
        expect(window.location.hash).toBe('');
      });
    });
  });

  describe('focus', () => {
    describe('when the skip link was used before going to another page', () => {
      beforeEach(() => {
        open(
          '/one',
          withShell([
            { path: 'one', element: <h1>One</h1> },
            { path: 'two', element: <h1>Two</h1> },
          ]),
        );
        screen.getByRole('main').focus();
      });

      it('should move to the new heading', async () => {
        await act(() => router.navigate('/two'));

        expect(screen.getByRole('heading', { name: 'Two' })).toHaveFocus();
      });
    });

    describe('when the new page gives the focus to something of its own', () => {
      const Typing = () => <input aria-label="Own" ref={(input) => input?.focus()} />;

      beforeEach(() => {
        open(
          '/one',
          withShell([
            { path: 'one', element: <h1>One</h1> },
            {
              path: 'two',
              element: (
                <>
                  <h1>Two</h1>
                  <Typing />
                </>
              ),
            },
          ]),
        );
      });

      it('should leave it there', async () => {
        await act(() => router.navigate('/two'));

        expect(screen.getByRole('textbox', { name: 'Own' })).toHaveFocus();
      });
    });

    describe('when the first page opens', () => {
      beforeEach(() => {
        open('/feed');
      });

      it('should leave the focus alone', () => {
        expect(document.body).toHaveFocus();
      });
    });

    describe('when going to another page', () => {
      beforeEach(() => {
        open('/feed');
      });

      it('should move to its heading', async () => {
        await user.click(tab('Library'));

        expect(screen.getByRole('heading', { level: 1, name: 'Library' })).toHaveFocus();
      });
    });

    describe('when going back to the first page', () => {
      beforeEach(async () => {
        open('/feed');
        await user.click(tab('Library'));
      });

      it('should move to its heading', async () => {
        await act(() => router.navigate(-1));

        expect(await screen.findByRole('heading', { level: 1, name: 'Feed' })).toHaveFocus();
      });
    });

    describe('when only the query changes', () => {
      beforeEach(() => {
        open('/typing', withShell([{ path: 'typing', element: <input aria-label="Search" /> }]));
        screen.getByRole('textbox').focus();
      });

      it('should leave the focus alone', async () => {
        await act(() => router.navigate('/typing?q=m'));

        expect(screen.getByRole('textbox')).toHaveFocus();
      });
    });

    describe('when the new page has no heading yet', () => {
      beforeEach(() => {
        open(
          '/one',
          withShell([
            { path: 'one', element: <h1>One</h1> },
            { path: 'two', element: <p>Loading</p> },
          ]),
        );
      });

      it('should move to the content', async () => {
        await act(() => router.navigate('/two'));

        expect(screen.getByRole('main')).toHaveFocus();
      });
    });
  });

  describe('reloads', () => {
    describe('when the page must load again, e.g. in another language', () => {
      let mounts: number;

      beforeEach(async () => {
        mounts = 0;
        const Counted = () => {
          useEffect(() => {
            mounts += 1;
          }, []);
          return <h1>Counted</h1>;
        };
        await act(async () => open('/', withShell([{ index: true, element: <Counted /> }])));
        act(() => pageReloads.reload());
      });

      it('should show the page anew', () => {
        expect(mounts).toBe(2);
      });
    });
  });

  describe('words', () => {
    describe('when someone whose account is in Spanish signs in', () => {
      beforeEach(() => {
        open('/');
        act(() => sessionStore.signIn({ id: 'a1', name: 'Ana', picture: null, language: 'es-ES' }));
      });

      afterEach(() => {
        act(() => sessionStore.signOut());
      });

      it('should show the shell in Spanish at once, and say so on the page', () => {
        expect(
          within(screen.getByRole('navigation', { name: 'Principal' }))
            .getAllByRole('link')
            .map((link) => link.textContent),
        ).toEqual(['Inicio', 'Novedades', 'Biblioteca', 'Descubrir']);
        expect(screen.getByRole('link', { name: 'Saltar al contenido' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /^Cambiar al tema/ })).toBeVisible();
        expect(screen.getByText(/TMDB no lo respalda/)).toBeVisible();
        expect(document.documentElement.lang).toBe('es');
      });
    });

    describe('when someone in Spanish is on a page with a back button', () => {
      beforeEach(() => {
        open(
          '/back',
          withShell([{ path: 'back', element: <h1>Atrás</h1>, handle: { hasBack: true } }]),
        );
        act(() => sessionStore.signIn({ id: 'a1', name: 'Ana', picture: null, language: 'es-ES' }));
      });

      afterEach(() => {
        act(() => sessionStore.signOut());
      });

      it('should name it in Spanish', () => {
        expect(screen.getByRole('button', { name: 'Atrás' })).toBeVisible();
      });
    });

    describe('when they sign out again', () => {
      beforeEach(() => {
        open('/');
        act(() => sessionStore.signIn({ id: 'a1', name: 'Ana', picture: null, language: 'es-ES' }));
        act(() => sessionStore.signOut());
      });

      it("should go back to the browser's language", () => {
        expect(tab('Home')).toBeVisible();
        expect(document.documentElement.lang).toBe('en');
      });
    });
  });
});
