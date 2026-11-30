import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CrashScreen } from './CrashScreen';

describe('CrashScreen', () => {
  describe('Reload', () => {
    describe('when it is clicked', () => {
      let onReload: () => void;
      let user: ReturnType<typeof userEvent.setup>;

      beforeEach(() => {
        onReload = vi.fn();
        user = userEvent.setup();
        render(<CrashScreen onReload={onReload} />);
      });

      it('should reload', async () => {
        await user.click(screen.getByRole('button', { name: 'Reload' }));

        expect(onReload).toHaveBeenCalledTimes(1);
      });
    });
  });
});
