import { render, screen } from '@testing-library/react';
import type { Credits as CreditsData } from '../../api/types';
import { Credits } from './Credits';

describe('Credits', () => {
  let container: HTMLElement;
  const show = (credits: CreditsData | null) => {
    ({ container } = render(<Credits credits={credits} />));
  };
  const cast = () => screen.getAllByRole('listitem').map((item) => item.textContent);
  const denis = { name: 'Denis Villeneuve' };

  describe('render', () => {
    describe('when there is a cast', () => {
      beforeEach(() => {
        show({
          creators: [denis],
          cast: [
            { name: 'Timothée Chalamet', character: 'Paul Atreides' },
            { name: 'Zendaya', character: 'Chani' },
          ],
        });
      });

      it('should be a section named "Cast"', () => {
        expect(screen.getByRole('region', { name: 'Cast' })).toBeVisible();
      });

      it('should list it in order, with the characters', () => {
        expect(cast()).toEqual(['Timothée Chalamet as Paul Atreides', 'Zendaya as Chani']);
      });

      it('should leave who made it to the header', () => {
        expect(screen.queryByText('Denis Villeneuve')).not.toBeInTheDocument();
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

    describe.each([
      ['null', null],
      ['empty', { creators: [], cast: [] }],
      ['only who made it', { creators: [denis], cast: [] }],
    ])('when the credits are %s', (_label, credits) => {
      beforeEach(() => {
        show(credits);
      });

      it('should leave no empty block', () => {
        expect(container).toBeEmptyDOMElement();
      });
    });
  });
});
