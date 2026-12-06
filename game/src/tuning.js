// Tuning: the numbers behind Word Echo II — scoring, clocks, levels, regions.
export const REGIONS = ["Greenwood", "Ember Coast", "Crystal Peaks", "Silent Dunes", "Storm Isles", "Starfield"];
export const WORDS_PER_LEVEL = 5;
export const WILD_EVERY = 5;
export const WILD_MIN_LEN = 7;
export const MIN_WORD_LEN = 3;
export const MAX_COMBO = 3.0;
export const COMBO_STEP = 0.15;
export const RHYME_MULT = 3;
export const WILD_MULT = 2;
export const HINT_COST = 25;
export const REROLLS = 2;
export const TOWER_TOP = 20;

/** Base points for a word: longer words pay more. */
export function basePoints(word) {
  return 30 + 4 * word.length;
}

/** Combo multiplier from the current correct streak, capped. */
export function comboMult(streak) {
  return Math.min(MAX_COMBO, 1 + COMBO_STEP * streak);
}

/** Level from words played: a new level every WORDS_PER_LEVEL words. */
export function levelFor(words) {
  return Math.floor(words / WORDS_PER_LEVEL) + 1;
}

/** Journey region for a level: the chain travels on, one region per level. */
export function regionFor(level) {
  return REGIONS[(level - 1) % REGIONS.length];
}

/** Per-word clock in seconds for a mode at a level; 0 means no clock. */
export function clockFor(mode, level) {
  if (!mode.clock) return 0;
  const shrink = (mode.shrink ?? 0) * (level - 1);
  return Math.max(mode.minClock ?? 12, mode.clock - shrink);
}
