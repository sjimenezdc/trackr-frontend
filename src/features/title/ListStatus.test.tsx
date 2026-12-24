import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { EntryStatus, MediaType } from '../../api/types';
import type { ReadingProgress } from './ReadingPage';
import { ListStatus, type ListStatusState, type TrackProgress } from './ListStatus';
import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';

describe('ListStatus', () => {
  let onChange: ReturnType<typeof vi.fn<(status: EntryStatus | null) => void>>;
  let onRetry: ReturnType<typeof vi.fn<() => void>>;

  type ReadyState = Extract<ListStatusState, { state: 'ready' }>;
  const ready = (changes: Partial<ReadyState> = {}) =>
    render(
      <ListStatus
        state="ready"
        status={null}
        mediaType="book"
        saving={false}
        error={null}
        onChange={onChange}
        {...changes}
      />,
    );
  const select = () => screen.getByRole('combobox', { name: 'Status' });
  const notOnList = () => screen.getByRole('region', { name: 'Not in your library yet' });
  const buttons = () => screen.getAllByRole('button').map((button) => button.textContent);

  beforeEach(() => {
    onChange = vi.fn<(status: EntryStatus | null) => void>();
    onRetry = vi.fn<() => void>();
  });

  describe('ListStatus', () => {
    describe('when the title is not on the list', () => {
      beforeEach(() => {
        ready();
      });

      it('should say so', () => {
        expect(notOnList()).toBeVisible();
      });

      it('should offer no list of statuses', () => {
        expect(screen.queryByRole('combobox')).toBeNull();
      });
    });

    describe.each<[MediaType, string[]]>([
      ['book', ['Start reading', 'Want to read', 'Already finished? Mark as finished']],
      ['manga', ['Start reading', 'Want to read', 'Already finished? Mark as finished']],
      ['tv', ['Start watching', 'Want to watch', 'Already finished? Mark as finished']],
      ['anime', ['Start watching', 'Want to watch', 'Already finished? Mark as finished']],
      ['movie', ['Mark as watched', 'Want to watch']],
    ])('when a %s is not on the list', (mediaType, expected) => {
      beforeEach(() => {
        ready({ mediaType });
      });

      it('should offer its own buttons, in order', () => {
        expect(buttons()).toEqual(expected);
      });
    });

    describe.each<[MediaType, string, EntryStatus]>([
      ['book', 'Start reading', 'in_progress'],
      ['book', 'Want to read', 'planned'],
      ['book', 'Already finished? Mark as finished', 'completed'],
      ['tv', 'Start watching', 'in_progress'],
      ['tv', 'Want to watch', 'planned'],
      ['tv', 'Already finished? Mark as finished', 'completed'],
      ['movie', 'Mark as watched', 'completed'],
      ['movie', 'Want to watch', 'planned'],
    ])('when a %s is added with %s', (mediaType, name, status) => {
      beforeEach(async () => {
        ready({ mediaType });
        await userEvent.click(screen.getByRole('button', { name }));
      });

      it(`should ask for ${status}`, () => {
        expect(onChange).toHaveBeenCalledExactlyOnceWith(status);
      });
    });

    describe.each<MediaType>(['tv', 'anime'])(
      'when a %s still airing is not on the list (complete-series.md CS8)',
      (mediaType) => {
        beforeEach(() => {
          ready({ mediaType, canComplete: false });
        });

        it('should not offer to mark it as finished', () => {
          expect(buttons()).toEqual(['Start watching', 'Want to watch']);
        });

        it('should say when it can be', () => {
          expect(notOnList()).toHaveTextContent('You can complete it once it has ended.');
        });
      },
    );

    describe('when a button is pressed and it is saving', () => {
      let view: ReturnType<typeof ready>;

      beforeEach(async () => {
        view = ready();
        await userEvent.click(screen.getByRole('button', { name: 'Want to read' }));
        view.rerender(
          <ListStatus
            state="ready"
            status={null}
            mediaType="book"
            saving
            error={null}
            onChange={onChange}
          />,
        );
      });

      it('should say so on that button, and keep the focus on it', () => {
        expect(screen.getByRole('button', { name: 'Saving…' })).toHaveFocus();
        expect(notOnList()).toHaveTextContent('Start reading');
      });

      it('should say so to screen readers', () => {
        expect(screen.getByRole('status')).toHaveTextContent('Saving…');
      });

      it('should show every button as disabled', () => {
        for (const button of screen.getAllByRole('button')) {
          expect(button).toHaveAttribute('aria-disabled', 'true');
        }
      });

      describe('when another one is pressed', () => {
        beforeEach(async () => {
          await userEvent.click(screen.getByRole('button', { name: 'Start reading' }));
        });

        it('should ask nothing more', () => {
          expect(onChange).toHaveBeenCalledExactlyOnceWith('planned');
        });
      });

      describe('when it is saved', () => {
        beforeEach(() => {
          view.rerender(
            <ListStatus
              state="ready"
              status="planned"
              mediaType="book"
              saving={false}
              error={null}
              onChange={onChange}
            />,
          );
        });

        it('should move the focus to the status', () => {
          expect(select()).toHaveFocus();
        });
      });
    });

    describe('when adding it failed', () => {
      beforeEach(() => {
        ready({ error: 'Your list couldn’t be changed.' });
      });

      it('should still offer to add it, and say why', () => {
        expect(screen.getByRole('button', { name: 'Start reading' })).toBeEnabled();
        expect(screen.getByRole('status')).toHaveTextContent('Your list couldn’t be changed.');
      });
    });

    describe('when it is on the list without a button being pressed', () => {
      let view: ReturnType<typeof ready>;

      beforeEach(() => {
        view = ready();
        view.rerender(
          <ListStatus
            state="ready"
            status="paused"
            mediaType="book"
            saving={false}
            error={null}
            onChange={onChange}
          />,
        );
      });

      it('should leave the focus where it was', () => {
        expect(select()).not.toHaveFocus();
      });
    });

    describe('when it is on the list', () => {
      beforeEach(() => {
        ready({ status: 'paused' });
      });

      it('should show its status', () => {
        expect(select()).toHaveDisplayValue('Paused');
      });
    });

    describe('when another status is chosen', () => {
      beforeEach(async () => {
        ready({ status: 'paused' });
        await userEvent.selectOptions(select(), 'Completed');
      });

      it('should ask for it', () => {
        expect(onChange).toHaveBeenCalledWith('completed');
      });
    });

    describe('when a series still airing is on the list', () => {
      beforeEach(() => {
        ready({ status: 'in_progress', mediaType: 'tv', canComplete: false });
      });

      it('should show Completed, saying when it can be chosen, and not let it be', () => {
        expect(
          screen.getByRole('option', { name: 'Completed (once it has ended)' }),
        ).toBeDisabled();
      });

      it('should let the other statuses be chosen', () => {
        expect(
          screen
            .getAllByRole('option')
            .filter((option) => !(option as HTMLOptionElement).disabled)
            .map((option) => option.textContent),
        ).toEqual([
          'In progress',
          'Planned',
          'Paused',
          'Dropped',
          'Repeating',
          'Remove from library',
        ]);
      });
    });

    describe('when a series still airing is completed already', () => {
      beforeEach(() => {
        ready({ status: 'completed', mediaType: 'tv', canComplete: false });
      });

      it('should show it as Completed', () => {
        expect(select()).toHaveDisplayValue('Completed');
      });
    });

    describe('when a series still airing is on the list, in Spanish', () => {
      beforeEach(() => {
        render(
          <WordsContext value={es}>
            <ListStatus
              state="ready"
              status="in_progress"
              mediaType="tv"
              canComplete={false}
              saving={false}
              error={null}
              onChange={onChange}
            />
          </WordsContext>,
        );
      });

      it('should say when it can be completed, in Spanish', () => {
        expect(
          screen.getByRole('option', { name: 'Completado (cuando haya terminado)' }),
        ).toBeDisabled();
      });
    });

    describe('when Remove from library is chosen', () => {
      beforeEach(async () => {
        ready({ status: 'paused' });
        await userEvent.selectOptions(select(), 'Remove from library');
      });

      it('should ask to remove it', () => {
        expect(onChange).toHaveBeenCalledWith(null);
      });
    });

    describe('when it is on the list, in the panel', () => {
      beforeEach(() => {
        ready({ status: 'paused' });
      });

      it('should say it is in the library', () => {
        expect(screen.getByRole('region', { name: 'In your library' })).toBeVisible();
      });

      it('should offer the statuses, then removing it', () => {
        expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
          'In progress',
          'Planned',
          'Completed',
          'Paused',
          'Dropped',
          'Repeating',
          'Remove from library',
        ]);
      });
    });

    describe('when it is removed from the select', () => {
      let view: ReturnType<typeof ready>;
      const rerender = (changes: Partial<ReadyState>) =>
        view.rerender(
          <ListStatus
            state="ready"
            status="paused"
            mediaType="book"
            saving={false}
            error={null}
            onChange={onChange}
            {...changes}
          />,
        );

      beforeEach(async () => {
        view = ready({ status: 'paused' });
        await userEvent.selectOptions(select(), 'Remove from library');
      });

      it('should ask to remove it', () => {
        expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
      });

      describe('when it is saving', () => {
        beforeEach(() => {
          rerender({ saving: true });
        });

        it("should say so, and can't be changed", () => {
          expect(select()).toBeDisabled();
          expect(screen.getByRole('status')).toHaveTextContent('Saving…');
        });

        describe('when it fails', () => {
          beforeEach(() => {
            rerender({ error: 'Your list couldn’t be changed.' });
          });

          it('should show the saved status again, and say why', () => {
            expect(select()).toHaveDisplayValue('Paused');
            expect(screen.getByRole('status')).toHaveTextContent('Your list couldn’t be changed.');
          });
        });

        describe('when it is removed', () => {
          beforeEach(() => {
            rerender({ status: null });
          });

          it('should say so, with the focus on it', () => {
            expect(
              screen.getByRole('heading', { name: 'Removed from your library' }),
            ).toHaveFocus();
          });

          it('should offer to add it again', () => {
            expect(buttons()).toEqual([
              'Start reading',
              'Want to read',
              'Already finished? Mark as finished',
            ]);
          });

          describe('when it is added again', () => {
            beforeEach(() => {
              rerender({ status: 'planned' });
            });

            it('should be in the library again', () => {
              expect(screen.getByRole('region', { name: 'In your library' })).toBeVisible();
            });
          });
        });
      });
    });

    describe('when it was removed and can be put back', () => {
      let onUndo: ReturnType<typeof vi.fn<() => void>>;
      let view: ReturnType<typeof ready>;
      const rerender = (changes: Partial<ReadyState>) =>
        view.rerender(
          <ListStatus
            state="ready"
            status={null}
            mediaType="book"
            saving={false}
            error={null}
            onChange={onChange}
            onUndo={onUndo}
            {...changes}
          />,
        );

      beforeEach(async () => {
        onUndo = vi.fn<() => void>();
        view = ready({ status: 'paused' });
        await userEvent.selectOptions(select(), 'Remove from library');
        rerender({ saving: true });
        rerender({});
      });

      it('should offer Undo, with the focus on it', () => {
        expect(screen.getByRole('button', { name: 'Undo' })).toHaveFocus();
      });

      describe('when Undo is pressed', () => {
        beforeEach(async () => {
          await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
        });

        it('should ask to put it back', () => {
          expect(onUndo).toHaveBeenCalledTimes(1);
          expect(onChange).toHaveBeenCalledTimes(1);
        });

        describe('when it is saving', () => {
          beforeEach(() => {
            rerender({ saving: true });
          });

          it('should say so on the button, which keeps the focus', () => {
            expect(screen.getByRole('button', { name: 'Restoring…' })).toHaveFocus();
          });

          it('should not say the other buttons are saving', () => {
            expect(screen.getByRole('button', { name: 'Want to read' })).toHaveAttribute(
              'aria-disabled',
              'true',
            );
          });

          describe('when it is pressed again', () => {
            beforeEach(async () => {
              await userEvent.click(screen.getByRole('button', { name: 'Restoring…' }));
            });

            it('should ask nothing more', () => {
              expect(onUndo).toHaveBeenCalledTimes(1);
            });
          });

          describe('when it is back', () => {
            beforeEach(() => {
              rerender({ status: 'paused', onUndo: undefined });
            });

            it('should show its status, with the focus on it', () => {
              expect(select()).toHaveFocus();
            });
          });
        });
      });
    });

    describe('when it was removed and can’t be put back', () => {
      beforeEach(() => {
        ready({ status: null });
      });

      it('should offer no Undo', () => {
        expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
      });
    });

    describe('when a title loads already off the list', () => {
      beforeEach(() => {
        ready({ status: null });
      });

      it('should not say it was removed', () => {
        expect(screen.queryByRole('heading', { name: 'Removed from your library' })).toBeNull();
      });
    });

    describe('when a series in progress has episodes to watch', () => {
      let onWatched: ReturnType<typeof vi.fn<(season: number, episode: number) => void>>;
      const episodes = (changes: Partial<Extract<TrackProgress, { kind: 'episodes' }>> = {}) => ({
        kind: 'episodes' as const,
        watchedCount: 3,
        airedCount: 62,
        next: { season: 1, episode: 4 },
        saving: false,
        error: null,
        onWatched,
        ...changes,
      });

      beforeEach(() => {
        onWatched = vi.fn<(season: number, episode: number) => void>();
      });

      describe('when it is shown', () => {
        beforeEach(() => {
          ready({ mediaType: 'tv', status: 'in_progress', progress: episodes() });
        });

        it('should say how far, in words', () => {
          expect(screen.getByText('3 of 62 episodes watched')).toBeInTheDocument();
        });

        it('should offer the next episode', () => {
          expect(screen.getByRole('button', { name: 'Mark S1 E4 watched' })).toBeVisible();
        });
      });

      describe('when the next episode is the first of a later season', () => {
        beforeEach(() => {
          ready({
            mediaType: 'tv',
            status: 'in_progress',
            progress: episodes({ next: { season: 4, episode: 1 } }),
          });
        });

        it('should show its season on the button, not only the episode', () => {
          expect(screen.getByRole('button', { name: 'Mark S4 E1 watched' })).toHaveTextContent(
            '✓ S4 · E1',
          );
        });
      });

      describe('when the next episode is marked', () => {
        beforeEach(async () => {
          ready({ mediaType: 'tv', status: 'in_progress', progress: episodes() });
          await userEvent.click(screen.getByRole('button', { name: 'Mark S1 E4 watched' }));
        });

        it('should mark that one episode', () => {
          expect(onWatched).toHaveBeenCalledExactlyOnceWith(1, 4);
        });
      });

      describe('when episodes are saving', () => {
        beforeEach(async () => {
          ready({ mediaType: 'tv', status: 'in_progress', progress: episodes({ saving: true }) });
          await userEvent.click(screen.getByRole('button', { name: 'Mark S1 E4 watched' }));
        });

        it('should look disabled, and ask nothing', () => {
          expect(screen.getByRole('button', { name: 'Mark S1 E4 watched' })).toHaveAttribute(
            'aria-disabled',
            'true',
          );
          expect(onWatched).not.toHaveBeenCalled();
        });
      });

      describe('when saving episodes failed', () => {
        beforeEach(() => {
          ready({
            mediaType: 'tv',
            status: 'in_progress',
            progress: episodes({ error: 'Your progress couldn’t be saved.' }),
          });
        });

        it('should say why', () => {
          expect(screen.getByRole('status')).toHaveTextContent('Your progress couldn’t be saved.');
        });
      });

      describe.each<[EntryStatus, ReturnType<typeof episodes>['next']]>([
        ['completed', { season: 1, episode: 4 }],
        ['dropped', { season: 1, episode: 4 }],
        ['in_progress', null],
      ])('when it is %s with next %o', (status, next) => {
        beforeEach(() => {
          ready({ mediaType: 'tv', status, progress: episodes({ next }) });
        });

        it('should offer no episode to mark', () => {
          expect(screen.queryByRole('button', { name: /^Mark S/ })).toBeNull();
        });
      });
    });

    describe.each<[MediaType, EntryStatus, string]>([
      ['tv', 'planned', 'Start'],
      ['anime', 'paused', 'Resume'],
      ['manga', 'planned', 'Start'],
    ])('when a %s is %s', (mediaType, status, name) => {
      beforeEach(async () => {
        ready({ mediaType, status });
        await userEvent.click(screen.getByRole('button', { name }));
      });

      it('should ask to have it in progress', () => {
        expect(onChange).toHaveBeenCalledExactlyOnceWith('in_progress');
      });
    });

    describe.each<[MediaType, EntryStatus]>([
      ['movie', 'planned'],
      ['book', 'paused'],
      ['tv', 'completed'],
    ])('when a %s is %s', (mediaType, status) => {
      beforeEach(() => {
        ready({ mediaType, status });
      });

      it('should offer neither Start nor Resume', () => {
        expect(screen.queryByRole('button', { name: /^(Start|Resume)$/ })).toBeNull();
      });
    });

    describe('when a book is on the list', () => {
      const reading = (changes: Partial<ReadingProgress> = {}): TrackProgress => ({
        kind: 'pages',
        reading: {
          kind: 'pages',
          currentPage: 120,
          pageTotal: 640,
          pageCount: 660,
          saving: false,
          error: null,
          onSave: vi.fn(),
          ...changes,
        },
      });
      const plus = () => screen.getByRole('button', { name: 'Update your page' });

      describe.each<[Partial<ReadingProgress>, string]>([
        [{}, 'Page 120 of 640'],
        [{ pageTotal: null }, 'Page 120 of about 660'],
        [{ pageTotal: null, pageCount: null }, 'Page 120'],
        [{ currentPage: null }, 'No page yet'],
      ])('when its page is %o', (changes, words) => {
        beforeEach(() => {
          ready({ status: 'in_progress', progress: reading(changes) });
        });

        it(`should say ${words}`, () => {
          expect(screen.getByText(words, { exact: true })).toBeInTheDocument();
        });
      });

      describe('when it is shown', () => {
        beforeEach(() => {
          ready({ status: 'in_progress', progress: reading() });
        });

        it('should keep the page field closed', () => {
          expect(plus()).toHaveAttribute('aria-expanded', 'false');
          expect(screen.queryByRole('spinbutton', { name: 'Page' })).toBeNull();
        });
      });

      describe('when + is pressed', () => {
        beforeEach(async () => {
          ready({ status: 'in_progress', progress: reading() });
          await userEvent.click(plus());
        });

        it('should open the page field, with the focus in it', () => {
          expect(plus()).toHaveAttribute('aria-expanded', 'true');
          expect(screen.getByRole('spinbutton', { name: 'Page' })).toHaveFocus();
        });

        describe('when it is pressed again', () => {
          beforeEach(async () => {
            await userEvent.click(plus());
          });

          it('should close it', () => {
            expect(screen.queryByRole('spinbutton', { name: 'Page' })).toBeNull();
          });
        });
      });

      describe('when it is not on the list', () => {
        beforeEach(() => {
          ready({ status: null, progress: reading() });
        });

        it('should offer no page', () => {
          expect(screen.queryByRole('button', { name: 'Update your page' })).toBeNull();
        });
      });
    });

    describe('when it is saving', () => {
      beforeEach(() => {
        ready({ status: 'paused', saving: true });
      });

      it("should say so, and can't be changed", () => {
        expect(select()).toBeDisabled();
        expect(screen.getByRole('status')).toHaveTextContent('Saving…');
      });
    });

    describe('when saving failed', () => {
      beforeEach(() => {
        ready({ status: 'paused', error: 'Your list couldn’t be changed.' });
      });

      it('should show the saved status, and say why', () => {
        expect(select()).toHaveDisplayValue('Paused');
        expect(screen.getByRole('status')).toHaveTextContent('Your list couldn’t be changed.');
      });
    });

    describe('when it is loading', () => {
      beforeEach(() => {
        render(<ListStatus state="loading" />);
      });

      it('should hold its place, with nothing to change yet', () => {
        expect(screen.queryByRole('combobox')).toBeNull();
      });
    });

    describe('when it could not be loaded', () => {
      beforeEach(() => {
        render(<ListStatus state="error" message="It couldn’t be loaded." onRetry={onRetry} />);
      });

      it('should say so', () => {
        expect(screen.getByRole('alert')).toHaveTextContent('It couldn’t be loaded.');
      });

      describe('when Try again is pressed', () => {
        beforeEach(async () => {
          await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
        });

        it('should try again', () => {
          expect(onRetry).toHaveBeenCalledTimes(1);
        });
      });
    });
  });

  describe('ListStatus in Spanish', () => {
    const inSpanish = (props: ListStatusState) =>
      render(
        <WordsContext value={es}>
          <ListStatus {...props} />
        </WordsContext>,
      );
    const base = { state: 'ready', saving: false, error: null } as const;

    describe('when a series is not on the list', () => {
      beforeEach(() => {
        inSpanish({ ...base, status: null, mediaType: 'tv', onChange });
      });

      it('should offer to add it in Spanish', () => {
        expect(screen.getByRole('region', { name: 'Aún no está en tu biblioteca' })).toBeVisible();
        expect(buttons()).toEqual([
          'Empezar a ver',
          'Ver más tarde',
          '¿Ya has terminado? Marcar como completado',
        ]);
      });
    });

    describe('when a series is being watched', () => {
      beforeEach(() => {
        inSpanish({
          ...base,
          status: 'in_progress',
          mediaType: 'tv',
          onChange,
          progress: {
            kind: 'episodes',
            watchedCount: 3,
            airedCount: 10,
            next: { season: 1, episode: 4 },
            saving: false,
            error: null,
            onWatched: () => {},
          },
        });
      });

      it('should name the status, the progress and the next episode in Spanish', () => {
        const status = screen.getByRole('combobox', { name: 'Estado' });

        expect(status).toHaveDisplayValue('En curso');
        expect([...status.querySelectorAll('option')].map((option) => option.textContent)).toEqual([
          'En curso',
          'Pendiente',
          'Completado',
          'En pausa',
          'Abandonado',
          'Repitiendo',
          'Quitar de la biblioteca',
        ]);
        expect(screen.getByText('3 de 10 episodios vistos')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Marcar T1 E4 como visto' })).toHaveTextContent(
          '✓ T1 · E4',
        );
      });
    });

    describe('when a book is being read', () => {
      beforeEach(() => {
        inSpanish({
          ...base,
          status: 'in_progress',
          mediaType: 'book',
          onChange,
          progress: {
            kind: 'pages',
            reading: {
              currentPage: 1200,
              pageTotal: 1500,
              pageCount: 1400,
              editions: [],
              saving: false,
              error: null,
              onSave: () => {},
            } as unknown as ReadingProgress,
          },
        });
      });

      it('should give the page in Spanish', () => {
        expect(screen.getByText('pág. 1200 / 1500')).toBeInTheDocument();
        expect(screen.getByText('Página 1200 de 1500')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Actualizar tu página' })).toBeInTheDocument();
      });
    });

    describe('when it was just removed', () => {
      beforeEach(() => {
        const { rerender } = inSpanish({ ...base, status: 'planned', mediaType: 'tv', onChange });
        rerender(
          <WordsContext value={es}>
            <ListStatus
              {...base}
              status={null}
              mediaType="tv"
              onChange={onChange}
              onUndo={() => {}}
            />
          </WordsContext>,
        );
      });

      it('should say so and offer to undo it in Spanish', () => {
        expect(screen.getByRole('heading', { name: 'Quitado de tu biblioteca' })).toBeVisible();
        expect(screen.getByRole('button', { name: 'Deshacer' })).toBeVisible();
      });
    });
  });
});
