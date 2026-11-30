import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SearchForm } from './SearchForm';

describe('SearchForm', () => {
  let onSearch: (query: string) => void;
  let user: ReturnType<typeof userEvent.setup>;

  const input = () => screen.getByRole('searchbox', { name: 'Search titles' });
  const button = () => screen.getByRole('button', { name: 'Search' });

  beforeEach(() => {
    onSearch = vi.fn();
    user = userEvent.setup();
    render(<SearchForm onSearch={onSearch} />);
  });

  describe('render', () => {
    describe('when shown', () => {
      it('should be a search region', () => {
        expect(screen.getByRole('search')).toContainElement(input());
      });

      it('should only promise what can be searched', () => {
        expect(input()).toHaveAttribute('placeholder', 'Search titles…');
      });

      it('should not accept more than 200 characters', () => {
        expect(input()).toHaveAttribute('maxlength', '200');
      });
    });
  });

  describe('onSearch', () => {
    describe('when there is text', () => {
      beforeEach(async () => {
        await user.type(input(), '  the matrix ');
      });

      it('should be called without spaces around it, on Enter', async () => {
        await user.keyboard('{Enter}');

        expect(vi.mocked(onSearch).mock.calls).toEqual([['the matrix']]);
      });

      it('should be called on clicking the button', async () => {
        await user.click(button());

        expect(vi.mocked(onSearch).mock.calls).toEqual([['the matrix']]);
      });

      it('should not reload the page', () => {
        // False means that the browser's own action was prevented.
        expect(fireEvent.submit(screen.getByRole('search'))).toBe(false);
      });

      it('should not be called before that', () => {
        expect(onSearch).not.toHaveBeenCalled();
      });
    });

    describe.each(['', '   '])('when the text is "%s"', (text) => {
      beforeEach(async () => {
        if (text) await user.type(input(), text);
      });

      it('should not be called, and the text should get focus', async () => {
        await user.click(button());

        expect(onSearch).not.toHaveBeenCalled();
        expect(input()).toHaveFocus();
      });
    });
  });

  describe('keyboard', () => {
    describe('when pressing Tab', () => {
      beforeEach(async () => {
        await user.tab();
      });

      it('should reach the text first', () => {
        expect(input()).toHaveFocus();
      });
    });
  });
});
