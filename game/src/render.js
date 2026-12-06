// Render: every screen of Word Echo II, drawn from a run and the saved stats.
import { CATEGORIES, uniqueWords, wordsIn } from './lexicon.js';
import { MODES, MODE_ORDER } from './modes.js';
import { REGIONS, TOWER_TOP, comboMult } from './tuning.js';
import { echoLetter, prevWord, isWildNext, poolFor, rhymeOnTable, accuracy } from './engine.js';

function el(id) {
  return document.getElementById(id);
}

function hearts(lives) {
  if (!Number.isFinite(lives)) return '∞';
  return '♥'.repeat(Math.max(0, lives)) + '♡'.repeat(Math.max(0, 3 - lives));
}

/** Show one of the four screens. */
export function showScreen(name) {
  for (const s of ['menu', 'play', 'howto', 'end']) {
    el('screen-' + s).classList.toggle('hidden', s !== name);
  }
}

/** The menu: five mode cards plus lifetime stats. */
export function renderMenu(stats, onPick) {
  const box = el('mode-cards');
  box.innerHTML = '';
  for (const id of MODE_ORDER) {
    const m = MODES[id];
    const best = stats.modes?.[id] ?? 0;
    const card = document.createElement('button');
    card.className = 'mode-card';
    card.innerHTML = '<h3>' + m.name + '</h3><p>' + m.blurb + '</p><span class="best">BEST ' + best + '</span>';
    card.addEventListener('click', () => onPick(id));
    box.appendChild(card);
  }
  el('stat-best').textContent = stats.best;
  el('stat-chain').textContent = stats.bestChain;
  el('stat-streak').textContent = stats.dayStreak ?? 0;
  const owned = Object.keys(stats.trophies ?? {}).length;
  el('stat-achv').textContent = owned + ' / 20';
  el('mast-best').textContent = 'BEST ' + stats.best;
  showScreen('menu');
}

/** The how-to screen: the rules and all eighteen categories. */
export function renderHowto() {
  const box = el('howto-cats');
  box.innerHTML = '';
  for (const name of CATEGORIES) {
    const chip = document.createElement('span');
    chip.textContent = name + ' (' + wordsIn(name).length + ')';
    box.appendChild(chip);
  }
  showScreen('howto');
}

/** The journey strip: six regions, the travelled ones lit, the current one gold. */
function renderJourney(run) {
  const strip = el('journey-strip');
  strip.innerHTML = '';
  REGIONS.forEach((name, i) => {
    const node = document.createElement('div');
    node.className = 'journey-node' + (i < run.level - 1 ? ' done' : i === run.level - 1 ? ' now' : '');
    node.textContent = (i + 1) + ' · ' + name;
    strip.appendChild(node);
  });
}

/** The chain panel: every played word with its points and its badges. */
function renderChain(run) {
  const list = el('chain-list');
  list.innerHTML = '';
  el('chain-count').textContent = run.chain.length + ' words';
  run.chain.forEach((link, i) => {
    const li = document.createElement('li');
    let badges = '';
    if (link.rhyme) badges += '<span class="tag-rhyme">RHYME ×3</span>';
    if (link.wild) badges += '<span class="tag-wild">WILD ×2</span>';
    li.innerHTML = '<span><span class="num">' + (i + 1) + '</span>' + link.word + badges + '</span><span class="pts">+' + link.points + '</span>';
    list.appendChild(li);
  });
  el('chain-longest').textContent = 'Longest word: ' + (run.longestWord || '—');
}

/** The clock bar and seconds, for per-word clocks and for Blitz's total. */
export function renderClock(run) {
  if (run.modeId === 'blitz') {
    el('clock-label').textContent = 'TOTAL TIME LEFT';
    const frac = Math.max(0, run.blitzLeft / (run.mode.total || 90));
    el('clock-fill').style.width = Math.round(frac * 100) + '%';
    el('clock-secs').textContent = Math.ceil(run.blitzLeft) + 's';
    return;
  }
  el('clock-label').textContent = 'TIME FOR THIS WORD';
  const frac = run.clockTotal ? Math.max(0, run.clockLeft / run.clockTotal) : 1;
  el('clock-fill').style.width = Math.round(frac * 100) + '%';
  el('clock-secs').textContent = run.clockTotal ? Math.ceil(run.clockLeft) + 's' : '—';
}

/** The full play screen from a run. */
export function renderPlay(run, stats) {
  renderJourney(run);
  renderChain(run);
  const letter = echoLetter(run);
  el('echo-letter').textContent = letter;
  el('echo-category').textContent = run.category + (isWildNext(run) ? ' · WILD WORD' : '');
  const pool = poolFor(run);
  el('echo-pool').textContent = pool.length + ' words for ' + letter + ' in ' + run.category + ' · ' + uniqueWords().toLocaleString('en-US') + ' in the lexicon';
  el('rhyme-hint').classList.toggle('hidden', !rhymeOnTable(run));
  const input = el('word-input');
  input.placeholder = 'Type a word from ' + run.category + ' starting with ' + letter + '…';
  const fb = el('feedback');
  fb.textContent = run.feedback || ('+' + 0 + ' points — next letter: ' + letter + '.');
  fb.classList.toggle('bad', !!run.feedbackBad);
  renderClock(run);
  el('hud-score-top').textContent = run.score;
  el('hud-level').textContent = run.level;
  el('hud-level-sub').textContent = (run.words % 5) + '/5 words to level ' + (run.level + 1) + ' · ' + run.region;
  el('hud-combo').textContent = '×' + comboMult(run.comboStreak).toFixed(1);
  el('hud-combo-sub').textContent = run.comboStreak + ' in a row';
  el('hud-streak').textContent = '🔥 ' + (stats.dayStreak ?? 0);
  el('hud-lives').textContent = hearts(run.lives);
  el('hud-words').textContent = run.words;
  const last = run.chain[run.chain.length - 1];
  el('hud-last').textContent = last ? last.word : '—';
  el('hud-last-sub').textContent = last ? '+' + last.points + ' points' : '+0 points';
  el('btn-hint').textContent = '💡 Hint (−25)';
  el('btn-reroll').textContent = '🎲 Reroll (' + run.rerollsLeft + ')';
  const towerBox = el('tower-box');
  towerBox.classList.toggle('hidden', run.modeId !== 'tower');
  if (run.modeId === 'tower') {
    el('hud-tower').textContent = 'Floor ' + run.floor + ' / ' + TOWER_TOP;
    const ladder = el('tower-ladder');
    ladder.innerHTML = '';
    for (let f = 1; f <= TOWER_TOP; f += 1) {
      const step = document.createElement('div');
      step.className = 'floor' + (f <= run.floor ? ' on' : '');
      ladder.appendChild(step);
    }
  }
  showScreen('play');
}

/** The end screen: final score, accuracy, best chain, rhymes, top floor, trophies. */
export function renderEnd(run, fresh) {
  const titles = {
    time: "TIME!",
    lives: 'OUT OF LIVES!',
    tower: 'TOWER CONQUERED!',
    fell: 'YOU FELL!',
    dry: 'THE CHAIN RAN DRY!',
    quit: 'CHAIN ENDED',
  };
  el('end-title').textContent = titles[run.reason] ?? 'GAME OVER';
  el('end-score').textContent = run.score;
  el('end-words').textContent = run.words;
  el('end-acc').textContent = accuracy(run) + '%';
  el('end-bestchain').textContent = run.bestChain;
  el('end-rhymes').textContent = run.rhymes;
  el('end-floor').textContent = run.modeId === 'tower' ? 'Floor ' + run.topFloor + ' / ' + TOWER_TOP : '—';
  el('end-achv').textContent = fresh.length > 0
    ? '🏆 New trophies: ' + fresh.map((t) => t.name).join(', ') + '.'
    : '🏆 No new trophies this game.';
  showScreen('end');
}
