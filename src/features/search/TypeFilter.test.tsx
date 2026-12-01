import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MediaTypeName } from '../../lib/mediaType';
import { TypeFilter } from './TypeFilter';

describe('TypeFilter', () => {
  let onChange: (type: MediaTypeName | null) => void;
  let user: ReturnType<typeof userEvent.setup>;

  const show = (value: MediaTypeName | null) =>
    render(<TypeFilter value={value} onChange={onChange} />);
  const names = (radios: HTMLElement[]) =>
    radios.map((radio) => radio.closest('label')?.textContent);

  beforeEach(() => {
    onChange = vi.fn();
    user = userEvent.setup();
  });

  describe('render', () => {
    describe('when shown', () => {
      beforeEach(() => {
        show(null);
      });

      it('should offer all types, in a named group', () => {
        expect(screen.getByRole('group', { name: 'Type' })).toBeVisible();
        expect(names(screen.getAllByRole('radio'))).toEqual([
          'All',
          'Films',
          'Series',
          'Books',
          'Anime',
          'Manga',
        ]);
      });
    });

    describe.each([
      [null, 'All'],
      ['tv', 'Series'],
      ['manga', 'Manga'],
    ] as const)('when the type is %s', (value, name) => {
      beforeEach(() => {
        show(value);
      });

      it(`should have only "${name}" chosen`, () => {
        expect(names(screen.getAllByRole('radio', { checked: true }))).toEqual([name]);
      });
    });
  });

  describe('onChange', () => {
    describe.each([
      [null, 'Films', 'movie'],
      ['movie', 'Books', 'book'],
      ['movie', 'All', null],
    ] as const)('when it was %s and "%s" is clicked', (value, name, expected) => {
      beforeEach(() => {
        show(value);
      });

      it('should be called with the type', async () => {
        await user.click(screen.getByRole('radio', { name }));

        expect(vi.mocked(onChange).mock.calls).toEqual([[expected]]);
      });
    });
  });

  describe('keyboard', () => {
    describe('when pressing Tab', () => {
      beforeEach(async () => {
        show('tv');
        await user.tab();
      });

      it('should reach the chosen one', () => {
        expect(screen.getByRole('radio', { name: 'Series' })).toHaveFocus();
      });

      it('should choose the next one with the arrow', async () => {
        await user.keyboard('{ArrowRight}');

        expect(vi.mocked(onChange).mock.calls).toEqual([['book']]);
      });
    });
  });
});
