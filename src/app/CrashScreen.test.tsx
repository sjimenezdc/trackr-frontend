import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WordsContext } from '../lib/words/context';
import { es } from '../lib/words/es';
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

  describe('render', () => {
    describe('when the website is in Spanish', () => {
      beforeEach(() => {
        render(
          <WordsContext value={es}>
            <CrashScreen onReload={vi.fn()} />
          </WordsContext>,
        );
      });

      it('should say so in Spanish', () => {
        expect(screen.getByRole('heading', { level: 1, name: 'Algo salió mal' })).toBeVisible();
        expect(screen.getByText('No se pudo mostrar esta página.')).toBeVisible();
        expect(screen.getByRole('button', { name: 'Recargar' })).toBeVisible();
      });
    });
  });
});
