import { render, screen } from '@testing-library/react';
import { TitleHeader } from './TitleHeader';

describe('TitleHeader', () => {
  const shogun = {
    mediaType: 'tv',
    name: 'Shōgun',
    originalName: '将軍',
    year: 2024,
    status: 'ongoing',
  } as const;
  type Shown = Parameters<typeof TitleHeader>[0]['title'];

  let container: HTMLElement;
  const show = (changes: Partial<Shown> = {}) => {
    ({ container } = render(<TitleHeader title={{ ...shogun, ...changes }} />));
  };

  describe('render', () => {
    describe('when the title has everything', () => {
      beforeEach(() => {
        show();
      });

      it('should have its name as the heading of the page', () => {
        expect(screen.getByRole('heading', { level: 1, name: 'Shōgun' })).toBeVisible();
      });

      it('should say what it is', () => {
        expect(screen.getByText('Series')).toBeVisible();
      });

      it('should show its original name', () => {
        expect(screen.getByText('将軍')).toHaveTextContent('Original name: 将軍');
      });

      it('should show its year and status', () => {
        expect(screen.getByText('2024 · Ongoing')).toBeVisible();
      });

      it('should name the tab after it', () => {
        expect(document.title).toBe('Shōgun · Trackr');
      });
    });

    describe('when it is only a name', () => {
      beforeEach(() => {
        show({ originalName: null, year: null, status: null });
      });

      it('should have nothing else, not even empty', () => {
        expect(container).toHaveTextContent(/^SeriesShōgun$/);
        expect(screen.queryByRole('paragraph')).not.toBeInTheDocument();
      });
    });

    describe('when it is a book', () => {
      beforeEach(() => {
        show({ mediaType: 'book' });
      });

      it('should say so', () => {
        expect(screen.getByText('Book')).toBeVisible();
      });
    });

    describe.each(['Shōgun', ' shōgun '])('when the original name is "%s"', (originalName) => {
      beforeEach(() => {
        show({ originalName });
      });

      it('should not repeat it', () => {
        expect(screen.queryByText(/Original name/)).not.toBeInTheDocument();
      });
    });

    describe.each([
      [{ year: 2024, status: null }, '2024'],
      [{ year: null, status: 'finished' }, 'Finished'],
      [{ status: 'upcoming' }, '2024 · Upcoming'],
      [{ status: 'released' }, '2024 · Released'],
      [{ status: 'cancelled' }, '2024 · Cancelled'],
    ] as const)('when it has %j', (changes, expected) => {
      beforeEach(() => {
        show(changes);
      });

      it(`should show "${expected}"`, () => {
        expect(screen.getByText(expected)).toBeVisible();
      });
    });
  });
});
