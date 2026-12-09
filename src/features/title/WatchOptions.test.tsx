import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { WatchOptions as Options, WatchService } from '../../api/types';
import { WatchOptions } from './WatchOptions';

const LINK = 'https://www.themoviedb.org/movie/976893-perfect-days/watch?locale=ES';
const service = (id: number, name: string, logoUrl: string | null = null): WatchService => ({
  id,
  name,
  logoUrl,
});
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
  ...changes,
});

describe('WatchOptions', () => {
  const panel = () => screen.getByRole('region', { name: 'Where to watch' });
  const links = () =>
    within(panel())
      .getAllByRole('link')
      .map((link) => [link.textContent, link.getAttribute('href')]);

  describe('WatchOptions', () => {
    describe('when it streams on several services', () => {
      beforeEach(() => {
        render(
          <WatchOptions
            state="ready"
            options={options({ subscription: [prime, movistar, max], rent: [apple] })}
          />,
        );
      });

      it('should say for which country', () => {
        expect(within(panel()).getByText('Spain')).toBeVisible();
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
          'Movistar Plus+ Ficción Total (opens in a new tab)',
          'HBO Max (opens in a new tab)',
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

    describe('when it is free on one service and with a subscription on another', () => {
      beforeEach(() => {
        render(
          <WatchOptions
            state="ready"
            options={options({ free: [kanopy], ads: [kanopy], subscription: [max] })}
          />,
        );
      });

      it('should put the subscription first, and each service once', () => {
        expect(links().map(([text]) => text)).toEqual([
          'Watch on HBO Max ↗ (opens in a new tab)',
          'Kanopy (opens in a new tab)',
          'JustWatch (opens in a new tab)',
        ]);
      });
    });

    describe('when it can only be rented or bought', () => {
      beforeEach(() => {
        render(<WatchOptions state="ready" options={options({ rent: [apple], buy: [apple] })} />);
      });

      it('should say it is not streaming, and offer to rent or buy it', () => {
        expect(panel()).toHaveTextContent('Not streaming right now.');
        expect(links().map(([text]) => text)).toEqual([
          'Rent or buy ↗ (opens in a new tab)',
          'JustWatch (opens in a new tab)',
        ]);
      });
    });

    describe('when there is nothing in the country', () => {
      beforeEach(() => {
        render(<WatchOptions state="ready" options={options({ country: 'US', link: null })} />);
      });

      it('should say it is not streaming, with only the credit', () => {
        expect(within(panel()).getByText('United States')).toBeVisible();
        expect(panel()).toHaveTextContent('Not streaming right now.');
        expect(links().map(([text]) => text)).toEqual(['JustWatch (opens in a new tab)']);
      });
    });

    describe('when there are services but no link', () => {
      beforeEach(() => {
        render(
          <WatchOptions state="ready" options={options({ link: null, subscription: [prime] })} />,
        );
      });

      it('should not offer a button that goes nowhere', () => {
        expect(panel()).not.toHaveTextContent('Watch on');
        expect(panel()).toHaveTextContent('Not streaming right now.');
        expect(links().map(([text]) => text)).toEqual(['JustWatch (opens in a new tab)']);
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
});
