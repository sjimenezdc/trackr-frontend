import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { render, screen } from '@testing-library/react';
import { Score } from './Score';

describe('Score', () => {
  let container: HTMLElement;
  const show = (value: number, votes: number) => {
    ({ container } = render(<Score score={{ value, votes }} />));
  };
  const visible = () => container.querySelector('[aria-hidden="true"]');

  describe('render', () => {
    describe('when many people voted', () => {
      beforeEach(() => {
        show(8.64, 340000);
      });

      it('should show the score and how many voted', () => {
        expect(visible()).toHaveTextContent('★ 8.6 (340k)');
      });

      it('should have a sentence for screen readers', () => {
        expect(screen.getByText('Rated 8.6 out of 10 by 340k people')).toBeInTheDocument();
      });
    });

    describe('when one person voted', () => {
      beforeEach(() => {
        show(0, 1);
      });

      it('should say so', () => {
        expect(screen.getByText('Rated 0.0 out of 10 by 1 person')).toBeInTheDocument();
      });
    });
  });

  describe('render in Spanish', () => {
    describe.each([
      [1, /^Valoración de 8,6 sobre 10, de 1 persona$/],
      [12400, /^Valoración de 8,6 sobre 10, de 12,4\smil personas$/],
    ])('when %i voted', (votes, sentence) => {
      beforeEach(() => {
        render(
          <WordsContext value={es}>
            <Score score={{ value: 8.64, votes }} />
          </WordsContext>,
        );
      });

      it('should have the sentence in Spanish', () => {
        expect(screen.getByText(sentence)).toBeInTheDocument();
      });
    });
  });
});
