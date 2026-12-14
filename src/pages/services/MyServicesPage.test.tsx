import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { ApiError } from '../../api/client';
import { getMyServices, listWatchProviders, setMyServices } from '../../api/services';
import type { WatchProvider } from '../../api/types';
import { createSessionStore, type SessionStore } from '../../lib/session';
import { SessionContext } from '../../lib/sessionContext';
import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { MyServicesPage } from './MyServicesPage';

vi.mock('../../api/services');

const provider = (id: number, name: string): WatchProvider => ({ id, name, logoUrl: null });
const SPAIN = [
  provider(8, 'Netflix'),
  provider(119, 'Amazon Prime Video'),
  provider(1899, 'HBO Max'),
];
const US = Array.from({ length: 30 }, (_, i) => provider(100 + i, `Service ${i + 1}`));

describe('MyServicesPage', () => {
  let user: ReturnType<typeof userEvent.setup>;
  let session: SessionStore;

  const toggle = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) });
  const list = () => screen.getByRole('list', { name: /^Services in/ });

  function openInSpanish(signedIn = true): void {
    if (signedIn) session.signIn({ id: '1', name: 'Ana', picture: null, language: 'es-ES' });
    const router = createMemoryRouter([{ path: '/services', element: <MyServicesPage /> }], {
      initialEntries: ['/services'],
    });
    render(
      <WordsContext value={es}>
        <SessionContext value={{ store: session, signInOffered: true }}>
          <RouterProvider router={router} />
        </SessionContext>
      </WordsContext>,
    );
  }

  function open(signedIn = true): void {
    if (signedIn) session.signIn({ id: '1', name: 'Ana', picture: null, language: 'en-US' });
    const router = createMemoryRouter([{ path: '/services', element: <MyServicesPage /> }], {
      initialEntries: ['/services'],
    });
    render(
      <SessionContext value={{ store: session, signInOffered: true }}>
        <RouterProvider router={router} />
      </SessionContext>,
    );
  }

  beforeEach(() => {
    user = userEvent.setup();
    session = createSessionStore();
    localStorage.setItem('trackr-country', 'ES');
    vi.mocked(listWatchProviders).mockImplementation(async (country) =>
      country === 'ES' ? SPAIN : country === 'US' ? US : [],
    );
    // 337 is from another country: it stays when the list is saved.
    vi.mocked(getMyServices).mockResolvedValue([119, 337]);
    vi.mocked(setMyServices).mockImplementation(async (ids) => [...ids].sort((a, b) => a - b));
  });

  afterEach(() => {
    localStorage.clear();
    vi.mocked(setMyServices).mockReset();
  });

  describe('MyServicesPage', () => {
    describe('when nobody is signed in', () => {
      beforeEach(() => {
        open(false);
      });

      it('should offer to sign in, without asking the API', () => {
        expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
        expect(getMyServices).not.toHaveBeenCalled();
      });
    });

    describe('when signed in', () => {
      beforeEach(async () => {
        open();
        await screen.findByRole('list', { name: 'Services in Spain' });
      });

      it("should show the country's services in its order, theirs pressed", () => {
        expect(
          within(list())
            .getAllByRole('button')
            .map((each) => each.textContent),
        ).toEqual(['Netflix+', 'Amazon Prime Video✓', 'HBO Max+']);
        expect(toggle('Amazon Prime Video')).toHaveAttribute('aria-pressed', 'true');
        expect(toggle('Netflix')).toHaveAttribute('aria-pressed', 'false');
      });
    });

    describe('when one is pressed', () => {
      beforeEach(async () => {
        open();
        await user.click(await screen.findByRole('button', { name: /^HBO Max/ }));
      });

      it('should save the whole list, keeping those of other countries, and show it pressed', () => {
        expect(setMyServices).toHaveBeenCalledWith([119, 337, 1899]);
        expect(toggle('HBO Max')).toHaveAttribute('aria-pressed', 'true');
      });
    });

    describe('when one of theirs is pressed', () => {
      beforeEach(async () => {
        open();
        await user.click(await screen.findByRole('button', { name: /^Amazon Prime Video/ }));
      });

      it('should take it away', () => {
        expect(setMyServices).toHaveBeenCalledWith([337]);
        expect(toggle('Amazon Prime Video')).toHaveAttribute('aria-pressed', 'false');
      });
    });

    describe('when a change is being saved', () => {
      beforeEach(async () => {
        vi.mocked(setMyServices).mockReturnValue(new Promise(() => {}));
        open();
        await user.click(await screen.findByRole('button', { name: /^HBO Max/ }));
      });

      it('should say so, and keep the focus on the one pressed', () => {
        expect(screen.getByRole('status')).toHaveTextContent('Saving…');
        expect(toggle('HBO Max')).toHaveFocus();
        expect(toggle('Netflix')).toHaveAttribute('aria-disabled', 'true');
      });
    });

    describe('when another is pressed while one is saved', () => {
      beforeEach(async () => {
        vi.mocked(setMyServices).mockReturnValue(new Promise(() => {}));
        open();
        await user.click(await screen.findByRole('button', { name: /^HBO Max/ }));
        await user.click(toggle('Netflix'));
      });

      it('should wait for the first', () => {
        expect(setMyServices).toHaveBeenCalledOnce();
      });
    });

    describe('when a change cannot be saved', () => {
      beforeEach(async () => {
        vi.mocked(setMyServices).mockRejectedValue(new ApiError(429));
        open();
        await user.click(await screen.findByRole('button', { name: /^HBO Max/ }));
      });

      it('should say why, and show what is saved', () => {
        expect(screen.getByRole('alert')).toHaveTextContent('Too many requests.');
        expect(toggle('HBO Max')).toHaveAttribute('aria-pressed', 'false');
        expect(toggle('HBO Max')).not.toHaveAttribute('aria-disabled', 'true');
      });
    });

    describe('when the country has more than 24', () => {
      beforeEach(async () => {
        localStorage.setItem('trackr-country', 'US');
        vi.mocked(getMyServices).mockResolvedValue([129]);
        open();
        await screen.findByRole('list', { name: 'Services in United States' });
      });

      it('should show the first 24 and theirs, then the rest when asked', async () => {
        expect(within(list()).getAllByRole('button')).toHaveLength(25);

        await user.click(screen.getByRole('button', { name: 'Show all (5 more)' }));

        expect(within(list()).getAllByRole('button')).toHaveLength(30);
      });
    });

    describe('when another country is chosen', () => {
      beforeEach(async () => {
        open();
        await user.selectOptions(
          await screen.findByRole('combobox', { name: 'Country' }),
          'United States',
        );
      });

      it("should show that country's, and remember it", async () => {
        expect(
          await screen.findByRole('list', { name: 'Services in United States' }),
        ).toBeVisible();
        expect(localStorage.getItem('trackr-country')).toBe('US');
      });
    });

    describe('when the services cannot be loaded', () => {
      beforeEach(async () => {
        vi.mocked(listWatchProviders).mockRejectedValueOnce(new ApiError(503));
        open();
        await user.click(await screen.findByRole('button', { name: 'Try again' }));
      });

      it('should say so, and load them again when asked', async () => {
        expect(await screen.findByRole('list', { name: 'Services in Spain' })).toBeVisible();
        expect(listWatchProviders).toHaveBeenCalledTimes(2);
      });
    });
  });

  describe('words', () => {
    describe('when the website is in Spanish and nobody is signed in', () => {
      beforeEach(() => {
        openInSpanish(false);
      });

      it('should offer to sign in, in Spanish', () => {
        expect(screen.getByRole('heading', { level: 1, name: 'Mis servicios' })).toBeVisible();
        expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeInTheDocument();
        expect(screen.getByText(/^Inicia sesión para elegir tus servicios/)).toBeVisible();
      });
    });

    describe('when the website is in Spanish and someone is signed in', () => {
      beforeEach(async () => {
        openInSpanish();
        await screen.findByRole('list', { name: 'Servicios en España' });
      });

      it('should show the page in Spanish, the country too', () => {
        expect(screen.getByText(/^Elige los servicios que tienes/)).toBeVisible();
      });
    });

    describe('when the website is in Spanish and the country has more services than shown', () => {
      beforeEach(async () => {
        localStorage.setItem('trackr-country', 'US');
        openInSpanish();
        await screen.findByRole('list', { name: 'Servicios en Estados Unidos' });
      });

      it('should offer to show all, in Spanish', () => {
        expect(screen.getByRole('button', { name: 'Mostrar todos (6 más)' })).toBeVisible();
      });
    });

    describe('when the website is in Spanish and a change is being saved', () => {
      beforeEach(async () => {
        vi.mocked(setMyServices).mockReturnValue(new Promise(() => {}));
        openInSpanish();
        await user.click(await screen.findByRole('button', { name: /^HBO Max/ }));
      });

      it('should say so in Spanish', () => {
        expect(screen.getByRole('status')).toHaveTextContent('Guardando…');
      });
    });

    describe('when the website is in Spanish and a change fails', () => {
      beforeEach(async () => {
        vi.mocked(setMyServices).mockRejectedValue(new ApiError(500));
        openInSpanish();
        await user.click(await screen.findByRole('button', { name: /^HBO Max/ }));
      });

      it('should say so in Spanish', () => {
        expect(screen.getByRole('alert')).toHaveTextContent(
          'No se pudieron cambiar tus servicios. Inténtalo de nuevo.',
        );
      });
    });

    describe('when the website is in Spanish and the services fail to load', () => {
      beforeEach(async () => {
        vi.mocked(listWatchProviders).mockRejectedValueOnce(new ApiError(503));
        openInSpanish();
        await screen.findByRole('alert');
      });

      it('should say so in Spanish', () => {
        expect(screen.getByRole('alert')).toHaveTextContent('No se pudieron cargar los servicios.');
      });
    });

    describe('when the website is in Spanish and the country has no services', () => {
      beforeEach(async () => {
        localStorage.setItem('trackr-country', 'FR');
        openInSpanish();
        await screen.findByText('No se conocen servicios en este país.');
      });

      it('should say so in Spanish', () => {
        expect(screen.getByText('No se conocen servicios en este país.')).toBeVisible();
      });
    });
  });
});
