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
});
