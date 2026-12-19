import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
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
    score: null,
    genres: [],
    credits: null,
  };
  const people = (...names: string[]) => ({ creators: names.map((name) => ({ name })), cast: [] });

  let container: HTMLElement;
  // Changes may mix fields of several media types: the header shows whatever is there.
  const show = (changes: Record<string, unknown> = {}) => {
    ({ container } = render(<TitleHeader title={{ ...shogun, ...changes } as Shown} />));
  };
  const facts = () => container.querySelector('p:last-of-type')?.textContent;

  describe('render', () => {
    describe('when the name is in Spanish', () => {
      beforeEach(() => {
        render(<TitleHeader title={{ ...shogun, name: 'Shōgun: la serie' }} language="es-ES" />);
      });

      it('should mark the name with it, and not the original name', () => {
        expect(screen.getByRole('heading', { level: 1 })).toHaveAttribute('lang', 'es-ES');
        expect(screen.getByText('将軍')).not.toHaveAttribute('lang');
      });
    });

    describe('when its language is not known', () => {
      beforeEach(() => {
        show();
      });

      it("should leave the name in the page's language", () => {
        expect(screen.getByRole('heading', { level: 1 })).not.toHaveAttribute('lang');
      });
    });

    describe('when the title has everything', () => {
      beforeEach(() => {
        show({
          runtimeMinutes: 166,
          credits: people('Rachel Kondo', 'Justin Marks'),
          score: { value: 8.9, votes: 120000 },
          genres: ['Drama'],
        });
      });

      it('should have only its name as the heading of the page', () => {
        expect(screen.getByRole('heading', { level: 1 })).toHaveAccessibleName('Shōgun');
      });

      it('should say what it is, after the name', () => {
        expect(screen.getByRole('heading').parentElement).toHaveTextContent(/^Shōgun Series$/);
      });

      it('should show its original name', () => {
        expect(screen.getByText('将軍')).toHaveTextContent('Original name: 将軍');
      });

      it('should have everything else in one line, in order', () => {
        expect(facts()).toMatch(
          /^2024 – present · 2h 46m · Rachel Kondo, Justin Marks · .*★ 8\.9 \(120k\)$/,
        );
      });

      it('should list the genres', () => {
        expect(screen.getByRole('list', { name: 'Genres' })).toHaveTextContent('Drama');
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
        expect(container).toHaveTextContent(/^Shōgun Series$/);
        expect(screen.queryByRole('paragraph')).not.toBeInTheDocument();
      });
    });

    describe.each([
      ['book', 'Book'],
      ['movie', 'Film'],
    ] as const)('when it is a %s', (mediaType, label) => {
      beforeEach(() => {
        show({ mediaType });
      });

      it(`should say "${label}"`, () => {
        expect(screen.getByText(label)).toBeVisible();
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
      [{ status: 'ongoing' }, '2024 – present'],
      [{ status: 'ongoing', year: null }, 'Ongoing'],
      [{ status: 'finished' }, '2024'],
      [{ status: 'released' }, '2024'],
      [{ status: null }, '2024'],
      [{ status: 'upcoming' }, '2024 · Upcoming'],
      [{ status: 'upcoming', year: null }, 'Upcoming'],
      [{ status: 'cancelled' }, '2024 · Cancelled'],
      [{ status: 'cancelled', year: null }, 'Cancelled'],
      [{ status: 'finished', year: null, runtimeMinutes: 60 }, '1h'],
    ] as const)('when it has %j', (changes, expected) => {
      beforeEach(() => {
        show({ originalName: null, ...changes });
      });

      it(`should say "${expected}"`, () => {
        expect(facts()).toBe(expected);
      });
    });

    describe.each([
      [['Denis Villeneuve'], 'Denis Villeneuve'],
      [['Lana Wachowski', 'Lilly Wachowski'], 'Lana Wachowski, Lilly Wachowski'],
      [['A', 'B', 'C'], 'A, B and 1 more'],
      [['A', 'B', 'C', 'D', 'E'], 'A, B and 3 more'],
    ])('when %j made it', (names, expected) => {
      beforeEach(() => {
        show({ originalName: null, status: 'finished', credits: people(...names) });
      });

      it(`should say "${expected}"`, () => {
        expect(facts()).toBe(`2024 · ${expected}`);
      });
    });

    describe.each([
      ['null', null],
      ['empty', people()],
    ])('when the credits are %s', (_label, credits) => {
      beforeEach(() => {
        show({ originalName: null, status: 'finished', credits });
      });

      it('should leave no empty part', () => {
        expect(facts()).toBe('2024');
      });
    });

    describe.each([
      ['a book with pages', 'book', 605, '1965 · Frank Herbert · 605 pages'],
      ['a book without pages', 'book', null, '1965 · Frank Herbert'],
      ['a movie, whatever it is given', 'movie', 605, '1965 · Frank Herbert'],
    ])('when it is %s', (_label, mediaType, pageCount, expected) => {
      beforeEach(() => {
        show({
          mediaType,
          pageCount,
          originalName: null,
          year: 1965,
          status: 'finished',
          credits: people('Frank Herbert'),
        });
      });

      it(`should say "${expected}"`, () => {
        expect(facts()).toBe(expected);
      });
    });

    describe.each([
      ['a book in a series', 'book', { name: 'Dune', position: '1' }, 'Book 1 of the Dune series'],
      [
        'a book in a series, without a position',
        'book',
        { name: 'Dune', position: null },
        'Part of the Dune series',
      ],
    ])('when it is %s', (_label, mediaType, series, expected) => {
      beforeEach(() => {
        show({ mediaType, series });
      });

      it(`should say "${expected}", under the original name`, () => {
        const original = screen.getByText('将軍');
        const line = screen.getByText(expected);

        expect(line).toBeVisible();
        expect(
          original.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
      });
    });

    describe('when its series is shown on the page', () => {
      beforeEach(() => {
        render(
          <TitleHeader
            title={
              { ...shogun, mediaType: 'book', series: { name: 'Dune', position: '2' } } as Shown
            }
            seriesHref="#book-series"
          />,
        );
      });

      it('should link the series line to it', () => {
        expect(screen.getByRole('link', { name: 'Book 2 of the Dune series' })).toHaveAttribute(
          'href',
          '#book-series',
        );
      });
    });

    describe.each([
      ['a book without a series', 'book', null],
      ['a movie, whatever it is given', 'movie', { name: 'Dune', position: '1' }],
    ])('when it is %s', (_label, mediaType, series) => {
      beforeEach(() => {
        show({ mediaType, series });
      });

      it('should say no series', () => {
        expect(screen.queryByText(/series$/)).toBeNull();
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
  });

  describe('render in Spanish', () => {
    describe('when it is a long film, a book in a series, and has a score', () => {
      beforeEach(() => {
        ({ container } = render(
          <WordsContext value={es}>
            <TitleHeader
              title={
                {
                  ...shogun,
                  mediaType: 'book',
                  status: 'released',
                  runtimeMinutes: 166,
                  pageCount: 1,
                  series: { name: 'Dune', position: '1' },
                  credits: people('A', 'B', 'C'),
                  score: { value: 8.64, votes: 12400 },
                } as unknown as Shown
              }
            />
          </WordsContext>,
        ));
      });

      it('should say its facts in Spanish', () => {
        expect(screen.getByText('Libro 1 de la saga Dune')).toBeVisible();
        expect(screen.getByText('Libro', { exact: true })).toBeVisible();
        expect(facts()).toContain('2024 · 2 h 46 min · A, B y 1 más · 1 página · ');
        expect(facts()).toContain('★ 8,6 (12,4\u00a0mil)');
      });
    });
  });

  describe('render status in Spanish', () => {
    describe.each([
      ['ongoing', 2024, '2024 – actualidad'],
      ['ongoing', null, 'En emisión'],
      ['upcoming', 2027, '2027 · Próximamente'],
      ['upcoming', null, 'Próximamente'],
      ['cancelled', 2019, '2019 · Cancelada'],
      ['cancelled', null, 'Cancelada'],
    ])('when it is %s, from %j', (status, year, expected) => {
      beforeEach(() => {
        ({ container } = render(
          <WordsContext value={es}>
            <TitleHeader title={{ ...shogun, status, year } as Shown} />
          </WordsContext>,
        ));
      });

      it(`should say "${expected}"`, () => {
        expect(facts()).toBe(expected);
        expect(screen.getByText('Nombre original:', { exact: false })).toBeInTheDocument();
      });
    });
  });
});
