import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { PageSelection } from '../../api/types';
import { ReadingPage, type ReadingProgress } from './ReadingPage';

describe('ReadingPage', () => {
  let onSave: ReturnType<typeof vi.fn<(selection: PageSelection) => void>>;
  let user: ReturnType<typeof userEvent.setup>;

  const show = (changes: Partial<ReadingProgress> = {}) =>
    render(
      <ReadingPage
        progress={{
          kind: 'pages',
          currentPage: null,
          pageTotal: null,
          pageCount: 660,
          saving: false,
          error: null,
          onSave,
          ...changes,
        }}
      />,
    );
  const page = () => screen.getByRole('spinbutton', { name: 'Page' });
  const total = () => screen.getByRole('spinbutton', { name: 'Pages in your edition' });
  const save = () => screen.getByRole('button', { name: 'Save' });

  beforeEach(() => {
    onSave = vi.fn<(selection: PageSelection) => void>();
    user = userEvent.setup();
  });

  describe('ReadingPage', () => {
    describe('when no page is saved and the book has a typical count', () => {
      beforeEach(() => {
        show();
      });

      it('should have an empty page, of about the typical count', () => {
        expect(page()).toHaveValue(null);
        expect(screen.getByText('of about 660')).toBeVisible();
      });

      it('should keep the edition closed', () => {
        expect(screen.getByText('Different edition?').closest('details')).not.toHaveAttribute(
          'open',
        );
      });
    });

    describe('when a page and your edition are saved', () => {
      beforeEach(() => {
        show({ currentPage: 120, pageTotal: 864 });
      });

      it('should show them, of your edition', () => {
        expect(page()).toHaveValue(120);
        expect(total()).toHaveValue(864);
        expect(screen.getByText('of 864')).toBeVisible();
      });

      it('should have the edition open', () => {
        expect(screen.getByText('Different edition?').closest('details')).toHaveAttribute('open');
      });
    });

    describe('when a page is typed and saved with Enter', () => {
      beforeEach(async () => {
        show({ pageTotal: 864 });
        await user.type(page(), '120{Enter}');
      });

      it('should save it, with your edition', () => {
        expect(onSave).toHaveBeenCalledWith({ currentPage: 120, pageTotal: 864 });
      });
    });

    describe('when your edition is given and saved with the button', () => {
      beforeEach(async () => {
        show({ currentPage: 120 });
        await user.click(screen.getByText('Different edition?'));
        await user.type(total(), '864');
        await user.click(save());
      });

      it('should save the page with it', () => {
        expect(onSave).toHaveBeenCalledWith({ currentPage: 120, pageTotal: 864 });
      });
    });

    describe('when the page is emptied and saved', () => {
      beforeEach(async () => {
        show({ currentPage: 120 });
        await user.clear(page());
        await user.click(save());
      });

      it('should forget it', () => {
        expect(onSave).toHaveBeenCalledWith({ currentPage: null, pageTotal: null });
      });
    });

    describe('when the page is past your edition', () => {
      beforeEach(async () => {
        show({ currentPage: 120, pageTotal: 864 });
        await user.clear(page());
        await user.type(page(), '900');
        await user.click(save());
      });

      it('should not save it: the browser stops it', () => {
        expect(onSave).not.toHaveBeenCalled();
      });
    });

    describe('when it is saving', () => {
      beforeEach(() => {
        show({ saving: true });
      });

      it('should not let anything change, and say so', () => {
        expect(page()).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
      });
    });

    describe('when the last change failed', () => {
      beforeEach(() => {
        show({ error: 'That page is past the end of your edition.' });
      });

      it('should say why', () => {
        expect(screen.getByRole('alert')).toHaveTextContent(
          'That page is past the end of your edition.',
        );
      });
    });

    describe('when the saved page changes, after typing', () => {
      let rerender: ReturnType<typeof render>['rerender'];

      beforeEach(async () => {
        ({ rerender } = show({ currentPage: 120 }));
        await user.clear(page());
        await user.type(page(), '999');
        rerender(
          <ReadingPage
            progress={{
              kind: 'pages',
              currentPage: 130,
              pageTotal: null,
              pageCount: 660,
              saving: false,
              error: null,
              onSave,
            }}
          />,
        );
      });

      it('should show what was saved', () => {
        expect(page()).toHaveValue(130);
      });
    });
  });

  describe('render in Spanish', () => {
    describe.each([
      ['their edition', { pageTotal: 1200 }, 'de 1200'],
      ['only the typical count', { pageTotal: null, pageCount: 12000 }, 'de unas 12.000'],
    ])('when there is %s', (_label, changes, of) => {
      beforeEach(() => {
        render(
          <WordsContext value={es}>
            <ReadingPage
              progress={{
                kind: 'pages',
                currentPage: 120,
                pageCount: 660,
                saving: false,
                error: null,
                onSave,
                ...changes,
              }}
            />
          </WordsContext>,
        );
      });

      it('should ask for the page in Spanish', () => {
        expect(screen.getByRole('spinbutton', { name: 'Página' })).toHaveValue(120);
        expect(screen.getByText(of)).toBeVisible();
        expect(screen.getByRole('button', { name: 'Guardar' })).toBeVisible();
        expect(screen.getByText('¿Otra edición?')).toBeVisible();
        expect(
          screen.getByRole('spinbutton', { name: 'Páginas de tu edición', hidden: true }),
        ).toBeInTheDocument();
      });
    });

    describe('when it is being saved', () => {
      beforeEach(() => {
        render(
          <WordsContext value={es}>
            <ReadingPage
              progress={{
                kind: 'pages',
                currentPage: 120,
                pageTotal: null,
                pageCount: 660,
                saving: true,
                error: null,
                onSave,
              }}
            />
          </WordsContext>,
        );
      });

      it('should say so in Spanish', () => {
        expect(screen.getByRole('button', { name: 'Guardando…' })).toBeDisabled();
      });
    });
  });
});
