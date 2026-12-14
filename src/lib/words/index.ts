import { en, type Words } from './en';
import { es } from './es';

export { en, type Words };

/** The word lists, by primary language (website-language.md W-D2). */
const WORDS: Readonly<Record<string, Words>> = { en, es };

/** The website's words for a language tag: its primary language's (`es-MX` → Spanish), else English. */
export function wordsFor(language: string): Words {
  return WORDS[primaryOf(language)] ?? en;
}

/**
 * The listed language a browser asks for (`navigator.languages`, most wanted first), by the API's
 * rule: the same tag, else the first listed with the same primary language; else the first listed,
 * the default (website-language.md W-D1).
 */
export function matchLanguage(
  wanted: readonly string[],
  listed: readonly [string, ...string[]],
): string {
  for (const tag of wanted) {
    const found =
      listed.find((language) => language.toLowerCase() === tag.toLowerCase()) ??
      listed.find((language) => primaryOf(language) === primaryOf(tag));
    if (found !== undefined) return found;
  }
  return listed[0];
}

function primaryOf(language: string): string {
  return (language.split('-')[0] ?? language).toLowerCase();
}
