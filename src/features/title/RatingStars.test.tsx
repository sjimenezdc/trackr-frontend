import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { RatingStars } from './RatingStars';

describe('RatingStars', () => {
  let user: ReturnType<typeof userEvent.setup>;
  let onRate: ReturnType<typeof vi.fn<(value: number) => void>>;

  /** Keeps what was rated, as the page does once it is saved. */
  function Rated({ busy = false }: { busy?: boolean }) {
    const [value, setValue] = useState<number | null>(null);
    return (
      <RatingStars
        value={value}
        busy={busy}
        onRate={(next) => {
          onRate(next);
          setValue(next);
        }}
      />
    );
  }

  beforeEach(() => {
    user = userEvent.setup();
    onRate = vi.fn<(value: number) => void>();
  });

  describe('RatingStars', () => {
    describe('when it is shown', () => {
      beforeEach(() => {
        render(<Rated />);
      });

      it('should name each star by what it rates', () => {
        expect(
          screen.getAllByRole('button').map((star) => star.getAttribute('aria-label')),
        ).toEqual(['Rate 1 star', 'Rate 2 stars', 'Rate 3 stars', 'Rate 4 stars', 'Rate 5 stars']);
      });
    });

    describe('when the fourth star is tapped three times', () => {
      beforeEach(async () => {
        render(<Rated />);
        for (let tap = 0; tap < 3; tap += 1) {
          await user.click(screen.getByRole('button', { name: 'Rate 4 stars' }));
        }
      });

      it('should give 4, then 3,5, then 4 again', () => {
        expect(onRate.mock.calls).toEqual([[8], [7], [8]]);
      });
    });

    describe('when it is busy', () => {
      beforeEach(async () => {
        render(<Rated busy />);
        await user.click(screen.getByRole('button', { name: 'Rate 2 stars' }));
      });

      it('should rate nothing, and only look disabled', () => {
        expect(onRate).not.toHaveBeenCalled();
        expect(screen.getByRole('button', { name: 'Rate 2 stars' })).toBeEnabled();
      });
    });
  });
});
