// Modes: the five ways to play Word Echo II.
export const MODES = {
  classic: {
    id: 'classic',
    name: 'Classic Chain',
    blurb: '3 lives, beat the clock. The pure chain.',
    lives: 3,
    clock: 30,
    shrink: 1,
    minClock: 12,
  },
  blitz: {
    id: 'blitz',
    name: 'Blitz 90',
    blurb: '90 seconds, no lives. How long a chain can you run?',
    total: 90,
  },
  daily: {
    id: 'daily',
    name: 'Daily Echo',
    blurb: 'One puzzle a day — the same seed word and category for everyone.',
    lives: 3,
    clock: 30,
    shrink: 1,
    minClock: 12,
    seeded: true,
  },
  zen: {
    id: 'zen',
    name: 'Zen Chain',
    blurb: 'No timer, no lives. Just you and the lexicon.',
    lives: Infinity,
    clock: 0,
  },
  tower: {
    id: 'tower',
    name: 'Tower Run',
    blurb: 'Climb 20 floors. A miss drops you one. Reach the top to win.',
    floors: 20,
    clock: 25,
    shrink: 1,
    minClock: 12,
  },
};

export const MODE_ORDER = ['classic', 'blitz', 'daily', 'zen', 'tower'];

/** The daily puzzle's seed text: today's date, so everyone shares one puzzle. */
export function dailySeedText(when) {
  return when.toISOString().slice(0, 10);
}
