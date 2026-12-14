import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { NotFoundPage } from './NotFoundPage';

describe('NotFoundPage', () => {
  describe('NotFoundPage', () => {
    describe('when shown', () => {
      beforeEach(() => {
        render(
          <MemoryRouter>
            <NotFoundPage />
          </MemoryRouter>,
        );
      });

      it('should say so, with a way home', () => {
        expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
        expect(screen.getByText('There is nothing at this address.')).toBeVisible();
        expect(screen.getByRole('link', { name: 'Go to Home' })).toBeVisible();
      });
    });

    describe('when the website is in Spanish', () => {
      beforeEach(() => {
        render(
          <WordsContext value={es}>
            <MemoryRouter>
              <NotFoundPage />
            </MemoryRouter>
          </WordsContext>,
        );
      });

      it('should say it in Spanish', () => {
        expect(
          screen.getByRole('heading', { level: 1, name: 'Página no encontrada' }),
        ).toBeVisible();
        expect(screen.getByText('No hay nada en esta dirección.')).toBeVisible();
        expect(screen.getByRole('link', { name: 'Ir a Inicio' })).toBeVisible();
      });
    });
  });
});
