import { render, screen } from '@testing-library/react';
import { TitleHeader } from './TitleHeader';

describe('TitleHeader', () => {
  type Shown = Parameters<typeof TitleHeader>[0]['title'];
  const shogun: Shown = {
    mediaType: 'tv',
    name: 'Shōgun',
    originalName: '将軍',
    year: 2024,
    status: 'ongoing',
    runtimeMinutes: null,
    score: null,
    genres: [],
  };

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
      [{ runtimeMinutes: 166 }, '2024 · 2h 46m · Ongoing'],
      [{ year: null, status: null, runtimeMinutes: 60 }, '1h'],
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

    describe('when it has a score', () => {
      beforeEach(() => {
        show({ originalName: null, score: { value: 8.6, votes: 340000 } });
      });

      it('should show it after the rest', () => {
        expect(screen.getByRole('paragraph')).toHaveTextContent(
          /^2024 · Ongoing · .*★ 8\.6 \(340k\)$/,
        );
      });
    });

    describe('when it only has a score', () => {
      beforeEach(() => {
        show({ originalName: null, year: null, status: null, score: { value: 8.6, votes: 1 } });
      });

      it('should show no separator', () => {
        expect(screen.getByRole('paragraph')).not.toHaveTextContent('·');
      });
    });

    describe('when it has genres', () => {
      beforeEach(() => {
        show({ genres: ['Drama'] });
      });

      it('should list them', () => {
        expect(screen.getByRole('list', { name: 'Genres' })).toHaveTextContent('Drama');
      });
    });
  });
});
