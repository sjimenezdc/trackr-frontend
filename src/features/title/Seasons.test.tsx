import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Episode, Season } from '../../api/types';
import { Seasons, type SeasonsProgress } from './Seasons';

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
    describe('when the names are in Spanish', () => {
      beforeEach(() => {
        ({ container } = render(
          <Seasons
            seasons={[
              { ...first, name: 'Temporada 1', episodes: [{ ...pilot, name: 'Piloto' }] },
              { ...first, number: 2, name: null, episodes: [{ ...pilot, name: null }] },
            ]}
            language="es-ES"
          />,
        ));
      });

      it("should mark the API's names with it, and not those Trackr makes up in English", () => {
        expect(screen.getByText('Temporada 1')).toHaveAttribute('lang', 'es-ES');
        expect(screen.getByText('1. Piloto')).toHaveAttribute('lang', 'es-ES');
        expect(screen.getByText('Season 2')).not.toHaveAttribute('lang');
        expect(screen.getByText('Episode 1')).not.toHaveAttribute('lang');
      });
    });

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

  describe('render with progress', () => {
    const episode = (number: number, airDate: string | null): Episode => ({
      number,
      name: `Episode name ${number}`,
      runtimeMinutes: null,
      airDate,
    });
    // Episode 3 airs tomorrow; episode 4 has no date.
    const season: Season = {
      ...first,
      episodeCount: 4,
      episodes: [
        episode(1, '2026-12-01'),
        episode(2, '2026-12-05'),
        episode(3, '2026-12-06'),
        episode(4, null),
      ],
    };
    let progress: SeasonsProgress;
    let user: ReturnType<typeof userEvent.setup>;

    const withProgress = (changes: Partial<SeasonsProgress> = {}, seasons = [season]) => {
      progress = {
        watched: new Set(),
        today: '2026-12-05',
        saving: false,
        error: null,
        onEpisode: vi.fn(),
        onSeason: vi.fn(),
        ...changes,
      };
      ({ container } = render(<Seasons seasons={seasons} progress={progress} />));
    };
    const check = (number: number) =>
      screen.getByRole('checkbox', { name: `Watched: Season 1, episode ${number}`, hidden: true });

    beforeEach(() => {
      user = userEvent.setup();
    });

    describe('when some episodes are watched', () => {
      beforeEach(() => {
        withProgress({ watched: new Set(['1x1', '1x3']) });
      });

      it('should check those, every episode having a check', () => {
        expect([1, 2, 3, 4].map((number) => (check(number) as HTMLInputElement).checked)).toEqual([
          true,
          false,
          true,
          false,
        ]);
      });

      it('should say in the summary how many', () => {
        expect(summaries()).toEqual(['Season 14 episodes · 2008 · 2 watched']);
      });

      it('should offer to mark the season', () => {
        expect(
          screen.getByRole('button', { name: 'Mark Season 1 as watched', hidden: true }),
        ).toBeEnabled();
      });
    });

    describe('when an episode is checked', () => {
      beforeEach(async () => {
        withProgress();
        container.querySelector('details')!.open = true;
        await user.click(check(2));
      });

      it('should ask to mark it', () => {
        expect(progress.onEpisode).toHaveBeenCalledWith(1, 2, true);
      });
    });

    describe('when an episode is unchecked', () => {
      beforeEach(async () => {
        withProgress({ watched: new Set(['1x2']) });
        container.querySelector('details')!.open = true;
        await user.click(check(2));
      });

      it('should ask to unmark it', () => {
        expect(progress.onEpisode).toHaveBeenCalledWith(1, 2, false);
      });
    });

    describe('when every aired episode is watched, but not the others', () => {
      beforeEach(async () => {
        withProgress({ watched: new Set(['1x1', '1x2']) });
        container.querySelector('details')!.open = true;
        await user.click(screen.getByRole('button', { name: 'Unmark Season 1' }));
      });

      it('should offer to unmark the season, and ask for it', () => {
        expect(progress.onSeason).toHaveBeenCalledWith(1, false);
      });
    });

    describe('when the season is marked', () => {
      beforeEach(async () => {
        withProgress({ watched: new Set(['1x1']) });
        container.querySelector('details')!.open = true;
        await user.click(screen.getByRole('button', { name: 'Mark Season 1 as watched' }));
      });

      it('should ask for it', () => {
        expect(progress.onSeason).toHaveBeenCalledWith(1, true);
      });
    });

    describe('when nothing in the season has aired', () => {
      beforeEach(() => {
        withProgress({ today: '2026-11-30' });
      });

      it('should not offer to mark the season, but still each episode', () => {
        expect(screen.queryByRole('button', { hidden: true })).toBeNull();
        expect(check(1)).toBeEnabled();
      });
    });

    describe("when the season's episodes are not loaded", () => {
      beforeEach(() => {
        withProgress({}, [{ ...season, episodes: null }]);
      });

      it('should have nothing to check or change', () => {
        expect(screen.queryByRole('checkbox', { hidden: true })).toBeNull();
        expect(screen.queryByRole('button', { hidden: true })).toBeNull();
      });
    });

    describe('when a change is saving', () => {
      beforeEach(() => {
        withProgress({ saving: true, watched: new Set(['1x1']) });
      });

      it('should say so, and nothing can be changed', () => {
        expect(screen.getByRole('status')).toHaveTextContent('Saving…');
        expect(check(1)).toBeDisabled();
        expect(screen.getByRole('button', { hidden: true })).toBeDisabled();
      });
    });

    describe('when a change failed', () => {
      beforeEach(() => {
        withProgress({ error: 'It couldn’t be saved.' });
      });

      it('should say why', () => {
        expect(screen.getByRole('status')).toHaveTextContent('It couldn’t be saved.');
      });
    });
  });

  describe('render in Spanish', () => {
    describe('when a season is opened', () => {
      beforeEach(async () => {
        ({ container } = render(
          <WordsContext value={es}>
            <Seasons seasons={[first]} />
          </WordsContext>,
        ));
        await userEvent.click(screen.getByText('Season 1'));
      });

      it("should give each episode's date and length in Spanish", () => {
        expect(episodes()[0]).toContain('20 ene 2008 · 58 min');
      });
    });

    describe('when seasons have no names, and one has an episode without a name', () => {
      beforeEach(async () => {
        ({ container } = render(
          <WordsContext value={es}>
            <Seasons
              seasons={[
                { ...first, number: 0, name: null, episodeCount: 1, episodes: null },
                {
                  ...first,
                  name: null,
                  episodes: [{ ...pilot, name: null }],
                },
                { ...first, number: 2, name: null, episodeCount: 0, episodes: [] },
              ]}
            />
          </WordsContext>,
        ));
        for (const summary of container.querySelectorAll('summary')) {
          await userEvent.click(summary);
        }
      });

      it('should name them in Spanish', () => {
        expect(screen.getByRole('heading', { level: 2, name: 'Temporadas' })).toBeVisible();
        expect(summaries()).toEqual([
          'Especiales1 episodio · 2008',
          'Temporada 17 episodios · 2008',
          'Temporada 20 episodios · 2008',
        ]);
        expect(episodes()[0]).toMatch(/^Episodio 1 /);
      });

      it('should say in Spanish what is not there', () => {
        expect(
          screen.getByText('Los episodios de esta temporada aún no están disponibles.'),
        ).toBeVisible();
        expect(screen.getByText('Esta temporada aún no tiene episodios.')).toBeVisible();
      });
    });

    describe('when someone follows it, and has watched an episode', () => {
      beforeEach(async () => {
        ({ container } = render(
          <WordsContext value={es}>
            <Seasons
              seasons={[{ ...first, name: null }]}
              progress={{
                watched: new Set(['1x1']),
                today: '2026-12-05',
                saving: false,
                error: null,
                onEpisode: vi.fn(),
                onSeason: vi.fn(),
              }}
            />
          </WordsContext>,
        ));
        await userEvent.click(screen.getByText('Temporada 1'));
      });

      it('should say so, and name its buttons, in Spanish', () => {
        expect(summaries()).toEqual(['Temporada 17 episodios · 2008 · 1 visto']);
        expect(
          screen.getByRole('checkbox', { name: 'Visto: Temporada 1, episodio 1' }),
        ).toBeChecked();
        expect(screen.getByRole('button', { name: 'Desmarcar Temporada 1' })).toBeVisible();
      });
    });

    describe('when someone follows it, and has watched nothing of it', () => {
      beforeEach(async () => {
        render(
          <WordsContext value={es}>
            <Seasons
              seasons={[{ ...first, name: null }]}
              progress={{
                watched: new Set(),
                today: '2026-12-05',
                saving: false,
                error: null,
                onEpisode: vi.fn(),
                onSeason: vi.fn(),
              }}
            />
          </WordsContext>,
        );
        await userEvent.click(screen.getByText('Temporada 1'));
      });

      it('should offer to mark it, in Spanish', () => {
        expect(screen.getByRole('button', { name: 'Marcar Temporada 1 como vista' })).toBeVisible();
      });
    });

    describe('when a change is being saved', () => {
      beforeEach(() => {
        render(
          <WordsContext value={es}>
            <Seasons
              seasons={[first]}
              progress={{
                watched: new Set(),
                today: '2026-12-05',
                saving: true,
                error: null,
                onEpisode: vi.fn(),
                onSeason: vi.fn(),
              }}
            />
          </WordsContext>,
        );
      });

      it('should say so in Spanish', () => {
        expect(screen.getByRole('status')).toHaveTextContent('Guardando…');
      });
    });
  });
});
