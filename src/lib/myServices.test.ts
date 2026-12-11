import { arrangeServices, FIRST_SERVICES, shownServices } from './myServices';

const id = (service: number) => service;

describe('myServices', () => {
  describe('arrangeServices', () => {
    describe('when signed out', () => {
      it('should make the first the main one, and the rest "Also on"', () => {
        expect(arrangeServices([8, 119, 337], id, null)).toEqual({
          main: 8,
          yours: [],
          others: [119, 337],
          othersLabel: 'Also on',
        });
      });
    });

    describe('when the user chose none', () => {
      it('should be as signed out', () => {
        expect(arrangeServices([8, 119], id, new Set())).toEqual({
          main: 8,
          yours: [],
          others: [119],
          othersLabel: 'Also on',
        });
      });
    });

    describe('when some of theirs have it', () => {
      it('should make the first of theirs the main one, then theirs, then the rest', () => {
        expect(arrangeServices([8, 119, 337, 1899, 350], id, new Set([1899, 337, 2]))).toEqual({
          main: 337,
          yours: [1899],
          others: [8, 119, 350],
          othersLabel: 'Elsewhere',
        });
      });
    });

    describe('when only one of theirs has it', () => {
      it('should make it the main one, and the rest "Elsewhere"', () => {
        expect(arrangeServices([8, 119], id, new Set([119]))).toEqual({
          main: 119,
          yours: [],
          others: [8],
          othersLabel: 'Elsewhere',
        });
      });
    });

    describe('when none of theirs has it', () => {
      it('should be as signed out', () => {
        expect(arrangeServices([8, 119], id, new Set([337]))).toEqual({
          main: 8,
          yours: [],
          others: [119],
          othersLabel: 'Also on',
        });
      });
    });

    describe('when nothing streams it', () => {
      it('should have no main one', () => {
        expect(arrangeServices([], id, new Set([8]))).toEqual({
          main: undefined,
          yours: [],
          others: [],
          othersLabel: 'Also on',
        });
      });
    });
  });

  describe('shownServices', () => {
    const country = Array.from({ length: 40 }, (_, i) => i + 1);

    describe('when "Show all" is not used', () => {
      it('should show the first ones, and every one of theirs after them', () => {
        expect(shownServices(country, id, new Set([3, 30]), false)).toEqual([
          ...country.slice(0, FIRST_SERVICES),
          30,
        ]);
      });
    });

    describe('when "Show all" is used', () => {
      it('should show them all', () => {
        expect(shownServices(country, id, new Set(), true)).toEqual(country);
      });
    });
  });
});
