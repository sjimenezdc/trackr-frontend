import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { render, screen } from '@testing-library/react';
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
    ({ container } = render(<Seasons today="2026-12-05" seasons={seasons} />));
  };
  /** The shown season's name and facts. */
  const head = () => screen.getByRole('heading', { level: 3 }).parentElement!.textContent;
  const tabs = () => screen.getAllByRole('tab');
  const episodes = () =>
    [...container.querySelectorAll('ol > li')].map((episode) => episode.textContent);

  describe('render', () => {
    describe('when the names are in Spanish', () => {
      beforeEach(() => {
        ({ container } = render(
          <Seasons
            today="2026-12-05"
            seasons={[
              { ...first, name: 'Temporada 1', episodes: [{ ...pilot, name: 'Piloto' }] },
              { ...first, number: 2, name: null, episodes: [{ ...pilot, name: null }] },
            ]}
            language="es-ES"
          />,
        ));
      });

      it("should mark the API's names with it", () => {
        expect(screen.getByRole('heading', { name: 'Temporada 1' })).toHaveAttribute(
          'lang',
          'es-ES',
        );
        expect(screen.getByText('Piloto')).toHaveAttribute('lang', 'es-ES');
      });
    });

    describe('when the names are in Spanish, and a season Trackr names is chosen', () => {
      beforeEach(async () => {
        ({ container } = render(
          <Seasons
            today="2026-12-05"
            seasons={[
              { ...first, name: 'Temporada 1' },
              { ...first, number: 2, name: null, episodes: [{ ...pilot, name: null }] },
            ]}
            language="es-ES"
          />,
        ));
        await userEvent.click(screen.getByRole('tab', { name: 'S2, Season 2' }));
      });

      it('should not mark those Trackr makes up in English', () => {
        expect(screen.getByRole('heading', { name: 'Season 2' })).not.toHaveAttribute('lang');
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

      it('should have a short tab for each, named in full, in the order of the API', () => {
        expect(screen.getByRole('tablist', { name: 'Seasons' })).toBeVisible();
        expect(tabs().map((tab) => tab.textContent)).toEqual(['S1', 'S2', 'Specials']);
        expect(tabs().map((tab) => tab.getAttribute('aria-label'))).toEqual([
          'S1, Season 1',
          'S2, Season 2',
          'Specials, Extra',
        ]);
      });

      it('should show the first, and let only its tab be reached with Tab', () => {
        expect(screen.getByRole('tab', { selected: true })).toHaveAccessibleName('S1, Season 1');
        expect(tabs().map((tab) => tab.tabIndex)).toEqual([0, -1, -1]);
        expect(screen.getByRole('tabpanel', { name: 'Season 1' })).toBeVisible();
        expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(1);
      });

      it('should have nothing to check or change, nor ask to sign in', () => {
        expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
        expect(screen.queryByRole('button')).not.toBeInTheDocument();
        expect(screen.queryByText(/Sign in/)).not.toBeInTheDocument();
      });
    });

    describe('when signed out', () => {
      beforeEach(() => {
        render(<Seasons today="2026-12-05" seasons={[first]} signedOut />);
      });

      it('should say what signing in adds', () => {
        expect(screen.getByText('Sign in to tick off episodes as you watch.')).toBeVisible();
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
        expect(head()).toEqual(expected);
      });
    });

    describe.each([
      ['everything', {}, '1Pilot Jan 20, 2008 · 58m'],
      ['no name', { name: null }, '1Episode 1 Jan 20, 2008 · 58m'],
      ['no date', { airDate: null }, '1Pilot 58mNot out yet: Date TBA'],
      ['no length', { runtimeMinutes: null }, '1Pilot Jan 20, 2008'],
      ['only a name', { airDate: null, runtimeMinutes: null }, '1Pilot Not out yet: Date TBA'],
    ])('when an episode has %s', (_label, changes, expected) => {
      beforeEach(() => {
        show({ ...first, episodes: [{ ...pilot, ...changes }] });
      });

      it('should say what is known', () => {
        expect(episodes()).toEqual([expected]);
      });
    });

    describe.each([
      ['later this year', '2026-12-28', 'Not out yet: Dec 28'],
      ['next year', '2027-01-12', 'Not out yet: Jan 12, 2027'],
      ['tomorrow', '2026-12-06', 'Not out yet: Tomorrow'],
    ])('when an episode comes out %s', (_label, airDate, expected) => {
      beforeEach(() => {
        show({ ...first, episodes: [{ ...pilot, airDate }] });
      });

      it('should say when, in place of a check', () => {
        expect(episodes()[0]).toContain(expected);
      });
    });

    describe('when an episode comes out today', () => {
      beforeEach(() => {
        show({ ...first, episodes: [{ ...pilot, airDate: '2026-12-05' }] });
      });

      it('should count it as out', () => {
        expect(episodes()[0]).toEqual('1Pilot Dec 5, 2026 · 58m');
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

  describe('choose', () => {
    let user: ReturnType<typeof userEvent.setup>;
    const three = [
      first,
      { ...first, number: 2, name: 'Season 2' },
      { ...first, number: 3, name: 'Season 3' },
    ];

    beforeEach(() => {
      user = userEvent.setup();
    });

    describe('when a tab is clicked', () => {
      beforeEach(async () => {
        show(...three);
        await user.click(screen.getByRole('tab', { name: 'S2, Season 2' }));
      });

      it('should show that season only', () => {
        expect(screen.getByRole('tab', { name: 'S2, Season 2' })).toHaveAttribute(
          'aria-selected',
          'true',
        );
        expect(screen.getByRole('tabpanel', { name: 'Season 2' })).toBeVisible();
        expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Season 2');
      });
    });

    describe.each([
      ['→ on the first', 'S1, Season 1', '{ArrowRight}', 'S2, Season 2'],
      ['← on the first, round to the last', 'S1, Season 1', '{ArrowLeft}', 'S3, Season 3'],
      ['→ on the last, round to the first', 'S3, Season 3', '{ArrowRight}', 'S1, Season 1'],
      ['End', 'S1, Season 1', '{End}', 'S3, Season 3'],
      ['Home', 'S3, Season 3', '{Home}', 'S1, Season 1'],
    ])('when %s is pressed', (_label, from, keys, to) => {
      beforeEach(async () => {
        show(...three);
        await user.click(screen.getByRole('tab', { name: from }));
        await user.keyboard(keys);
      });

      it('should choose that tab and move to it', () => {
        expect(screen.getByRole('tab', { name: to })).toHaveFocus();
        expect(screen.getByRole('tab', { selected: true })).toHaveAccessibleName(to);
        expect(screen.getByRole('tab', { name: to })).toHaveAttribute('tabindex', '0');
      });
    });
  });

  describe('first shown', () => {
    const specials: Season = { ...first, number: 0, name: null };
    const second: Season = { ...first, number: 2, name: 'Season 2' };
    const third: Season = { ...first, number: 3, name: 'Season 3' };
    const progressOf = (watched: string[]): SeasonsProgress => ({
      watched: new Set(watched),
      today: '2026-12-05',
      saving: false,
      error: null,
      onEpisode: vi.fn(),
      onSeason: vi.fn(),
    });
    const chosen = () => screen.getByRole('tab', { selected: true });

    describe('when the next episode is in a later season', () => {
      beforeEach(() => {
        render(
          <Seasons
            today="2026-12-05"
            seasons={[first, second, third]}
            progress={progressOf(['1x1', '3x1'])}
            next={{ season: 2, episode: 1 }}
          />,
        );
      });

      it('should be the season of the next episode', () => {
        expect(chosen()).toHaveAccessibleName('S2, Season 2');
      });
    });

    describe('when nothing is next, but episodes of two seasons are watched', () => {
      beforeEach(() => {
        render(
          <Seasons
            today="2026-12-05"
            seasons={[first, second, third]}
            progress={progressOf(['1x1', '2x1'])}
          />,
        );
      });

      it('should be the last of them', () => {
        expect(chosen()).toHaveAccessibleName('S2, Season 2');
      });
    });

    describe('when the specials come first, and nothing is watched', () => {
      beforeEach(() => {
        render(
          <Seasons
            today="2026-12-05"
            seasons={[specials, first, second]}
            progress={progressOf([])}
          />,
        );
      });

      it('should be season 1', () => {
        expect(chosen()).toHaveAccessibleName('S1, Season 1');
      });
    });

    describe('when the specials are the only season', () => {
      beforeEach(() => {
        render(<Seasons today="2026-12-05" seasons={[specials]} />);
      });

      it('should be the specials', () => {
        expect(chosen()).toHaveAccessibleName('Specials');
      });
    });

    describe('when the progress loads after the page', () => {
      beforeEach(() => {
        const { rerender } = render(
          <Seasons today="2026-12-05" seasons={[first, second, third]} />,
        );
        rerender(
          <Seasons
            today="2026-12-05"
            seasons={[first, second, third]}
            progress={progressOf([])}
            next={{ season: 3, episode: 1 }}
          />,
        );
      });

      it('should move to the season of the next episode', () => {
        expect(chosen()).toHaveAccessibleName('S3, Season 3');
      });
    });

    describe('when a season was picked, and the next episode then changes', () => {
      beforeEach(async () => {
        const { rerender } = render(
          <Seasons
            today="2026-12-05"
            seasons={[first, second, third]}
            progress={progressOf([])}
            next={{ season: 2, episode: 1 }}
          />,
        );
        await userEvent.click(screen.getByRole('tab', { name: 'S1, Season 1' }));
        rerender(
          <Seasons
            today="2026-12-05"
            seasons={[first, second, third]}
            progress={progressOf([])}
            next={{ season: 3, episode: 1 }}
          />,
        );
      });

      it('should stay on the picked one', () => {
        expect(chosen()).toHaveAccessibleName('S1, Season 1');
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
      ({ container } = render(
        <Seasons today={progress.today} seasons={seasons} progress={progress} />,
      ));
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

      it('should check those that aired, the others having no check', () => {
        expect([1, 2].map((number) => (check(number) as HTMLInputElement).checked)).toEqual([
          true,
          false,
        ]);
        expect(screen.getAllByRole('checkbox', { hidden: true })).toHaveLength(2);
      });

      it('should say when the others come out', () => {
        expect(episodes().slice(2)).toEqual([
          '3Episode name 3 Not out yet: Tomorrow',
          '4Episode name 4 Not out yet: Date TBA',
        ]);
      });

      it('should say under the name how many', () => {
        expect(head()).toEqual('Season 14 episodes · 2008 · 2 watched');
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
        await user.click(check(2));
      });

      it('should ask to mark it', () => {
        expect(progress.onEpisode).toHaveBeenCalledWith(1, 2, true);
      });
    });

    describe('when an episode is unchecked', () => {
      beforeEach(async () => {
        withProgress({ watched: new Set(['1x2']) });
        await user.click(check(2));
      });

      it('should ask to unmark it', () => {
        expect(progress.onEpisode).toHaveBeenCalledWith(1, 2, false);
      });
    });

    describe('when every aired episode is watched, but not the others', () => {
      beforeEach(async () => {
        withProgress({ watched: new Set(['1x1', '1x2']) });
        await user.click(screen.getByRole('button', { name: 'Unmark Season 1' }));
      });

      it('should offer to unmark the season, and ask for it', () => {
        expect(progress.onSeason).toHaveBeenCalledWith(1, false);
      });
    });

    describe('when the season is marked', () => {
      beforeEach(async () => {
        withProgress({ watched: new Set(['1x1']) });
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

      it('should offer nothing to check or mark', () => {
        expect(screen.queryByRole('button', { hidden: true })).toBeNull();
        expect(screen.queryByRole('checkbox', { hidden: true })).toBeNull();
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
    describe('when a season is shown', () => {
      beforeEach(() => {
        ({ container } = render(
          <WordsContext value={es}>
            <Seasons today="2026-12-05" seasons={[first]} />
          </WordsContext>,
        ));
      });

      it("should give each episode's date and length in Spanish", () => {
        expect(episodes()[0]).toContain('20 ene 2008 · 58 min');
      });
    });

    describe('when seasons have no names, and one has an episode without a name', () => {
      beforeEach(() => {
        ({ container } = render(
          <WordsContext value={es}>
            <Seasons
              today="2026-12-05"
              seasons={[
                { ...first, number: 0, name: null, episodeCount: 1, episodes: null },
                { ...first, name: null, episodes: [{ ...pilot, name: null }] },
                { ...first, number: 2, name: null, episodeCount: 0, episodes: [] },
              ]}
              signedOut
            />
          </WordsContext>,
        ));
      });

      it('should name them in Spanish', () => {
        expect(screen.getByRole('heading', { level: 2, name: 'Temporadas' })).toBeVisible();
        expect(tabs().map((tab) => tab.textContent)).toEqual(['Especiales', 'T1', 'T2']);
        expect(tabs().map((tab) => tab.getAttribute('aria-label'))).toEqual([
          'Especiales',
          'T1, Temporada 1',
          'T2, Temporada 2',
        ]);
        expect(head()).toEqual('Temporada 17 episodios · 2008');
        expect(episodes()[0]).toMatch(/^1Episodio 1 /);
        expect(screen.getByText('Inicia sesión para marcar los episodios que veas.')).toBeVisible();
      });
    });

    describe.each([
      ['Especiales', 'Los episodios de esta temporada aún no están disponibles.'],
      ['T2, Temporada 2', 'Esta temporada aún no tiene episodios.'],
    ])('when %s, with nothing to list, is chosen', (name, expected) => {
      beforeEach(async () => {
        render(
          <WordsContext value={es}>
            <Seasons
              today="2026-12-05"
              seasons={[
                { ...first, number: 0, name: null, episodeCount: 1, episodes: null },
                { ...first, name: null },
                { ...first, number: 2, name: null, episodeCount: 0, episodes: [] },
              ]}
            />
          </WordsContext>,
        );
        await userEvent.click(screen.getByRole('tab', { name }));
      });

      it('should say in Spanish what is not there', () => {
        expect(screen.getByText(expected)).toBeVisible();
      });
    });

    describe('when someone follows it, and has watched an episode', () => {
      beforeEach(async () => {
        ({ container } = render(
          <WordsContext value={es}>
            <Seasons
              today="2026-12-05"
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
      });

      it('should say so, and name its buttons, in Spanish', () => {
        expect(head()).toEqual('Temporada 17 episodios · 2008 · 1 visto');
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
              today="2026-12-05"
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
              today="2026-12-05"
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
