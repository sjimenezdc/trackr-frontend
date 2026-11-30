import { fireEvent, render, screen } from '@testing-library/react';
import { Poster } from './Poster';

describe('Poster', () => {
  const url = 'https://image.tmdb.org/t/p/w500/a.jpg';
  const image = () => document.querySelector('img');
  const fallback = () => screen.queryByTestId('poster-fallback');
  const gradient = () => fallback()?.dataset.gradient;

  describe('render', () => {
    describe('when there is a cover', () => {
      beforeEach(() => {
        render(<Poster id="1" name="Dune" coverUrl={url} />);
      });

      it('should show it', () => {
        expect(image()).toHaveAttribute('src', url);
        expect(fallback()).not.toBeInTheDocument();
      });

      it('should be decorative', () => {
        expect(image()).toHaveAttribute('alt', '');
      });

      it('should load only when needed, and keep its place meanwhile', () => {
        expect(image()).toHaveAttribute('loading', 'lazy');
        expect(image()).toHaveAttribute('width', '500');
        expect(image()).toHaveAttribute('height', '750');
      });
    });

    describe('when there is no cover', () => {
      beforeEach(() => {
        render(<Poster id="1" name="Dune" coverUrl={null} />);
      });

      it('should show the name instead', () => {
        expect(fallback()).toHaveTextContent('Dune');
        expect(image()).not.toBeInTheDocument();
      });

      it('should not be read twice by screen readers', () => {
        expect(fallback()).toHaveAttribute('aria-hidden', 'true');
      });
    });

    describe('when the cover cannot be loaded', () => {
      let rerender: ReturnType<typeof render>['rerender'];

      beforeEach(() => {
        ({ rerender } = render(<Poster id="1" name="Dune" coverUrl={url} />));
        fireEvent.error(image()!);
      });

      it('should show the name instead', () => {
        expect(fallback()).toHaveTextContent('Dune');
      });

      it('should still show the name if the cover is removed', () => {
        rerender(<Poster id="1" name="Dune" coverUrl={null} />);

        expect(fallback()).toHaveTextContent('Dune');
      });

      it('should try again with another cover', () => {
        rerender(<Poster id="1" name="Dune" coverUrl="https://image.tmdb.org/t/p/w500/b.jpg" />);

        expect(image()).toHaveAttribute('src', 'https://image.tmdb.org/t/p/w500/b.jpg');
      });
    });
  });

  describe('gradient', () => {
    const gradients = (ids: string[]) =>
      ids.map((id) => {
        const { unmount } = render(<Poster id={id} name="Any" coverUrl={null} />);
        const value = gradient();
        unmount();
        return value;
      });

    describe('when the title is the same', () => {
      it('should be the same', () => {
        expect(new Set(gradients(['abc', 'abc'])).size).toBe(1);
      });
    });

    describe('when there are many titles', () => {
      it('should use all nine', () => {
        const used = new Set(gradients(Array.from({ length: 100 }, (_, i) => `title-${i}`)));

        expect([...used].sort()).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8']);
      });
    });
  });
});
