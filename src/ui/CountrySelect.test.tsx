import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CountrySelect } from './CountrySelect';
import { WordsContext } from '../lib/words/context';
import { es } from '../lib/words/es';

describe('CountrySelect', () => {
  describe('CountrySelect', () => {
    describe('when it is compact', () => {
      let onChange: ReturnType<typeof vi.fn<(country: string) => void>>;
      let container: HTMLElement;

      beforeEach(() => {
        onChange = vi.fn<(country: string) => void>();
        ({ container } = render(
          <CountrySelect country="US" countries={['ES', 'GB']} onChange={onChange} compact />,
        ));
      });

      it('should show the code, and keep the countries by name for the select', () => {
        const select = screen.getByRole('combobox', { name: 'Country' });

        expect(container.textContent).toBe('CountryUSSpainUnited KingdomUnited States');
        expect(select).toHaveValue('US');
        expect(
          within(select)
            .getAllByRole('option')
            .map((option) => option.textContent),
        ).toEqual(['Spain', 'United Kingdom', 'United States']);
      });

      it('should say when another is chosen', async () => {
        await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Country' }), 'Spain');

        expect(onChange).toHaveBeenCalledWith('ES');
      });
    });

    describe('when it is not compact', () => {
      let container: HTMLElement;

      beforeEach(() => {
        ({ container } = render(
          <CountrySelect country="US" countries={['ES']} onChange={() => {}} />,
        ));
      });

      it('should show only the select, by name', () => {
        expect(screen.getByRole('combobox', { name: 'Country' })).toHaveDisplayValue(
          'United States',
        );
        expect(container.textContent).toBe('CountrySpainUnited States');
      });
    });
  });

  describe('CountrySelect in Spanish', () => {
    describe('when it is shown', () => {
      beforeEach(() => {
        render(
          <WordsContext value={es}>
            <CountrySelect country="US" countries={['DE', 'GB']} onChange={() => {}} compact />
          </WordsContext>,
        );
      });

      it('should name and sort the countries in Spanish', () => {
        expect(
          within(screen.getByRole('combobox', { name: 'País' }))
            .getAllByRole('option')
            .map((option) => option.textContent),
        ).toEqual(['Alemania', 'Estados Unidos', 'Reino Unido']);
      });
    });
  });
});
