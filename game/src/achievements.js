// Achievements: twenty trophies for Word Echo II, each with its own test.
export const TROPHIES = [
  { id: 'first-echo', name: 'First Echo', desc: 'Play your first word.', test: (r) => r.words >= 1 },
  { id: 'chain-5', name: 'Chain of 5', desc: 'Play 5 words in one run.', test: (r) => r.words >= 5 },
  { id: 'chain-10', name: 'Chain of 10', desc: 'Play 10 words in one run.', test: (r) => r.words >= 10 },
  { id: 'chain-20', name: 'Chain of 20', desc: 'Play 20 words in one run.', test: (r) => r.words >= 20 },
  { id: 'chain-30', name: 'Chain of 30', desc: 'Play 30 words in one run.', test: (r) => r.words >= 30 },
  { id: 'rhyme-1', name: 'Rhymester', desc: 'Land your first rhyme bonus.', test: (r) => r.rhymes >= 1 },
  { id: 'rhyme-5', name: 'Rhyme Master', desc: 'Land 5 rhymes in one run.', test: (r) => r.rhymes >= 5 },
  { id: 'wild-1', name: 'Wild Thing', desc: 'Play your first wild word.', test: (r) => r.wilds >= 1 },
  { id: 'wild-5', name: 'Wild Streak', desc: 'Play 5 wild words in one run.', test: (r) => r.wilds >= 5 },
  { id: 'tower-10', name: 'Halfway Up', desc: 'Reach floor 10 in Tower Run.', test: (r) => r.topFloor >= 10 },
  { id: 'tower-20', name: 'Tower Top', desc: 'Conquer floor 20 in Tower Run.', test: (r) => r.won && r.reason === 'tower' },
  { id: 'perfect', name: 'Flawless', desc: 'Finish a run of 10+ words with 100% accuracy.', test: (r) => r.over && r.correct >= 10 && r.guesses === r.correct },
  { id: 'combo-max', name: 'Full Combo', desc: 'Reach the ×3.0 combo.', test: (r) => r.maxCombo >= 3.0 },
  { id: 'level-5', name: 'Region Hopper', desc: 'Reach level 5 — the fifth region.', test: (r) => r.level >= 5 },
  { id: 'marathon', name: 'Marathon', desc: 'Play 50 words in one run.', test: (r) => r.words >= 50 },
  { id: 'daily-1', name: 'Daily Devotee', desc: 'Finish a Daily Echo run.', test: (r) => r.over && r.modeId === 'daily' },
  { id: 'streak-3', name: 'Three-Day Echo', desc: 'Hold a 3-day Daily streak.', test: (_r, s) => (s.dayStreak ?? 0) >= 3 },
  { id: 'scholar', name: 'Scholar', desc: 'Use 5 different categories in one run.', test: (r) => r.categoriesUsed.size >= 5 },
  { id: 'comeback', name: 'Comeback', desc: 'End a run on your last life with 10+ words.', test: (r) => r.over && r.lives === 0 && r.words >= 10 && r.modeId === 'classic' },
  { id: 'century', name: 'Four Figures', desc: 'Score 1,000+ in one run.', test: (r) => r.score >= 1000 },
];

/** Trophies newly unlocked by a run, given the saved stats. */
export function evaluate(run, stats) {
  const owned = stats.trophies ?? {};
  const fresh = [];
  for (const t of TROPHIES) {
    if (!owned[t.id] && t.test(run, stats)) fresh.push(t);
  }
  return fresh;
}

/** Load saved lifetime stats (guarded: storage may be unavailable). */
export function loadStats() {
  const blank = { best: 0, bestChain: 0, games: 0, wins: 0, dayStreak: 0, lastDay: '', trophies: {}, modes: {} };
  try {
    const raw = localStorage.getItem('wordecho2.stats');
    if (!raw) return blank;
    return { ...blank, ...JSON.parse(raw) };
  } catch {
    return blank;
  }
}

/** Save lifetime stats. */
export function saveStats(stats) {
  try {
    localStorage.setItem('wordecho2.stats', JSON.stringify(stats));
  } catch {
    // Storage unavailable: the game still plays, stats just do not persist.
  }
}

/** Fold a finished run into lifetime stats, including the day streak. */
export function recordRun(run, stats, today) {
  stats.games += 1;
  stats.best = Math.max(stats.best, run.score);
  stats.bestChain = Math.max(stats.bestChain, run.bestChain);
  if (run.won) stats.wins += 1;
  const bestMode = stats.modes[run.modeId] ?? 0;
  stats.modes[run.modeId] = Math.max(bestMode, run.score);
  if (run.modeId === 'daily' && today) {
    if (stats.lastDay === today) {
      // Same day again: the streak stands.
    } else {
      const yesterday = new Date(Date.parse(today + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
      stats.dayStreak = stats.lastDay === yesterday ? stats.dayStreak + 1 : 1;
      stats.lastDay = today;
    }
  }
  return stats;
}
