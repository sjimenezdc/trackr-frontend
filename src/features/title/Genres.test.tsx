import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { render, screen, within } from '@testing-library/react';
import { Genres } from './Genres';

describe('Genres', () => {
  let container: HTMLElement;
  const show = (genres: string[]) => {
    ({ container } = render(<Genres genres={genres} />));
  };
  const shown = () =>
    within(screen.getByRole('list', { name: 'Genres' }))
      .getAllByRole('listitem')
      .map((item) => item.textContent);

  describe('render', () => {
    describe('when there are genres', () => {
      beforeEach(() => {
        show(['Drama', 'Crime']);
      });

      it('should list them in order', () => {
        expect(shown()).toEqual(['Drama', 'Crime']);
      });
    });

    describe('when one is repeated', () => {
      beforeEach(() => {
        show(['Drama', 'Crime', 'Drama']);
      });

      it('should show it once', () => {
        expect(shown()).toEqual(['Drama', 'Crime']);
      });
    });

    describe('when there are none', () => {
      beforeEach(() => {
        show([]);
      });

      it('should leave no empty block', () => {
        expect(container).toBeEmptyDOMElement();
      });
    });
  });

  describe('render in Spanish', () => {
    beforeEach(() => {
      render(
        <WordsContext value={es}>
          <Genres genres={['Drama']} />
        </WordsContext>,
      );
    });

    describe('when there are genres', () => {
      it('should name the list in Spanish', () => {
        expect(screen.getByRole('list', { name: 'Géneros' })).toBeVisible();
      });
    });
  });
});
