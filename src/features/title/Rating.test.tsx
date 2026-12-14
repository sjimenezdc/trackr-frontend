import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import type { MediaType, RatingPart } from '../../api/types';
import { Rating } from './Rating';

describe('Rating', () => {
  let user: ReturnType<typeof userEvent.setup>;
  let onRate: ReturnType<typeof vi.fn<(value: number) => void>>;
  let onClear: ReturnType<typeof vi.fn<() => void>>;
  let onRatePart: ReturnType<typeof vi.fn<(part: RatingPart, value: number) => void>>;

  const show = (changes: Partial<ComponentProps<typeof Rating>> = {}) =>
    render(
      <Rating
        mediaType="book"
        rating={null}
        saving={false}
        error={null}
        onRate={onRate}
        onRatePart={onRatePart}
        onClear={onClear}
        {...changes}
      />,
    );
  const panel = (name: string) => screen.getByRole('region', { name });
  const parts = () => screen.queryAllByRole('group');
  const clear = () => screen.queryByRole('button', { name: 'Clear your rating' });
  const openParts = () => user.click(screen.getByRole('button', { name: /the parts$/ }));

  beforeEach(() => {
    user = userEvent.setup();
    onRate = vi.fn<(value: number) => void>();
    onClear = vi.fn<() => void>();
    onRatePart = vi.fn<(part: RatingPart, value: number) => void>();
  });

  describe('Rating', () => {
    describe.each<[string, Partial<ComponentProps<typeof Rating>>, string]>([
      ['finished', {}, 'Your rating'],
      ['just completed here', { prompt: true }, 'How was it?'],
    ])('when the title is %s', (_label, changes, name) => {
      beforeEach(() => {
        show(changes);
      });

      it(`should be named "${name}"`, () => {
        expect(panel(name)).toBeVisible();
      });
    });

    describe('when it asks "How was it?"', () => {
      beforeEach(() => {
        show({ prompt: true });
      });

      it('should show the question', () => {
        expect(screen.getByRole('heading', { name: 'How was it?' })).not.toHaveClass(
          'visually-hidden',
        );
      });
    });

    describe('when there is no rating', () => {
      beforeEach(async () => {
        show();
        await openParts();
      });

      it('should say so, and offer nothing to clear even when open', () => {
        expect(panel('Your rating')).toHaveTextContent('not rated');
        expect(clear()).toBeNull();
      });
    });

    describe('when it is rated', () => {
      beforeEach(() => {
        show({ rating: { value: 9, parts: { writing: 10 } } });
      });

      it('should show one line: the stars and "4,5", without "yours"', () => {
        expect(screen.getByText('4,5')).toBeVisible();
        expect(screen.queryByText('yours')).toBeNull();
      });

      it('should keep Clear behind ⋯', () => {
        expect(clear()).toBeNull();
      });
    });

    describe.each([
      [1, '0,5 stars'],
      [2, '1 star'],
      [9, '4,5 stars'],
    ])('when the rating is %i', (value, words) => {
      beforeEach(() => {
        show({ rating: { value: value, parts: {} } });
      });

      it(`should say "${words}"`, () => {
        expect(panel('Your rating')).toHaveTextContent(words);
      });
    });

    describe('when Clear is pressed', () => {
      beforeEach(async () => {
        show({ rating: { value: 6, parts: {} } });
        await openParts();
        await user.click(clear()!);
      });

      it('should clear it', () => {
        expect(onClear).toHaveBeenCalledTimes(1);
      });
    });

    describe('when a star is pressed', () => {
      beforeEach(async () => {
        show({ rating: { value: 6, parts: {} } });
        await user.click(screen.getByRole('button', { name: 'Rate 5 stars' }));
      });

      it('should rate it', () => {
        expect(onRate).toHaveBeenCalledWith(10);
      });
    });

    describe('when it is saving', () => {
      beforeEach(async () => {
        show({ rating: { value: 6, parts: {} }, saving: true });
        await openParts();
        await user.click(clear()!);
      });

      it('should say so, and clear nothing', () => {
        expect(screen.getByRole('status')).toHaveTextContent('Saving…');
        expect(onClear).not.toHaveBeenCalled();
      });
    });

    describe('when saving failed', () => {
      beforeEach(() => {
        show({ error: 'Your rating couldn’t be saved.' });
      });

      it('should say why', () => {
        expect(screen.getByRole('status')).toHaveTextContent('Your rating couldn’t be saved.');
      });
    });

    describe.each<[MediaType, string[]]>([
      ['movie', ['Story', 'Acting', 'Visuals', 'Music']],
      ['tv', ['Story', 'Characters', 'Pacing', 'Ending']],
      ['anime', ['Story', 'Characters', 'Visuals', 'Pacing', 'Ending']],
      ['book', ['Writing', 'Characters', 'Story', 'Pacing', 'Ending']],
      ['manga', ['Art', 'Story', 'Characters', 'Pacing', 'Ending']],
    ])('when the parts of a %s are opened', (mediaType, expected) => {
      beforeEach(async () => {
        show({ mediaType, rating: { value: 8, parts: {} } });
        await user.click(screen.getByRole('button', { name: 'Rate the parts' }));
      });

      it('should show its parts, in order', () => {
        expect(parts().map((part) => part.getAttribute('aria-label'))).toEqual(expected);
      });
    });

    describe('when parts are rated', () => {
      beforeEach(() => {
        show({
          rating: {
            value: 9,
            parts: { writing: 10, characters: 9, story: 8, pacing: 6, ending: 9 },
          },
        });
      });

      it('should offer to edit them, closed', () => {
        expect(screen.getByRole('button', { name: 'Edit the parts' })).toHaveAttribute(
          'aria-expanded',
          'false',
        );
      });

      describe('when they are opened', () => {
        beforeEach(async () => {
          await openParts();
        });

        it('should show each part as a number of stars', () => {
          expect(parts().map((part) => part.textContent)).toEqual([
            'Writing5 stars',
            'Characters4,5 stars',
            'Story4 stars',
            'Pacing3 stars',
            'Ending4,5 stars',
          ]);
        });

        it('should show Clear, and no average of the parts', () => {
          expect(panel('Your rating')).not.toHaveTextContent(/avg|average/);
          expect(clear()).toBeVisible();
        });

        it('should offer to close them', () => {
          expect(screen.getByRole('button', { name: 'Close the parts' })).toHaveAttribute(
            'aria-expanded',
            'true',
          );
        });
      });
    });

    describe('when a part is rated in the open parts', () => {
      beforeEach(async () => {
        show({ rating: { value: 8, parts: { writing: 8 } } });
        await user.click(screen.getByRole('button', { name: 'Edit the parts' }));
        await user.click(screen.getByRole('button', { name: 'Rate writing 4 stars' }));
        await user.click(screen.getByRole('button', { name: 'Rate pacing 2 stars' }));
      });

      it('should rate each, the last full star taking its half', () => {
        expect(onRatePart.mock.calls).toEqual([
          ['writing', 7],
          ['pacing', 4],
        ]);
      });

      it('should close with ✕', async () => {
        await user.click(screen.getByRole('button', { name: 'Close the parts' }));

        expect(parts()).toEqual([]);
      });
    });

    describe('when the parts are opened before the overall rating', () => {
      beforeEach(async () => {
        show();
        await user.click(screen.getByRole('button', { name: 'Rate the parts' }));
        await user.click(screen.getByRole('button', { name: 'Rate story 3 stars' }));
      });

      it('should say to rate it overall first, and rate no part', () => {
        expect(screen.getByText('Rate it overall first.')).toBeVisible();
        expect(onRatePart).not.toHaveBeenCalled();
      });
    });

    describe('when a book has its parts open', () => {
      beforeEach(async () => {
        show({ rating: { value: 8, parts: {} } });
        await user.click(screen.getByRole('button', { name: 'Rate the parts' }));
        await user.click(screen.getByRole('button', { name: 'Rate ending 5 stars' }));
      });

      it('should rate its ending too', () => {
        expect(onRatePart).toHaveBeenCalledWith('ending', 10);
      });
    });
  });
});
