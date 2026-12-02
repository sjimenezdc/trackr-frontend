export interface Part {
  text: string;
  isMatch: boolean;
}

/**
 * Splits `text` into parts that match a word of `query` and parts that don't, ignoring case and
 * accents, as the search does. Joined again, the parts are exactly `text`.
 */
export function highlight(text: string, query: string): Part[] {
  const { folded, starts } = fold(text);
  const matched = new Array<boolean>(text.length).fill(false);

  for (const word of new Set(fold(query).folded.split(/\s+/).filter(Boolean))) {
    for (let at = folded.indexOf(word); at !== -1; at = folded.indexOf(word, at + 1)) {
      // Back from positions in the folded text to positions in the original one.
      const from = starts[at] ?? text.length;
      const to = starts[at + word.length] ?? text.length;
      matched.fill(true, from, to);
    }
  }

  const parts: Part[] = [];
  for (let index = 0; index < text.length; index++) {
    const isMatch = matched[index] ?? false;
    const last = parts.at(-1);
    if (last?.isMatch === isMatch) last.text += text[index];
    else parts.push({ text: text.charAt(index), isMatch });
  }
  return parts;
}

/**
 * Without accents and in lower case. Both can change the length ("é" can be two characters, "İ"
 * becomes two), so `starts` keeps, for each folded character, where it came from.
 */
function fold(text: string): { folded: string; starts: number[] } {
  let folded = '';
  const starts: number[] = [];
  let position = 0;
  for (const char of text) {
    const plain = char.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    for (let index = 0; index < plain.length; index++) starts.push(position);
    folded += plain;
    position += char.length;
  }
  return { folded, starts };
}
