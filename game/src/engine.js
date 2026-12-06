// Engine: one run of Word Echo II — the chain, the clock, the tower, the rhymes.
import {
  CATEGORIES, hasWord, hasWordAnywhere, rhymeKey, rhymeAvailable,
  unusedFor, wordsFor, hashSeed, mulberry32, pickRandom,
} from './lexicon.js';
import { MODES } from './modes.js';
import {
  REGIONS, WILD_EVERY, WILD_MIN_LEN, MIN_WORD_LEN, RHYME_MULT, WILD_MULT,
  HINT_COST, REROLLS, TOWER_TOP, basePoints, comboMult, levelFor, regionFor, clockFor,
} from './tuning.js';

/** The letter a run starts from: one with plenty of words in the category. */
function pickStartLetter(category, rng) {
  const roomy = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter((L) => wordsFor(category, L).length >= 5);
  const pool = roomy.length > 0 ? roomy : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  return pickRandom(pool, rng);
}

/** Start a fresh run. opts: { category, startLetter, seed } (seed is a string). */
export function createRun(modeId, opts = {}) {
  const mode = MODES[modeId];
  const rng = mulberry32(opts.seed ? hashSeed(String(opts.seed)) : ((Math.random() * 1e9) | 0));
  const category = opts.category ?? CATEGORIES[Math.floor(rng() * CATEGORIES.length)];
  const startLetter = opts.startLetter ?? pickStartLetter(category, rng);
  const clockTotal = clockFor(mode, 1);
  const run = {
    mode,
    modeId,
    category,
    startLetter,
    chain: [],
    used: new Set(),
    categoriesUsed: new Set([category]),
    score: 0,
    words: 0,
    comboStreak: 0,
    maxCombo: 1,
    lives: mode.lives ?? Infinity,
    guesses: 0,
    correct: 0,
    rhymes: 0,
    wilds: 0,
    hintsUsed: 0,
    rerollsLeft: REROLLS,
    floor: 0,
    topFloor: 0,
    level: 1,
    region: REGIONS[0],
    clockTotal,
    clockLeft: clockTotal,
    blitzLeft: mode.total ?? 0,
    over: false,
    won: false,
    reason: '',
    feedback: '',
    feedbackBad: false,
    rotated: null,
    longestWord: '',
    bestChain: 0,
  };
  return run;
}

/** The letter the next word must start with. */
export function echoLetter(run) {
  return run.chain.length === 0 ? run.startLetter : run.chain[run.chain.length - 1].word.slice(-1);
}

/** The previous word in the chain, or null before the first word. */
export function prevWord(run) {
  return run.chain.length === 0 ? null : run.chain[run.chain.length - 1].word;
}

/** Is the next word a wild one? Every WILD_EVERYth word is wild. */
export function isWildNext(run) {
  return (run.words + 1) % WILD_EVERY === 0;
}

/** Unused words available for the current echo letter in the current category. */
export function poolFor(run) {
  return unusedFor(run.category, echoLetter(run), run.used);
}

/** Can the current letter be played in the current category at all? */
export function letterPlayable(run) {
  return poolFor(run).length > 0;
}

/**
 * If the echo letter has run dry in this category, rotate to a category that
 * has words for it and say so. The pick is deterministic: the category with
 * the most unused words for the letter, ties broken by list order.
 * Returns the notice text, or null.
 */
export function ensurePlayable(run) {
  if (run.over || letterPlayable(run)) return null;
  const letter = echoLetter(run);
  const options = CATEGORIES
    .filter((c) => c !== run.category)
    .map((c) => ({ name: c, pool: unusedFor(c, letter, run.used).length }))
    .filter((o) => o.pool > 0)
    .sort((a, b) => b.pool - a.pool);
  if (options.length === 0) {
    run.over = true;
    run.reason = 'dry';
    run.feedback = 'No word left for ' + letter + ' anywhere — the chain ends here.';
    run.feedbackBad = true;
    return run.feedback;
  }
  const from = run.category;
  run.category = options[0].name;
  run.categoriesUsed.add(run.category);
  run.rotated = { from, to: run.category };
  run.feedback = 'Letter ' + letter + ' ran dry in ' + from + ' — rotated to ' + run.category + '!';
  run.feedbackBad = false;
  return run.feedback;
}

/** What a miss costs, shared by a wrong word and a timed-out clock. */
function applyMiss(run, why) {
  run.comboStreak = 0;
  if (run.modeId === 'tower') {
    run.floor = Math.max(0, run.floor - 1);
    run.feedback = why + ' — down a floor! Floor ' + run.floor + ' of ' + TOWER_TOP + '.';
    if (run.floor === 0 && run.words > 0) {
      run.over = true;
      run.reason = 'fell';
      run.feedback = 'You fell off the tower at floor 0.';
    }
  } else if (Number.isFinite(run.lives)) {
    run.lives -= 1;
    run.feedback = why + ' — a life lost! ' + run.lives + (run.lives === 1 ? ' life' : ' lives') + ' left.';
    if (run.lives <= 0) {
      run.over = true;
      run.reason = 'lives';
      run.feedback = 'Out of lives — the chain ends here.';
    }
  } else {
    run.feedback = why + ' — no lives to lose in Zen, try again.';
  }
  run.feedbackBad = true;
  run.clockLeft = run.clockTotal;
}

/**
 * Play a word. Returns { ok, points, rhyme, wild, reason }.
 * A word must start with the echo letter, belong to the round's category
 * (wild words: any category, 7+ letters), and not be played before.
 */
export function playWord(run, raw) {
  if (run.over) return { ok: false, reason: 'over' };
  const word = String(raw ?? '').trim().toUpperCase();
  run.guesses += 1;
  const letter = echoLetter(run);
  const wild = isWildNext(run);
  if (word.length < MIN_WORD_LEN) {
    applyMiss(run, '"' + word + '" is too short (3+ letters).');
    return { ok: false, reason: 'short' };
  }
  if (!word.startsWith(letter)) {
    applyMiss(run, '"' + word + '" must start with ' + letter + '.');
    return { ok: false, reason: 'letter' };
  }
  if (run.used.has(word)) {
    applyMiss(run, '"' + word + '" is already in the chain.');
    return { ok: false, reason: 'used' };
  }
  if (wild) {
    if (word.length < WILD_MIN_LEN) {
      applyMiss(run, 'Wild word! It needs 7+ letters, any category.');
      return { ok: false, reason: 'wild-short' };
    }
    if (!hasWordAnywhere(word)) {
      applyMiss(run, '"' + word + '" is not in the lexicon.');
      return { ok: false, reason: 'lexicon' };
    }
  } else if (!hasWord(run.category, word)) {
    applyMiss(run, '"' + word + '" is not in ' + run.category + '.');
    return { ok: false, reason: 'category' };
  }

  const prev = prevWord(run);
  const rhyme = prev !== null && rhymeKey(word) === rhymeKey(prev);
  let mult = comboMult(run.comboStreak);
  if (rhyme) mult *= RHYME_MULT;
  if (wild) mult *= WILD_MULT;
  const points = Math.round(basePoints(word) * mult);
  run.score += points;
  run.chain.push({ word, points, rhyme, wild });
  run.used.add(word);
  run.words += 1;
  run.correct += 1;
  run.comboStreak += 1;
  run.maxCombo = Math.max(run.maxCombo, comboMult(run.comboStreak));
  if (rhyme) run.rhymes += 1;
  if (wild) run.wilds += 1;
  if (word.length > run.longestWord.length) run.longestWord = word;
  run.bestChain = Math.max(run.bestChain, run.chain.length);
  run.level = levelFor(run.words);
  run.region = regionFor(run.level);
  run.clockTotal = clockFor(run.mode, run.level);
  run.clockLeft = run.clockTotal;
  if (run.modeId === 'tower') {
    run.floor += 1;
    run.topFloor = Math.max(run.topFloor, run.floor);
    if (run.floor >= TOWER_TOP) {
      run.over = true;
      run.won = true;
      run.reason = 'tower';
      run.feedback = 'Floor ' + TOWER_TOP + ' — you conquered the tower!';
      run.feedbackBad = false;
      return { ok: true, points, rhyme, wild };
    }
  }
  const bits = ['+' + points + ' points'];
  if (rhyme) bits.push('RHYME ×3!');
  if (wild) bits.push('WILD ×2!');
  bits.push('next letter: ' + word.slice(-1) + '.');
  run.feedback = bits.join(' ');
  run.feedbackBad = false;
  run.rotated = null;
  ensurePlayable(run);
  return { ok: true, points, rhyme, wild };
}

/** Reveal a playable word for the echo letter: costs HINT_COST points. */
export function hint(run) {
  if (run.over) return null;
  const pool = poolFor(run);
  if (pool.length === 0) return null;
  run.score = Math.max(0, run.score - HINT_COST);
  run.hintsUsed += 1;
  const word = pool[Math.floor(Math.random() * pool.length)];
  run.feedback = 'Hint: try ' + word + ' (−' + HINT_COST + ').';
  run.feedbackBad = false;
  return word;
}

/** Swap to another category that has words for the echo letter. */
export function reroll(run) {
  if (run.over || run.rerollsLeft <= 0) return null;
  const letter = echoLetter(run);
  const options = CATEGORIES.filter((c) => c !== run.category && unusedFor(c, letter, run.used).length > 0);
  if (options.length === 0) return null;
  run.rerollsLeft -= 1;
  const from = run.category;
  run.category = options[Math.floor(Math.random() * options.length)];
  run.categoriesUsed.add(run.category);
  run.feedback = 'Rerolled from ' + from + ' to ' + run.category + ' (' + run.rerollsLeft + ' left).';
  run.feedbackBad = false;
  return run.category;
}

/** Advance the clocks by dt seconds; a timeout costs a miss. */
export function tick(run, dt) {
  if (run.over) return;
  if (run.modeId === 'blitz') {
    run.blitzLeft -= dt;
    if (run.blitzLeft <= 0) {
      run.blitzLeft = 0;
      run.over = true;
      run.reason = 'time';
      run.feedback = "Time! 90 seconds are up.";
      run.feedbackBad = true;
    }
    return;
  }
  if (!run.clockTotal) return;
  run.clockLeft -= dt;
  if (run.clockLeft <= 0) {
    applyMiss(run, 'Out of time on ' + echoLetter(run) + '!');
  }
}

/** Is a rhyme on the table for the next word? */
export function rhymeOnTable(run) {
  return rhymeAvailable(run.category, echoLetter(run), prevWord(run), run.used);
}

/** Accuracy across the run's guesses. */
export function accuracy(run) {
  return run.guesses === 0 ? 100 : Math.round((100 * run.correct) / run.guesses);
}
