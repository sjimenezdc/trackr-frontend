import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { WatchOptions as Options, WatchService } from '../../api/types';
import { WatchOptions } from './WatchOptions';
import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';

const LINK = 'https://www.themoviedb.org/movie/976893-perfect-days/watch?locale=ES';
const service = (
  id: number,
  name: string,
  logoUrl: string | null = null,
  url: string | null = null,
): WatchService => ({ id, name, logoUrl, url });
const prime = service(119, 'Amazon Prime Video', 'https://image.tmdb.org/t/p/w92/prime.png');
const movistar = service(149, 'Movistar Plus+ Ficción Total');
const max = service(1899, 'HBO Max');
const kanopy = service(191, 'Kanopy');
const apple = service(2, 'Apple TV Store');
const options = (changes: Partial<Options> = {}): Options => ({
  country: 'ES',
  link: LINK,
  subscription: [],
  free: [],
  ads: [],
  rent: [],
  buy: [],
  fetchedAt: '2026-12-09T12:00:00.000Z',
  countries: ['ES'],
  ...changes,
});
/** The country chosen, and nothing done when another is. */
const choice = (country = 'ES') => ({ country, onChange: () => {} });

describe('WatchOptions', () => {
  const panel = () => screen.getByRole('region', { name: 'Where to watch' });
  const links = () =>
    within(panel())
      .getAllByRole('link')
      .map((link) => [link.textContent, link.getAttribute('href')]);
  const more = () => screen.getByRole('button', { name: /more ways to watch$/ });
  /** Opens the list under the bar, where the other services are. */
  const openMore = () => userEvent.click(more());

  describe('WatchOptions', () => {
    describe('when it streams on several services', () => {
      beforeEach(() => {
        render(
          <WatchOptions
            state="ready"
            choice={choice()}
            options={options({ subscription: [prime, movistar, max], rent: [apple] })}
          />,
        );
      });

      it('should say for which country, by its code', () => {
        expect(screen.getByRole('combobox', { name: 'Country' })).toHaveValue('ES');
        expect(panel()).toHaveTextContent(/ES/);
      });

      it('should count the others and rent or buy behind one closed button', () => {
        expect(more()).toHaveAccessibleName('+3 more ways to watch');
        expect(more()).toHaveAttribute('aria-expanded', 'false');
        expect(screen.queryByRole('list')).toBeNull();
        expect(screen.queryByRole('link', { name: /^Rent or buy/ })).toBeNull();
      });
    });

    describe('when the others are opened', () => {
      beforeEach(async () => {
        render(
          <WatchOptions
            state="ready"
            choice={choice()}
            options={options({ subscription: [prime, movistar, max], rent: [apple] })}
          />,
        );
        await openMore();
      });

      it('should say it is open', () => {
        expect(more()).toHaveAttribute('aria-expanded', 'true');
        expect(document.getElementById(more().getAttribute('aria-controls') ?? '')).toBeVisible();
      });

      it('should offer the first one as the main button, with its logo', () => {
        const main = screen.getByRole('link', { name: /^Watch on Amazon Prime Video/ });

        expect(main).toHaveAccessibleName('Watch on Amazon Prime Video (opens in a new tab)');
        expect(within(main).getByRole('presentation')).toHaveAttribute('src', prime.logoUrl);
      });

      it('should list the others, as "Also on"', () => {
        const others = screen.getByRole('list', { name: 'Also on' });

        expect(
          within(others)
            .getAllByRole('listitem')
            .map((item) => item.textContent),
        ).toEqual([
          'Movistar Plus+ Ficción Total ↗ (opens in a new tab)',
          'HBO Max ↗ (opens in a new tab)',
        ]);
      });

      it("should send every link to TMDB's page for the country, in a new tab", () => {
        const services = within(panel())
          .getAllByRole('link')
          .filter((link) => link.textContent !== 'JustWatch (opens in a new tab)');

        expect(services.map((link) => link.getAttribute('href'))).toEqual([LINK, LINK, LINK, LINK]);
        expect(services.every((link) => link.getAttribute('target') === '_blank')).toBe(true);
        expect(services.every((link) => link.getAttribute('rel') === 'noopener')).toBe(true);
      });

      it('should offer to rent or buy it', () => {
        expect(screen.getByRole('link', { name: /^Rent or buy/ })).toHaveAttribute('href', LINK);
      });

      it('should credit JustWatch', () => {
        expect(panel()).toHaveTextContent('Availability from JustWatch');
        expect(screen.getByRole('link', { name: /^JustWatch/ })).toHaveAttribute(
          'href',
          'https://www.justwatch.com',
        );
      });
    });

    describe('when some services have the title on a page of their own', () => {
      const NETFLIX = 'https://www.netflix.com/title/81716892';
      const MAX = 'https://www.hbomax.com/feature/urn:hbo:feature:GXdu2UQAP-qXCPQEAADfL';

      beforeEach(async () => {
        render(
          <WatchOptions
            state="ready"
            choice={choice()}
            options={options({
              subscription: [
                service(8, 'Netflix', null, NETFLIX),
                movistar,
                service(1899, 'HBO Max', null, MAX),
              ],
              rent: [apple],
            })}
          />,
        );
        await openMore();
      });

      it("should send each to its own page, the others to TMDB's, and renting to TMDB's", () => {
        expect(links()).toEqual([
          ['Watch on Netflix ↗ (opens in a new tab)', NETFLIX],
          ['Movistar Plus+ Ficción Total ↗ (opens in a new tab)', LINK],
          ['HBO Max ↗ (opens in a new tab)', MAX],
          ['Rent or buy ↗ (opens in a new tab)', LINK],
          ['JustWatch (opens in a new tab)', 'https://www.justwatch.com'],
        ]);
      });

      it('should still open them in a new tab', () => {
        const own = screen.getByRole('link', { name: /^Watch on Netflix/ });

        expect(own).toHaveAttribute('target', '_blank');
        expect(own).toHaveAttribute('rel', 'noopener');
      });
    });

    describe("when a service has its own page but TMDB's page is missing", () => {
      beforeEach(() => {
        render(
          <WatchOptions
            state="ready"
            choice={choice()}
            options={options({
              link: null,
              subscription: [service(8, 'Netflix', null, 'https://www.netflix.com/title/1'), prime],
            })}
          />,
        );
      });

      it('should offer it, and leave out the one with nowhere to go', () => {
        expect(screen.queryByRole('button', { name: /more ways to watch$/ })).toBeNull();
        expect(links().map(([text]) => text)).toEqual([
          'Watch on Netflix ↗ (opens in a new tab)',
          'JustWatch (opens in a new tab)',
        ]);
      });
    });

    describe('when it is free on one service and with a subscription on another', () => {
      beforeEach(async () => {
        render(
          <WatchOptions
            state="ready"
            choice={choice()}
            options={options({ free: [kanopy], ads: [kanopy], subscription: [max] })}
          />,
        );
        await openMore();
      });

      it('should put the subscription first, and each service once', () => {
        expect(links().map(([text]) => text)).toEqual([
          'Watch on HBO Max ↗ (opens in a new tab)',
          'Kanopy ↗ (opens in a new tab)',
          'JustWatch (opens in a new tab)',
        ]);
      });
    });

    describe('when it can only be rented or bought', () => {
      beforeEach(() => {
        render(
          <WatchOptions
            state="ready"
            choice={choice()}
            options={options({ rent: [apple], buy: [apple] })}
          />,
        );
      });

      it('should say it is not streaming, and offer to rent or buy it in the bar', () => {
        expect(screen.queryByRole('button', { name: /more ways to watch$/ })).toBeNull();
        expect(panel()).toHaveTextContent('Not streaming right now.');
        expect(links().map(([text]) => text)).toEqual([
          'Rent or buy ↗ (opens in a new tab)',
          'JustWatch (opens in a new tab)',
        ]);
      });
    });

    describe('when Escape is pressed in the open list', () => {
      beforeEach(async () => {
        render(
          <WatchOptions
            state="ready"
            choice={choice()}
            options={options({ subscription: [prime, movistar] })}
          />,
        );
        await openMore();
        screen.getByRole('link', { name: /^Movistar/ }).focus();
        await userEvent.keyboard('{Escape}');
      });

      it('should close it, and give the focus back to its button', () => {
        expect(screen.queryByRole('list')).toBeNull();
        expect(more()).toHaveAttribute('aria-expanded', 'false');
        expect(more()).toHaveFocus();
      });
    });

    describe('when the open list is closed with its button', () => {
      beforeEach(async () => {
        render(
          <WatchOptions
            state="ready"
            choice={choice()}
            options={options({ subscription: [prime, movistar] })}
          />,
        );
        await openMore();
        await openMore();
      });

      it('should hide the others again', () => {
        expect(screen.queryByRole('list')).toBeNull();
        expect(more()).toHaveAttribute('aria-expanded', 'false');
      });
    });

    describe('when there is nothing in the country', () => {
      beforeEach(() => {
        render(
          <WatchOptions
            state="ready"
            choice={choice('US')}
            options={options({ country: 'US', link: null })}
          />,
        );
      });

      it('should say it is not streaming, with only the credit', () => {
        expect(screen.getByRole('combobox', { name: 'Country' })).toHaveValue('US');
        expect(panel()).toHaveTextContent('Not streaming right now.');
        expect(links().map(([text]) => text)).toEqual(['JustWatch (opens in a new tab)']);
      });
    });

    describe('when there are services but no link', () => {
      beforeEach(() => {
        render(
          <WatchOptions
            state="ready"
            choice={choice()}
            options={options({ link: null, subscription: [prime] })}
          />,
        );
      });

      it('should not offer a button that goes nowhere', () => {
        expect(panel()).not.toHaveTextContent('Watch on');
        expect(panel()).toHaveTextContent('Not streaming right now.');
        expect(links().map(([text]) => text)).toEqual(['JustWatch (opens in a new tab)']);
      });
    });

    describe('when the user has two of the services that stream it', () => {
      beforeEach(async () => {
        render(
          <WatchOptions
            state="ready"
            choice={choice()}
            options={options({ subscription: [prime, movistar, max], free: [kanopy] })}
            mine={new Set([1899, 191, 8])}
          />,
        );
        await openMore();
      });

      it('should start with the first of theirs, then theirs, then the rest', () => {
        expect(screen.getByRole('link', { name: /^Watch on HBO Max/ })).toBeVisible();
        expect(
          within(screen.getByRole('list', { name: 'Also yours' })).getAllByRole('link'),
        ).toHaveLength(1);
        expect(screen.getByRole('list', { name: 'Also yours' })).toHaveTextContent('Kanopy');
        expect(screen.getByRole('list', { name: 'Elsewhere' })).toHaveTextContent(
          /^Amazon Prime Video.*Movistar Plus\+ Ficción Total/,
        );
      });
    });

    describe("when none of the user's services stream it", () => {
      beforeEach(async () => {
        render(
          <WatchOptions
            state="ready"
            choice={choice()}
            options={options({ subscription: [prime, movistar] })}
            mine={new Set([8])}
          />,
        );
        await openMore();
      });

      it('should be as signed out', () => {
        expect(screen.getByRole('link', { name: /^Watch on Amazon Prime Video/ })).toBeVisible();
        expect(screen.queryByRole('list', { name: 'Also yours' })).toBeNull();
        expect(screen.getByRole('list', { name: 'Also on' })).toHaveTextContent('Movistar');
      });
    });

    describe('when it is known in several countries', () => {
      let onChange: ReturnType<typeof vi.fn<(country: string) => void>>;

      beforeEach(() => {
        onChange = vi.fn<(country: string) => void>();
        render(
          <WatchOptions
            state="ready"
            choice={{ country: 'FR', onChange }}
            options={options({ country: 'FR', link: null, countries: ['US', 'ES', 'GB'] })}
          />,
        );
      });

      it('should offer them by name, in order, with the chosen one even if nothing is known there', () => {
        const select = screen.getByRole('combobox', { name: 'Country' });

        expect(
          within(select)
            .getAllByRole('option')
            .map((option) => option.textContent),
        ).toEqual(['France', 'Spain', 'United Kingdom', 'United States']);
        expect(select).toHaveValue('FR');
      });

      it('should say when another is chosen', async () => {
        await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Country' }), 'Spain');

        expect(onChange).toHaveBeenCalledWith('ES');
      });
    });

    describe('when another country is loading', () => {
      beforeEach(() => {
        render(
          <WatchOptions
            state="ready"
            choice={choice('US')}
            options={options({ subscription: [prime] })}
            updating
          />,
        );
      });

      it("should dim the last country's services, out of reach, and say what is loading", () => {
        expect(panel()).toHaveAttribute('aria-busy', 'true');
        expect(screen.getByRole('link', { name: /^Watch on/ }).closest('[inert]')).not.toBeNull();
        expect(screen.getByRole('status')).toHaveTextContent('Loading United States…');
      });
    });

    describe('when another country could not be loaded', () => {
      let onRetry: ReturnType<typeof vi.fn<() => void>>;

      beforeEach(async () => {
        onRetry = vi.fn<() => void>();
        render(
          <WatchOptions
            state="ready"
            choice={choice('US')}
            options={options({ subscription: [prime] })}
            problem={{ message: 'Too many requests.', onRetry }}
          />,
        );
        await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
      });

      it("should say why in the bar, without the last country's services, and try again when asked", () => {
        expect(within(panel()).getByRole('alert')).toHaveTextContent('Too many requests.');
        expect(screen.queryByRole('link', { name: /^Watch on/ })).toBeNull();
        expect(screen.queryByRole('button', { name: /more ways to watch$/ })).toBeNull();
        expect(screen.getByRole('combobox', { name: 'Country' })).toHaveValue('US');
        expect(onRetry).toHaveBeenCalledOnce();
      });
    });

    describe('when it is loading', () => {
      beforeEach(() => {
        render(<WatchOptions state="loading" />);
      });

      it('should show no panel yet', () => {
        expect(screen.queryByRole('region')).toBeNull();
      });
    });

    describe('when it could not be loaded', () => {
      let onRetry: ReturnType<typeof vi.fn<() => void>>;

      beforeEach(async () => {
        onRetry = vi.fn<() => void>();
        render(<WatchOptions state="error" message="Too many requests." onRetry={onRetry} />);
        await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
      });

      it('should say why, and try again when asked', () => {
        expect(screen.getByRole('alert')).toHaveTextContent('Too many requests.');
        expect(onRetry).toHaveBeenCalledOnce();
      });
    });
  });

  describe('WatchOptions in Spanish', () => {
    const inSpanish = (element: React.ReactElement) =>
      render(<WordsContext value={es}>{element}</WordsContext>);
    const spanishPanel = () => screen.getByRole('region', { name: 'Dónde ver' });

    describe('when it streams on several services and the others are opened', () => {
      beforeEach(async () => {
        inSpanish(
          <WatchOptions
            state="ready"
            choice={choice()}
            options={options({ subscription: [prime, movistar], rent: [apple] })}
            mine={new Set([movistar.id])}
          />,
        );
        await userEvent.click(screen.getByRole('button', { name: '+2 formas más de verlo' }));
      });

      it('should say where to watch it in Spanish', () => {
        expect(
          within(spanishPanel())
            .getAllByRole('link')
            .map((link) => link.textContent),
        ).toEqual([
          'Ver en Movistar Plus+ Ficción Total ↗ (se abre en una pestaña nueva)',
          'Amazon Prime Video ↗ (se abre en una pestaña nueva)',
          'Alquilar o comprar ↗ (se abre en una pestaña nueva)',
          'JustWatch (se abre en una pestaña nueva)',
        ]);
        expect(screen.getByRole('list', { name: 'En otros' })).toBeInTheDocument();
        expect(screen.getByRole('combobox', { name: 'País' })).toHaveValue('ES');
        expect(spanishPanel()).toHaveTextContent('Disponibilidad de JustWatch');
      });
    });

    describe('when it streams nowhere, and another country is loading', () => {
      beforeEach(() => {
        inSpanish(
          <WatchOptions
            state="ready"
            choice={choice('DE')}
            options={options({ rent: [apple], countries: ['DE', 'ES'] })}
            updating
          />,
        );
      });

      it('should say so in Spanish, naming the country in Spanish', () => {
        expect(spanishPanel()).toHaveTextContent('No está en streaming ahora mismo.');
        expect(screen.getByRole('status')).toHaveTextContent('Cargando Alemania…');
      });
    });

    describe('when it failed', () => {
      beforeEach(() => {
        inSpanish(<WatchOptions state="error" message="x" onRetry={() => {}} />);
      });

      it('should offer to try again in Spanish', () => {
        expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
      });
    });
  });
});
