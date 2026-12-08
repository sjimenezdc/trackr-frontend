import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { EntryStatus, MediaType } from '../../api/types';
import { ListStatus, type ListStatusState } from './ListStatus';

describe('ListStatus', () => {
  let onChange: ReturnType<typeof vi.fn<(status: EntryStatus | null) => void>>;
  let onRetry: ReturnType<typeof vi.fn<() => void>>;

  const ready = (changes: Partial<Extract<ListStatusState, { state: 'ready' }>> = {}) =>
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
  const select = () => screen.getByRole('combobox', { name: 'On my list' });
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

    describe('when Not on my list is chosen', () => {
      beforeEach(async () => {
        ready({ status: 'paused' });
        await userEvent.selectOptions(select(), 'Not on my list');
      });

      it('should ask to remove it', () => {
        expect(onChange).toHaveBeenCalledWith(null);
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
});
