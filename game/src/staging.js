// Staging: the four screenshot scenes, each played forward through the real
// engine from a fresh run, so every frame is what a real game looks like.
import { createRun, playWord } from './engine.js';

/** The fixed word lists each scene plays. */
const CHAINS = {
  play: {
    mode: 'classic',
    category: 'Animals',
    start: 'S',
    words: ['SNAKE', 'EAGLE', 'ELEPHANT', 'TIGER', 'REINDEER', 'ROOSTER', 'RACCOON', 'NEWT'],
  },
  tower: {
    mode: 'tower',
    category: 'Animals',
    start: 'S',
    words: ['SNAKE', 'EAGLE', 'ELEPHANT', 'TIGER', 'REINDEER', 'ROOSTER', 'RACCOON', 'NEWT', 'TAPIR', 'RHINOCEROS', 'SALMON', 'NAIROBI'],
  },
  end: {
    mode: 'classic',
    category: 'Food & Drink',
    start: 'P',
    words: ['PEACH', 'HONEY', 'YAM', 'MANGO', 'OREGANO', 'ONION', 'NOODLE', 'ECLAIR', 'RICE'],
    misses: ['ZZZ', 'QQQ', 'XXX'],
  },
};

/** Play a fixed chain through the engine; throws if any staged word is refused. */
function playChain(spec, seed) {
  const run = createRun(spec.mode, { category: spec.category, startLetter: spec.start, seed });
  for (const word of spec.words) {
    const res = playWord(run, word);
    if (!res.ok) throw new Error('staged word refused: ' + word + ' (' + res.reason + ')');
  }
  for (const miss of spec.misses ?? []) playWord(run, miss);
  return run;
}

/**
 * Stage a scene by name: play (cover), howto, tower, end.
 * Returns { screen, run } for the boot to draw.
 */
export function stageShot(name, seed) {
  if (name === 'howto') return { screen: 'howto', run: null };
  if (name === 'tower') return { screen: 'play', run: playChain(CHAINS.tower, seed) };
  if (name === 'end') return { screen: 'end', run: playChain(CHAINS.end, seed) };
  return { screen: 'play', run: playChain(CHAINS.play, seed) };
}
