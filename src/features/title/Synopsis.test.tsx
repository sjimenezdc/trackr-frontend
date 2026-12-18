import { render, screen } from '@testing-library/react';
import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { Synopsis } from './Synopsis';

describe('Synopsis', () => {
  let container: HTMLElement;
  const show = (text: string | null, language?: string | null) => {
    ({ container } = render(<Synopsis text={text} language={language} />));
  };

  describe('render', () => {
    describe('when the text is in Spanish', () => {
      beforeEach(() => {
        show('Un profesor de química.', 'es-ES');
      });

      it('should mark it with it, for screen readers', () => {
        expect(screen.getByText('Un profesor de química.')).toHaveAttribute('lang', 'es-ES');
      });
    });

    describe('when its language is not known', () => {
      beforeEach(() => {
        show('A chemistry teacher.', null);
      });

      it("should leave it in the page's language", () => {
        expect(screen.getByText('A chemistry teacher.')).not.toHaveAttribute('lang');
      });
    });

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

  describe('render with a source', () => {
    describe('when the text is from Wikipedia', () => {
      beforeEach(() => {
        render(
          <Synopsis
            text="Ana Karénina es una novela."
            language="es-ES"
            source={{ name: 'Wikipedia', url: 'https://es.wikipedia.org/wiki/Ana_Karenina' }}
          />,
        );
      });

      it('should credit it under the text, linking to the article in a new tab', () => {
        const link = screen.getByRole('link', { name: 'Wikipedia (opens in a new tab)' });

        expect(link.closest('p')).toHaveTextContent(/^From Wikipedia/);
        expect(link).toHaveAttribute('href', 'https://es.wikipedia.org/wiki/Ana_Karenina');
        expect(link).toHaveAttribute('target', '_blank');
        expect(link.closest('p')).not.toHaveAttribute('lang');
      });
    });

    describe('when the text needs no credit', () => {
      beforeEach(() => {
        render(<Synopsis text="A chemistry teacher." source={null} />);
      });

      it('should credit nothing', () => {
        expect(screen.queryByRole('link')).toBeNull();
      });
    });

    describe('when there is a source but no text', () => {
      beforeEach(() => {
        ({ container } = render(
          <Synopsis
            text={null}
            source={{ name: 'Wikipedia', url: 'https://es.wikipedia.org/wiki/Ana_Karenina' }}
          />,
        ));
      });

      it('should show nothing', () => {
        expect(container).toBeEmptyDOMElement();
      });
    });

    describe('when the website is in Spanish', () => {
      beforeEach(() => {
        render(
          <WordsContext value={es}>
            <Synopsis
              text="Ana Karénina es una novela."
              source={{ name: 'Wikipedia', url: 'https://es.wikipedia.org/wiki/Ana_Karenina' }}
            />
          </WordsContext>,
        );
      });

      it('should credit it in Spanish', () => {
        const link = screen.getByRole('link', {
          name: 'Wikipedia (se abre en una pestaña nueva)',
        });

        expect(link.closest('p')).toHaveTextContent(/^De Wikipedia/);
      });
    });
  });

  describe('render in Spanish', () => {
    beforeEach(() => {
      render(
        <WordsContext value={es}>
          <Synopsis text="Un profesor de química." />
        </WordsContext>,
      );
    });

    it('should be headed in Spanish', () => {
      expect(screen.getByRole('heading', { name: 'Sinopsis' })).toBeInTheDocument();
    });
  });
});
