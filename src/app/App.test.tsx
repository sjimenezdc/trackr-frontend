import { render, screen } from '@testing-library/react';
import { App } from './App';

describe('App', () => {
  describe('render', () => {
    describe('when the app starts', () => {
      beforeEach(() => {
        render(<App />);
      });

      it('should show the name of the product as the main heading', () => {
        expect(screen.getByRole('heading', { level: 1, name: 'Trackr' })).toBeVisible();
      });
    });
  });
});
