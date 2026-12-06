// Lexicon API: the three word-hoard groups joined into one lookup table.
import { LEX_A } from './lexicon-a.js';
import { LEX_B } from './lexicon-b.js';
import { LEX_C } from './lexicon-c.js';

export const CATEGORIES = [
  ...Object.keys(LEX_A),
  ...Object.keys(LEX_B),
  ...Object.keys(LEX_C),
];

const TABLE = {};
for (const group of [LEX_A, LEX_B, LEX_C]) {
  for (const [name, packed] of Object.entries(group)) TABLE[name] = packed.split('|');
}

/** Total words across all eighteen categories (2,133 entries). */
export function totalWords() {
  let n = 0;
  for (const name of CATEGORIES) n += TABLE[name].length;
  return n;
}

/**
 * Distinct words in the lexicon (2,074). A few words are genuine polysemes
 * and belong to two categories — CHICKEN is an animal and a food, ROCK is a
 * stone and a music genre — so entries outnumber distinct words.
 */
export function uniqueWords() {
  const seen = new Set();
  for (const name of CATEGORIES) for (const w of TABLE[name]) seen.add(w);
  return seen.size;
}

/** All words of a category, in list order. */
export function wordsIn(category) {
  return TABLE[category] ?? [];
}

/** Words of a category starting with a letter. */
export function wordsFor(category, letter) {
  return wordsIn(category).filter((w) => w.startsWith(letter));
}

/** Is a word in a category's list? */
export function hasWord(category, word) {
  return wordsIn(category).includes(word);
}

/** Is a word anywhere in the lexicon? */
export function hasWordAnywhere(word) {
  for (const name of CATEGORIES) if (TABLE[name].includes(word)) return true;
  return false;
}

/** A word's rhyme key: its last two letters. Two words rhyme when they share it. */
export function rhymeKey(word) {
  return word.slice(-2);
}

/** Is there an unused word starting with `letter` in `category` that rhymes with `prev`? */
export function rhymeAvailable(category, letter, prev, used) {
  if (!prev) return false;
  const key = rhymeKey(prev);
  return wordsFor(category, letter).some((w) => !used.has(w) && rhymeKey(w) === key);
}

/** Unused words of a category for a letter. */
export function unusedFor(category, letter, used) {
  return wordsFor(category, letter).filter((w) => !used.has(w));
}

/** Deterministic hash of a string into a 32-bit seed. */
export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Small deterministic PRNG (mulberry32). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one item from a list with an rng. */
export function pickRandom(list, rng) {
  return list[Math.floor(rng() * list.length)];
}
