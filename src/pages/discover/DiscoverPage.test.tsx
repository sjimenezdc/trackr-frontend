import { render, screen } from '@testing-library/react';
import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { DiscoverPage } from './DiscoverPage';

describe('DiscoverPage', () => {
  describe('DiscoverPage', () => {
    describe('when shown', () => {
      beforeEach(() => {
        render(<DiscoverPage />);
      });

      it('should say there is nothing yet', () => {
        expect(screen.getByRole('heading', { level: 1, name: 'Discover' })).toBeVisible();
        expect(screen.getByText(/^Nothing here yet. Trending titles/)).toBeVisible();
      });
    });

    describe('when the website is in Spanish', () => {
      beforeEach(() => {
        render(
          <WordsContext value={es}>
            <DiscoverPage />
          </WordsContext>,
        );
      });

      it('should say it in Spanish', () => {
        expect(screen.getByRole('heading', { level: 1, name: 'Descubrir' })).toBeVisible();
        expect(screen.getByText(/^Aún no hay nada aquí. Los títulos en tendencia/)).toBeVisible();
      });
    });
  });
});
