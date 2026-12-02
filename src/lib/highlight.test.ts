import { highlight, type Part } from './highlight';

describe('highlight', () => {
  /** "[x]" for a match, to read the expectations at a glance. */
  const marked = (parts: Part[]) =>
    parts.map(({ text, isMatch }) => (isMatch ? `[${text}]` : text)).join('');

  describe('highlight', () => {
    describe.each([
      ['the start', 'The Matrix', 'the', '[The] Matrix'],
      ['the middle', 'The Matrix', 'atr', 'The M[atr]ix'],
      ['the end', 'The Matrix', 'trix', 'The Ma[trix]'],
      ['the whole', 'Dune', 'dune', '[Dune]'],
      ['upper case', 'dune', 'DUNE', '[dune]'],
      ['several places', 'Bad Bad Boys', 'bad', '[Bad] [Bad] Boys'],
      ['several words', 'Breaking Bad', 'bad breaking', '[Breaking] [Bad]'],
      ['words that overlap', 'Matrix', 'mat atri', '[Matri]x'],
      ['a match inside a match', 'Banana', 'ana', 'B[anana]'],
      ['spaces around', 'Dune', '  dune  ', '[Dune]'],
      ['an accent in the name', 'Pokémon', 'pokemon', '[Pokémon]'],
      ['an accent in the query', 'Pokemon', 'pokémon', '[Pokemon]'],
      ['a combining accent', 'Pokémon', 'kem', 'Po[kém]on'],
      ['a long ō', 'Shōgun', 'shogun', '[Shōgun]'],
      ['ß', 'Straße', 'straße', '[Straße]'],
      ['İ, which becomes two characters', 'İstanbul', 'istan', '[İstan]bul'],
      ['an emoji', 'Film 🎬 night', 'night', 'Film 🎬 [night]'],
      ['an emoji in the query', 'Film 🎬 night', '🎬', 'Film [🎬] night'],
      ['symbols', 'Fast (and) Furious*', '(and)', 'Fast [(and)] Furious*'],
      ['a dot', 'Mr. Robot', 'mr.', '[Mr.] Robot'],
      ['a typo', 'The Matrix', 'matirx', 'The Matrix'],
      ['nothing in common', 'Dune', 'alien', 'Dune'],
      ['an empty query', 'Dune', '', 'Dune'],
      ['only spaces', 'Dune', '   ', 'Dune'],
    ])('when it is %s', (_label, text, query, expected) => {
      it(`should mark "${expected}"`, () => {
        expect(marked(highlight(text, query))).toBe(expected);
      });
    });

    describe.each([
      ['Pokémon Shōgun 🎬 İstanbul', 'mon gun 🎬 ist'],
      ['Pokémon', 'e'],
    ])('when the text is "%s"', (text, query) => {
      it('should give back exactly the text', () => {
        expect(
          highlight(text, query)
            .map(({ text: part }) => part)
            .join(''),
        ).toBe(text);
      });
    });

    describe('when the text is empty', () => {
      it('should have no parts', () => {
        expect(highlight('', 'dune')).toEqual([]);
      });
    });
  });
});
