import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { searchTitles } from '../../api/catalog';
import { ApiError } from '../../api/client';
import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { recentSearches } from './recentSearches';
import { resultsCache } from './resultsCache';
import { SearchPage } from './SearchPage';

vi.mock('../../api/catalog');

/** An answer as the API gives it, in English. */
const inEnglish = <T,>(data: T) => ({ data, language: 'en-US' });

describe('SearchPage', () => {
  let router: ReturnType<typeof createMemoryRouter>;

  const title = (name: string): Awaited<ReturnType<typeof searchTitles>>['data'][number] => ({
    id: `id-${name}`,
    mediaType: 'movie',
    name,
    originalName: null,
    year: 2021,
    status: null,
    synopsis: null,
    coverUrl: null,
    genres: [],
    runtimeMinutes: null,
    score: null,
    completeness: 'stub',
    externalIds: {},
    creators: null,
  });
  const settle = () => act(() => vi.advanceTimersByTimeAsync(0));
  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  /** Opens an address, with Home before it in the history. */
  const open = async (address: string, words?: typeof es) => {
    router = createMemoryRouter(
      [
        { path: '/', element: <p>Home</p> },
        { path: '/search', element: <SearchPage /> },
      ],
      { initialEntries: ['/', address] },
    );
    render(
      words ? (
        <WordsContext value={words}>
          <RouterProvider router={router} />
        </WordsContext>
      ) : (
        <RouterProvider router={router} />
      ),
    );
    await settle();
  };
  const box = () => screen.getByRole('searchbox');
  const type = (text: string) => fireEvent.change(box(), { target: { value: text } });
  /** Types and stops. */
  const write = async (text: string) => {
    type(text);
    await wait(300);
  };
  const submit = async () => {
    fireEvent.submit(screen.getByRole('search'));
    await settle();
  };
  const choose = async (name: string) => {
    fireEvent.click(screen.getByRole('radio', { name }));
    await settle();
  };
  const retry = async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await settle();
  };
  const chosen = () =>
    screen
      .getAllByRole('radio', { checked: true })
      .map((radio) => radio.parentElement?.textContent);
  const asked = () => vi.mocked(searchTitles).mock.calls.map(([params]) => params);
  const signal = (index: number) => vi.mocked(searchTitles).mock.calls[index]?.[1];
  const address = () => [...new URLSearchParams(router.state.location.search)];
  const names = () => screen.queryAllByRole('heading', { level: 2 }).map((h) => h.textContent);
  const status = () => screen.getByRole('status').textContent;
  const skeleton = () => screen.queryByTestId('results-skeleton');

  beforeEach(() => {
    vi.useFakeTimers();
    resultsCache.clear();
    recentSearches.clear();
    vi.mocked(searchTitles).mockReset();
    vi.mocked(searchTitles).mockImplementation(async ({ q }) => inEnglish([title(q)]));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('opening', () => {
    describe('when the results are in Spanish', () => {
      beforeEach(async () => {
        vi.mocked(searchTitles).mockResolvedValue({ data: [title('duna')], language: 'es-ES' });
        await open('/search?q=duna');
      });

      it('should mark their names with it, for screen readers', () => {
        expect(screen.getByRole('link', { name: /^duna/ })).toHaveAttribute('lang', 'es-ES');
      });
    });

    describe('when there is a text in the address', () => {
      beforeEach(async () => {
        await open('/search?q=dune');
      });

      it('should search for it once, at once', async () => {
        await wait(1000);

        expect(asked()).toEqual([{ q: 'dune', type: undefined }]);
      });

      it('should show the results', () => {
        expect(names()).toEqual(['dune']);
      });

      it('should mark what was searched for', () => {
        expect(screen.getByRole('mark')).toHaveTextContent('dune');
      });

      it('should leave the address alone', async () => {
        await wait(1000);

        // POP is what it is before anything navigates.
        expect(router.state.historyAction).toBe('POP');
      });

      it('should have the text in the box', () => {
        expect(box()).toHaveValue('dune');
      });

      it('should name the tab after it', () => {
        expect(document.title).toBe('dune · Search · Trackr');
      });
    });

    describe('when there is also a type', () => {
      beforeEach(async () => {
        await open('/search?q=dune&type=book');
      });

      it('should search for that type', () => {
        expect(asked()).toEqual([{ q: 'dune', type: 'book' }]);
      });

      it('should have it chosen', () => {
        expect(chosen()).toEqual(['Books']);
      });
    });

    describe.each(['podcast', '', 'constructor', 'Movie'])(
      'when the type in the address is "%s"',
      (invalid) => {
        beforeEach(async () => {
          await open(`/search?q=dune&type=${invalid}`);
        });

        it('should ignore it', () => {
          expect(asked()).toEqual([{ q: 'dune', type: undefined }]);
          expect(chosen()).toEqual(['All']);
        });
      },
    );

    describe('when the text in the address has special characters', () => {
      beforeEach(async () => {
        await open(`/search?${new URLSearchParams({ q: ' a&b=c #1 50%+? ' })}`);
      });

      it('should search for exactly that, without the spaces around it', () => {
        expect(asked()).toEqual([{ q: 'a&b=c #1 50%+?', type: undefined }]);
      });
    });

    describe('when the text in the address is too long', () => {
      beforeEach(async () => {
        await open(`/search?q=${'a'.repeat(300)}`);
      });

      it('should search for what the API accepts', () => {
        expect(asked()).toEqual([{ q: 'a'.repeat(200), type: undefined }]);
      });
    });

    describe.each(['', '?q=', '?q=d', '?q=%20d%20', '?q=%F0%9F%8E%AC'])(
      'when the address has "%s"',
      (query) => {
        beforeEach(async () => {
          await open(`/search${query}`);
          await wait(1000);
        });

        it('should search for nothing and say what is missing', () => {
          expect(asked()).toEqual([]);
          expect(screen.getByText('Type at least 2 characters to search.')).toBeVisible();
        });

        it('should not announce a number of titles', () => {
          expect(status()).toBe('');
        });
      },
    );

    describe('when the address has no text', () => {
      beforeEach(async () => {
        await open('/search');
      });

      it('should have the plain name in the tab', () => {
        expect(document.title).toBe('Search · Trackr');
      });
    });
  });

  describe('typing', () => {
    beforeEach(async () => {
      await open('/search?q=dune&type=book');
      vi.mocked(searchTitles).mockClear();
      type('alie');
      await wait(200);
      type('alien');
    });

    describe('when the pause is not over', () => {
      beforeEach(async () => {
        await wait(299);
      });

      it('should not search', () => {
        expect(asked()).toEqual([]);
      });

      it('should not change the address', () => {
        expect(address()).toEqual([
          ['q', 'dune'],
          ['type', 'book'],
        ]);
      });
    });

    describe('when the pause is over', () => {
      beforeEach(async () => {
        await wait(300);
      });

      it('should search once, keeping the type', () => {
        expect(asked()).toEqual([{ q: 'alien', type: 'book' }]);
      });

      it('should show the new results', () => {
        expect(names()).toEqual(['alien']);
      });

      it('should put the text in the address', () => {
        expect(address()).toEqual([
          ['q', 'alien'],
          ['type', 'book'],
        ]);
      });

      it('should leave the page on Back', async () => {
        await act(() => router.navigate(-1));

        expect(screen.getByText('Home')).toBeVisible();
      });

      it('should keep what is typed next', async () => {
        await write('aliens ');

        expect(box()).toHaveValue('aliens ');
      });

      it('should not search again for a space', async () => {
        await write('alien ');

        expect(asked()).toEqual([{ q: 'alien', type: 'book' }]);
        expect(address()[0]).toEqual(['q', 'alien']);
      });

      it('should not leave spaces in the address', async () => {
        await write('aliens ');

        expect(address()[0]).toEqual(['q', 'aliens']);
      });

      it('should empty the address with the box, but for the type', async () => {
        await write('');

        expect(address()).toEqual([['type', 'book']]);
        expect(names()).toEqual([]);
      });
    });

    describe('when the page is left before the pause is over', () => {
      beforeEach(async () => {
        await act(() => router.navigate(-1));
        await wait(1000);
      });

      it('should not come back nor search', () => {
        expect(router.state.location.pathname).toBe('/');
        expect(asked()).toEqual([]);
      });
    });

    describe('when typing while the page before it is still searching', () => {
      beforeEach(async () => {
        vi.mocked(searchTitles).mockImplementation(() => new Promise(() => {}));
        await wait(300);
        type('aliens');
        await wait(300);
      });

      it('should stop the old search', () => {
        expect(signal(0)?.aborted).toBe(true);
        expect(signal(1)?.aborted).toBe(false);
      });
    });
  });

  describe('submitting', () => {
    beforeEach(async () => {
      await open('/search?q=dune');
      vi.mocked(searchTitles).mockClear();
    });

    describe('when the text changed', () => {
      beforeEach(async () => {
        type('alien');
        await submit();
      });

      it('should search without waiting', () => {
        expect(asked()).toEqual([{ q: 'alien', type: undefined }]);
      });

      it('should not search again after the pause', async () => {
        await wait(1000);

        expect(asked()).toHaveLength(1);
      });

      it('should leave the page on Back', async () => {
        await act(() => router.navigate(-1));

        expect(screen.getByText('Home')).toBeVisible();
      });

      it('should follow the box if it goes back to the old text at once', async () => {
        await write('dune');

        expect(address()).toEqual([['q', 'dune']]);
        expect(names()).toEqual(['dune']);
      });
    });

    describe('when a type is chosen', () => {
      beforeEach(async () => {
        await choose('Series');
        type('alien');
        await submit();
      });

      it('should keep it', () => {
        expect(asked().at(-1)).toEqual({ q: 'alien', type: 'tv' });
      });
    });

    describe('when the text is the same', () => {
      beforeEach(async () => {
        await submit();
      });

      it('should not search again', () => {
        expect(asked()).toEqual([]);
      });
    });
  });

  describe('recent searches', () => {
    const recent = () =>
      within(screen.getByRole('region', { name: 'Recent' }))
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')]);

    describe('when opened empty, with none', () => {
      beforeEach(async () => {
        await open('/search');
      });

      it('should give the box the focus', () => {
        expect(box()).toHaveFocus();
      });

      it('should show the hint', () => {
        expect(screen.getByText('Type at least 2 characters to search.')).toBeVisible();
        expect(screen.queryByRole('region', { name: 'Recent' })).not.toBeInTheDocument();
      });
    });

    describe('when opened with a search', () => {
      beforeEach(async () => {
        await open('/search?q=dune');
      });

      it('should leave the focus alone', () => {
        expect(box()).not.toHaveFocus();
      });
    });

    describe('when a search was sent with Enter', () => {
      beforeEach(async () => {
        await open('/search');
        type('dune');
        await submit();
      });

      it('should be remembered', () => {
        expect(recentSearches.get()).toEqual(['dune']);
      });
    });

    describe('when a result was opened', () => {
      beforeEach(async () => {
        await open('/search?q=dune');
      });

      it('should pass what it knows of the title to its page', () => {
        fireEvent.click(screen.getByRole('link', { name: 'dune' }));

        expect(router.state.location.state).toEqual({
          preview: { id: 'id-dune', mediaType: 'movie', name: 'dune', year: 2021, coverUrl: null },
        });
      });

      it('should remember what was searched, not the title', () => {
        fireEvent.click(screen.getByRole('link', { name: 'dune' }));

        expect(recentSearches.get()).toEqual(['dune']);
      });
    });

    describe('when only typed', () => {
      beforeEach(async () => {
        await open('/search');
        type('dun');
        await wait(300);
        type('dune');
      });

      it('should remember nothing', async () => {
        await wait(1000);

        expect(recentSearches.get()).toEqual([]);
      });
    });

    describe('when there are some and the box is empty', () => {
      beforeEach(async () => {
        recentSearches.add('alien');
        recentSearches.add('dune');
        await open('/search?type=book');
      });

      it('should list them, newest first, keeping the type', () => {
        expect(recent()).toEqual([
          ['dune', '/search?q=dune&type=book'],
          ['alien', '/search?q=alien&type=book'],
        ]);
      });

      it('should not show the hint', () => {
        expect(screen.queryByText(/Type at least/)).not.toBeInTheDocument();
      });

      it('should hide them as soon as something is typed', () => {
        type('d');

        expect(screen.queryByRole('region', { name: 'Recent' })).not.toBeInTheDocument();
        expect(screen.getByText(/Type at least/)).toBeVisible();
      });

      describe('when one is opened', () => {
        beforeEach(async () => {
          fireEvent.click(screen.getByRole('link', { name: 'alien' }));
          await settle();
        });

        it('should search for it, with the text in the box', () => {
          expect(asked()).toEqual([{ q: 'alien', type: 'book' }]);
          expect(box()).toHaveValue('alien');
        });

        it('should move it to the front', () => {
          expect(recentSearches.get()).toEqual(['alien', 'dune']);
        });

        it('should leave the page on Back', async () => {
          await act(() => router.navigate(-1));

          expect(screen.getByText('Home')).toBeVisible();
        });
      });

      describe('when they are cleared', () => {
        beforeEach(async () => {
          // As with a keyboard: the focus is on the button, which goes away.
          screen.getByRole('button', { name: 'Clear recent searches' }).focus();
          fireEvent.click(screen.getByRole('button', { name: 'Clear recent searches' }));
          await settle();
        });

        it('should forget them and show the hint', () => {
          expect(recentSearches.get()).toEqual([]);
          expect(screen.getByText(/Type at least/)).toBeVisible();
        });

        it('should give the box the focus', () => {
          expect(box()).toHaveFocus();
        });
      });
    });
  });

  describe('clearing', () => {
    beforeEach(async () => {
      await open('/search?q=dune&type=book');
      vi.mocked(searchTitles).mockClear();
      type('dune extra');
    });

    describe('when the clear button is clicked', () => {
      beforeEach(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
        await settle();
      });

      it('should empty the box and keep the focus in it', () => {
        expect(box()).toHaveValue('');
        expect(box()).toHaveFocus();
      });

      it('should empty the address at once, keeping the type', () => {
        expect(address()).toEqual([['type', 'book']]);
      });

      it('should show the hint instead of results', () => {
        expect(screen.getByText('Type at least 2 characters to search.')).toBeVisible();
        expect(names()).toEqual([]);
      });

      it('should not search, not even after the pause', async () => {
        await wait(1000);

        expect(asked()).toEqual([]);
      });

      it('should leave the page on Back', async () => {
        await act(() => router.navigate(-1));

        expect(screen.getByText('Home')).toBeVisible();
      });
    });

    describe('when Escape is pressed', () => {
      beforeEach(async () => {
        fireEvent.keyDown(box(), { key: 'Escape' });
        await settle();
      });

      it('should do the same', () => {
        expect(box()).toHaveValue('');
        expect(address()).toEqual([['type', 'book']]);
      });
    });
  });

  describe('type', () => {
    beforeEach(async () => {
      await open('/search?q=dune');
      vi.mocked(searchTitles).mockClear();
    });

    describe('when one is chosen', () => {
      beforeEach(async () => {
        await choose('Series');
      });

      it('should search for it at once', () => {
        expect(asked()).toEqual([{ q: 'dune', type: 'tv' }]);
      });

      it('should be in the address and chosen', () => {
        expect(address()).toEqual([
          ['q', 'dune'],
          ['type', 'tv'],
        ]);
        expect(chosen()).toEqual(['Series']);
      });

      it('should go away with All', async () => {
        await choose('All');

        expect(address()).toEqual([['q', 'dune']]);
      });

      it('should leave the page on Back', async () => {
        await act(() => router.navigate(-1));

        expect(screen.getByText('Home')).toBeVisible();
      });
    });

    describe('when one is chosen before the typing pause is over', () => {
      beforeEach(async () => {
        type('alien');
        await choose('Series');
        await wait(1000);
      });

      it('should search once, with the typed text', () => {
        expect(asked()).toEqual([{ q: 'alien', type: 'tv' }]);
      });
    });
  });

  describe('address', () => {
    describe('when it changes from outside', () => {
      beforeEach(async () => {
        await open('/search?q=dune');
        await act(() => router.navigate('/search?q=alien'));
        await settle();
      });

      it('should put its text in the box', () => {
        expect(box()).toHaveValue('alien');
      });

      it('should show its results', async () => {
        await wait(1000);

        expect(names()).toEqual(['alien']);
      });

      it('should go back to the text before', async () => {
        await act(() => router.navigate(-1));

        expect(box()).toHaveValue('dune');
        expect(names()).toEqual(['dune']);
      });
    });
  });

  describe('going back', () => {
    describe('when the results were left', () => {
      beforeEach(async () => {
        await open('/search?q=dune&type=book');
        await act(() => router.navigate('/'));
        vi.mocked(searchTitles).mockClear();
      });

      it('should show them at once, without searching again', async () => {
        await act(() => router.navigate(-1));

        expect(names()).toEqual(['dune']);
        expect(asked()).toEqual([]);
      });
    });

    describe('when it has been a while', () => {
      beforeEach(async () => {
        await open('/search?q=dune');
        await act(() => router.navigate('/'));
        await wait(5 * 60_000);
        vi.mocked(searchTitles).mockClear();
      });

      it('should search again', async () => {
        await act(() => router.navigate(-1));

        expect(asked()).toHaveLength(1);
      });
    });

    describe('when another type was seen before', () => {
      beforeEach(async () => {
        await open('/search?q=dune');
        await choose('Books');
        vi.mocked(searchTitles).mockClear();
      });

      it('should not mix them up', async () => {
        await choose('Films');

        expect(asked()).toEqual([{ q: 'dune', type: 'movie' }]);
      });
    });
  });

  describe('states', () => {
    describe('when it is searching', () => {
      beforeEach(async () => {
        vi.mocked(searchTitles).mockReturnValue(new Promise(() => {}));
        await open('/search?q=dune');
      });

      it('should show a skeleton and say so', () => {
        expect(skeleton()).toBeInTheDocument();
        expect(status()).toBe('Searching…');
      });
    });

    describe.each([
      [1, '1 title'],
      [2, '2 titles'],
    ])('when there are results (%i)', (count, text) => {
      beforeEach(async () => {
        vi.mocked(searchTitles).mockResolvedValue(inEnglish(['a', 'b'].slice(0, count).map(title)));
        await open('/search?q=dune');
      });

      it('should say how many', () => {
        expect(status()).toBe(text);
        expect(names()).toHaveLength(count);
      });

      it('should have no skeleton or error left', () => {
        expect(skeleton()).not.toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      });
    });

    describe('when nothing matches', () => {
      beforeEach(async () => {
        vi.mocked(searchTitles).mockResolvedValue(inEnglish([]));
        await open('/search?q=dune');
      });

      it('should say so', () => {
        expect(status()).toBe('No titles found');
        expect(screen.getByText(/^No matches for “dune”\. Check the spelling/)).toBeVisible();
        expect(screen.queryByRole('list')).not.toBeInTheDocument();
      });
    });

    describe.each([
      ['there are too many searches', new ApiError(429), /^Too many searches\. Wait a moment/],
      ['the API fails', new ApiError(500), /^Something went wrong with the search/],
      ['there is no connection', new ApiError(null), /can’t be reached/],
      ['something else breaks', new Error('boom'), /^Something went wrong with the search/],
    ])('when %s', (_label, error, message) => {
      beforeEach(async () => {
        vi.mocked(searchTitles).mockRejectedValueOnce(error);
        await open('/search?q=dune');
      });

      it('should say so, as an alert', () => {
        expect(screen.getByRole('alert')).toHaveTextContent(message);
        expect(status()).toBe('');
      });

      it('should search again on retry', async () => {
        await retry();

        expect(asked()).toHaveLength(2);
        expect(names()).toEqual(['dune']);
      });

      it('should keep the focus in the results on retry', async () => {
        await retry();

        expect(document.activeElement).toContainElement(screen.getByRole('list'));
        expect(document.body).not.toHaveFocus();
      });

      it('should search again on submitting the same text', async () => {
        await submit();

        expect(names()).toEqual(['dune']);
      });

      describe('when another text was typed', () => {
        beforeEach(() => {
          type('alien');
        });

        it('should search once on submitting it', async () => {
          await submit();

          expect(asked().map(({ q }) => q)).toEqual(['dune', 'alien']);
        });
      });
    });
  });

  describe('words', () => {
    describe('when the website is in Spanish and nothing is searched yet', () => {
      beforeEach(async () => {
        await open('/search', es);
      });

      it('should ask in Spanish, with the types in Spanish', () => {
        expect(screen.getByRole('searchbox', { name: 'Buscar títulos' })).toHaveAttribute(
          'placeholder',
          'Buscar títulos…',
        );
        expect(screen.getByRole('button', { name: 'Buscar' })).toBeInTheDocument();
        expect(
          within(screen.getByRole('group', { name: 'Tipo' }))
            .getAllByRole('radio')
            .map((radio) => radio.parentElement?.textContent),
        ).toEqual(['Todo', 'Películas', 'Series', 'Libros', 'Anime', 'Manga']);
        expect(screen.getByText('Escribe al menos 2 caracteres para buscar.')).toBeVisible();
        expect(screen.getByRole('heading', { level: 1, name: 'Buscar' })).toBeInTheDocument();
      });
    });

    describe.each([
      [0, 'No se encontraron títulos'],
      [1, '1 título'],
      [2, '2 títulos'],
    ])('when the website is in Spanish and %i titles are found', (count, expected) => {
      beforeEach(async () => {
        vi.mocked(searchTitles).mockResolvedValue(inEnglish(['a', 'b'].slice(0, count).map(title)));
        await open('/search?q=dune', es);
      });

      it(`should say "${expected}"`, () => {
        expect(status()).toBe(expected);
      });
    });

    describe('when the website is in Spanish and the search is under way', () => {
      beforeEach(async () => {
        vi.mocked(searchTitles).mockReturnValue(new Promise(() => {}));
        await open('/search?q=dune', es);
      });

      it('should say so in Spanish', () => {
        expect(status()).toBe('Buscando…');
      });
    });

    describe('when the website is in Spanish and nothing matches', () => {
      beforeEach(async () => {
        vi.mocked(searchTitles).mockResolvedValue(inEnglish([]));
        await open('/search?q=dune', es);
      });

      it('should say so in Spanish, and name the tab in Spanish', () => {
        expect(screen.getByText(/^No hay resultados para «dune»/)).toBeVisible();
        expect(document.title).toBe('dune · Buscar · Trackr');
      });
    });

    describe('when the website is in Spanish and the search fails', () => {
      beforeEach(async () => {
        vi.mocked(searchTitles).mockRejectedValue(new ApiError(429));
        await open('/search?q=dune', es);
      });

      it('should say so in Spanish, with a way to try again', () => {
        expect(screen.getByRole('alert')).toHaveTextContent(
          'Demasiadas búsquedas. Espera un momento y vuelve a intentarlo.',
        );
        expect(screen.getByRole('button', { name: 'Reintentar' })).toBeVisible();
      });
    });

    describe('when the website is in Spanish and there are recent searches', () => {
      beforeEach(async () => {
        recentSearches.add('dune');
        await open('/search', es);
        await write('du');
        await write('');
      });

      it('should offer them in Spanish', () => {
        expect(screen.getByRole('heading', { level: 2, name: 'Recientes' })).toBeVisible();
        expect(
          screen.getByRole('button', { name: 'Borrar las búsquedas recientes' }),
        ).toHaveTextContent('Borrar');
      });
    });

    describe('when the website is in Spanish and there is text to clear', () => {
      beforeEach(async () => {
        await open('/search?q=dune', es);
      });

      it('should name the button in Spanish', () => {
        expect(screen.getByRole('button', { name: 'Borrar la búsqueda' })).toBeVisible();
      });
    });

    describe('when the website is in Spanish and a film is found', () => {
      beforeEach(async () => {
        await open('/search?q=dune', es);
      });

      it('should call it a "Película"', () => {
        expect(screen.getByRole('listitem')).toHaveTextContent('Película · 2021');
      });
    });
  });
});
