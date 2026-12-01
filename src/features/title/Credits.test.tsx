import { render, screen, within } from '@testing-library/react';
import type { Credits as CreditsData, MediaType } from '../../api/types';
import { Credits } from './Credits';

describe('Credits', () => {
  let container: HTMLElement;
  const show = (credits: CreditsData | null, mediaType: MediaType = 'movie') => {
    ({ container } = render(<Credits mediaType={mediaType} credits={credits} />));
  };
  const headings = () =>
    screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);
  const cast = () => screen.getAllByRole('listitem').map((item) => item.textContent);
  const denis = { name: 'Denis Villeneuve' };

  describe('render', () => {
    describe('when everything is known', () => {
      beforeEach(() => {
        show({
          creators: [denis],
          cast: [
            { name: 'Timothée Chalamet', character: 'Paul Atreides' },
            { name: 'Zendaya', character: 'Chani' },
          ],
        });
      });

      it('should be a named section', () => {
        const section = within(screen.getByRole('region', { name: 'Credits' }));

        expect(section.getByText('Denis Villeneuve')).toBeVisible();
      });

      it('should have a part for each', () => {
        expect(headings()).toEqual(['Director', 'Cast']);
      });

      it('should list the cast in order, with their characters', () => {
        expect(cast()).toEqual(['Timothée Chalamet as Paul Atreides', 'Zendaya as Chani']);
      });
    });

    describe.each([
      ['movie', 'Director', 'Directors'],
      ['tv', 'Creator', 'Creators'],
      ['book', 'Author', 'Authors'],
      ['anime', 'Creator', 'Creators'],
      ['manga', 'Author', 'Authors'],
    ] as const)('when one person made a %s', (mediaType, one, many) => {
      beforeEach(() => {
        show({ creators: [denis], cast: [] }, mediaType);
      });

      it(`should call them "${one}"`, () => {
        expect(headings()).toEqual([one]);
      });

      describe('when there were two', () => {
        beforeEach(() => {
          show({ creators: [denis, { name: 'Other' }], cast: [] }, mediaType);
        });

        it(`should call them "${many}"`, () => {
          expect(screen.getByText(many)).toBeVisible();
          expect(screen.getByText('Denis Villeneuve, Other')).toBeVisible();
        });
      });
    });

    describe('when there is only a cast', () => {
      beforeEach(() => {
        show({ creators: [], cast: [{ name: 'Zendaya', character: 'Chani' }] });
      });

      it('should have no part for the rest', () => {
        expect(headings()).toEqual(['Cast']);
      });
    });

    describe.each([null, ''])('when the character is %j', (character) => {
      beforeEach(() => {
        show({ creators: [], cast: [{ name: 'Zendaya', character }] });
      });

      it('should show only the name', () => {
        expect(cast()).toEqual(['Zendaya']);
      });
    });

    describe('when someone plays two characters', () => {
      beforeEach(() => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const name = 'Tatiana Maslany';
        show({
          creators: [],
          cast: [
            { name, character: 'Sarah' },
            { name, character: 'Cosima' },
          ],
        });
      });

      it('should list both', () => {
        expect(cast()).toEqual(['Tatiana Maslany as Sarah', 'Tatiana Maslany as Cosima']);
        expect(console.error).not.toHaveBeenCalled();
      });
    });

    describe.each([null, { creators: [], cast: [] }])('when the credits are %j', (credits) => {
      beforeEach(() => {
        show(credits);
      });

      it('should leave no empty block', () => {
        expect(container).toBeEmptyDOMElement();
      });
    });
  });
});
