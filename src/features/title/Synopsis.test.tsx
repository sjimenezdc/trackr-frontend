import { render, screen } from '@testing-library/react';
import { Synopsis } from './Synopsis';

describe('Synopsis', () => {
  let container: HTMLElement;
  const show = (text: string | null) => {
    ({ container } = render(<Synopsis text={text} />));
  };

  describe('render', () => {
    describe('when there is a text', () => {
      beforeEach(() => {
        show('A chemistry <b>teacher</b>.');
      });

      it('should show it as plain text, in a named section', () => {
        expect(screen.getByRole('region', { name: 'Synopsis' })).toHaveTextContent(
          'A chemistry <b>teacher</b>.',
        );
      });
    });

    describe.each([null, '', '  \n'])('when the text is %j', (text) => {
      beforeEach(() => {
        show(text);
      });

      it('should leave no empty block', () => {
        expect(container).toBeEmptyDOMElement();
      });
    });
  });
});
