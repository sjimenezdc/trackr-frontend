import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Episode, Season } from '../../api/types';
import { Seasons } from './Seasons';

describe('Seasons', () => {
  let container: HTMLElement;
  const pilot: Episode = { number: 1, name: 'Pilot', runtimeMinutes: 58, airDate: '2008-01-20' };
  const first: Season = {
    number: 1,
    name: 'Season 1',
    episodeCount: 7,
    airDate: '2008-01-20',
    episodes: [pilot],
  };
  const show = (...seasons: Season[]) => {
    ({ container } = render(<Seasons seasons={seasons} />));
  };
  const summaries = () =>
    [...container.querySelectorAll('summary')].map((summary) => summary.textContent);
  const episodes = () =>
    [...container.querySelectorAll('ol > li')].map((episode) => episode.textContent);

  describe('render', () => {
    describe('when there are seasons', () => {
      beforeEach(() => {
        show(
          first,
          { ...first, number: 2, name: 'Season 2' },
          { ...first, number: 0, name: 'Extra' },
        );
      });

      it('should be a named section', () => {
        expect(screen.getByRole('region', { name: 'Seasons' })).toBeVisible();
      });

      it('should have one for each, in the order of the API', () => {
        const names = screen.getAllByRole('heading', { level: 3 }).map((name) => name.textContent);

        expect(names).toEqual(['Season 1', 'Season 2', 'Extra']);
      });

      it('should have them all closed', () => {
        expect(container.querySelectorAll('details[open]')).toHaveLength(0);
      });

      it('should have nothing to check or change', () => {
        expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
        expect(screen.queryByRole('button')).not.toBeInTheDocument();
      });
    });

    describe.each([
      ['a name', {}, 'Season 17 episodes · 2008'],
      ['no name', { number: 3, name: null }, 'Season 37 episodes · 2008'],
      ['no name and is the specials', { number: 0, name: null }, 'Specials7 episodes · 2008'],
      ['one episode', { episodeCount: 1 }, 'Season 11 episode · 2008'],
      ['no date', { airDate: null }, 'Season 17 episodes'],
    ])('when a season has %s', (_label, changes, expected) => {
      beforeEach(() => {
        show({ ...first, ...changes });
      });

      it('should say what is known', () => {
        expect(summaries()).toEqual([expected]);
      });
    });

    describe.each([
      ['everything', {}, '1. Pilot Jan 20, 2008 · 58m'],
      ['no name', { name: null }, 'Episode 1 Jan 20, 2008 · 58m'],
      ['no date', { airDate: null }, '1. Pilot 58m'],
      ['no length', { runtimeMinutes: null }, '1. Pilot Jan 20, 2008'],
      ['only a name', { airDate: null, runtimeMinutes: null }, '1. Pilot '],
    ])('when an episode has %s', (_label, changes, expected) => {
      beforeEach(() => {
        show({ ...first, episodes: [{ ...pilot, ...changes }] });
      });

      it('should say what is known', () => {
        expect(episodes()).toEqual([expected]);
      });
    });

    describe('when the episodes are not loaded', () => {
      beforeEach(() => {
        show({ ...first, episodes: null });
      });

      it('should say so', () => {
        expect(screen.getByText(/not available yet/)).toBeInTheDocument();
        expect(episodes()).toEqual([]);
      });
    });

    describe('when there are no episodes', () => {
      beforeEach(() => {
        show({ ...first, episodes: [] });
      });

      it('should say so', () => {
        expect(screen.getByText(/no episodes yet/)).toBeInTheDocument();
      });
    });

    describe('when there are no seasons', () => {
      beforeEach(() => {
        show();
      });

      it('should leave no empty block', () => {
        expect(container).toBeEmptyDOMElement();
      });
    });
  });

  describe('open', () => {
    describe('when a season is clicked', () => {
      let user: ReturnType<typeof userEvent.setup>;

      beforeEach(() => {
        user = userEvent.setup();
        show(first, { ...first, number: 2, name: 'Season 2' });
      });

      it('should open only that one', async () => {
        await user.click(screen.getByText('Season 2'));

        const open = [...container.querySelectorAll<HTMLElement>('details[open]')];
        expect(open.map((season) => within(season).getByRole('heading').textContent)).toEqual([
          'Season 2',
        ]);
      });
    });
  });
});
