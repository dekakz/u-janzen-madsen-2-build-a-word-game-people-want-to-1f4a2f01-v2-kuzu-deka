// Boot: start Word Echo II — stage a screenshot scene, or run the live game.
import { createRun, playWord, hint, reroll, tick } from './engine.js';
import { renderMenu, renderHowto, renderPlay, renderEnd, renderClock, showScreen } from './render.js';
import { stageShot } from './staging.js';
import { MODES, dailySeedText } from './modes.js';
import { CATEGORIES, wordsFor, hashSeed, mulberry32, pickRandom } from './lexicon.js';
import { loadStats, saveStats, recordRun, evaluate } from './achievements.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = params.get('seed') ?? '1';
let stats = loadStats();
let run = null;
let timer = null;

function el(id) {
  return document.getElementById(id);
}

/** The daily puzzle: same category and start letter for everyone, from the date. */
function dailySetup() {
  const text = dailySeedText(new Date());
  const rng = mulberry32(hashSeed(text));
  const category = CATEGORIES[Math.floor(rng() * CATEGORIES.length)];
  const roomy = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter((L) => wordsFor(category, L).length >= 5);
  const startLetter = pickRandom(roomy.length > 0 ? roomy : ['A'], rng);
  return { category, startLetter, seed: text };
}

function startRun(modeId) {
  stopTimer();
  run = modeId === 'daily'
    ? createRun('daily', dailySetup())
    : createRun(modeId, { seed: String(Date.now()) });
  el('word-input').value = '';
  renderPlay(run, stats);
  el('word-input').focus();
  timer = setInterval(() => {
    if (!run || run.over) return;
    tick(run, 0.1);
    if (run.over) return finishRun();
    renderClock(run);
  }, 100);
}

function stopTimer() {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
}

/** A run ended: fold it into stats, hand out trophies, show the end screen. */
function finishRun() {
  stopTimer();
  const today = new Date().toISOString().slice(0, 10);
  const fresh = evaluate(run, stats);
  recordRun(run, stats, today);
  for (const t of fresh) stats.trophies[t.id] = true;
  saveStats(stats);
  renderEnd(run, fresh);
}

function wire() {
  el('btn-howto').addEventListener('click', () => renderHowto());
  el('btn-back-menu').addEventListener('click', () => renderMenu(stats, startRun));
  el('btn-quick').addEventListener('click', () => startRun('classic'));
  el('btn-menu').addEventListener('click', () => renderMenu(stats, startRun));
  el('btn-again').addEventListener('click', () => startRun(run ? run.modeId : 'classic'));
  el('play-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!run || run.over) return;
    const input = el('word-input');
    playWord(run, input.value);
    input.value = '';
    if (run.over) return finishRun();
    renderPlay(run, stats);
    input.focus();
  });
  el('btn-hint').addEventListener('click', () => {
    if (!run || run.over) return;
    const word = hint(run);
    if (word) el('word-input').value = word;
    renderPlay(run, stats);
    el('word-input').focus();
  });
  el('btn-reroll').addEventListener('click', () => {
    if (!run || run.over) return;
    reroll(run);
    renderPlay(run, stats);
    el('word-input').focus();
  });
  el('btn-quit').addEventListener('click', () => {
    if (!run || run.over) return;
    stopTimer();
    run.over = true;
    run.reason = 'quit';
    finishRun();
  });
  document.addEventListener('keydown', (ev) => {
    if (!run || run.over) return;
    if (document.getElementById('screen-play').classList.contains('hidden')) return;
    if (ev.key === 'h' || ev.key === 'H') {
      const word = hint(run);
      if (word) el('word-input').value = word;
      renderPlay(run, stats);
    }
    if (ev.key === 'r' || ev.key === 'R') {
      reroll(run);
      renderPlay(run, stats);
    }
  });
}

if (shot) {
  // A staged screenshot: no timers, no stats, just the frame.
  const staged = stageShot(shot, seed);
  wire();
  if (staged.screen === 'howto') renderHowto();
  else if (staged.screen === 'end') renderEnd(staged.run, []);
  else renderPlay(staged.run, stats);
  showScreen(staged.screen);
} else {
  wire();
  renderMenu(stats, startRun);
}
