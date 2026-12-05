import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { EntryStatus } from '../../api/types';
import { ListStatus, type ListStatusState } from './ListStatus';

describe('ListStatus', () => {
  let onChange: ReturnType<typeof vi.fn<(status: EntryStatus | null) => void>>;
  let onRetry: ReturnType<typeof vi.fn<() => void>>;

  const ready = (changes: Partial<Extract<ListStatusState, { state: 'ready' }>> = {}) =>
    render(
      <ListStatus
        state="ready"
        status={null}
        saving={false}
        error={null}
        onChange={onChange}
        {...changes}
      />,
    );
  const select = () => screen.getByRole('combobox', { name: 'On my list' });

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
        expect(select()).toHaveDisplayValue('Not on my list');
      });

      it('should offer every status, in order', () => {
        const options = screen.getAllByRole('option').map((option) => option.textContent);

        expect(options).toEqual([
          'Not on my list',
          'In progress',
          'Planned',
          'Completed',
          'Paused',
          'Dropped',
          'Repeating',
        ]);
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
