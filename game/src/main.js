// Boot and the one loop: input is read every frame, the race advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between six screens: menu,
// setup choice, countdown, race, finish-wait and results, plus pause.
//
// ?seed=N fixes the race (AI spread, weather, grid). ?shot=cover|menu|choice|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, SEED, SETUPS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createTrack } from './track.js';
import { createRace, PHASE_CHOICE, PHASE_COUNTDOWN, PHASE_FINISH, PHASE_MENU, PHASE_RACE, PHASE_RESULTS } from './race.js';
import { ACTION_CONFIRM, ACTION_DOWN, ACTION_LEFT, ACTION_ONE, ACTION_PAUSE, ACTION_RIGHT, ACTION_THREE, ACTION_TWO, ACTION_UP, createInput } from './input.js';
import { createRenderer, SCREEN_CHOICE, SCREEN_COUNTDOWN, SCREEN_FINISH, SCREEN_MENU, SCREEN_PAUSED, SCREEN_RACE, SCREEN_RESULTS } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : SEED;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const track = createTrack();
const race = createRace(track, seed, 'balanced');
const renderer = createRenderer(canvas);
const audio = createAudio();

function screenForPhase(phase) {
  if (phase === PHASE_MENU) return SCREEN_MENU;
  if (phase === PHASE_CHOICE) return SCREEN_CHOICE;
  if (phase === PHASE_COUNTDOWN) return SCREEN_COUNTDOWN;
  if (phase === PHASE_FINISH) return SCREEN_FINISH;
  if (phase === PHASE_RESULTS) return SCREEN_RESULTS;
  return SCREEN_RACE;
}

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, race, track);
  let painted = 0;
  function paint() {
    renderer.draw(race.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_MENU;
  let paused = false;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function toChoice() {
    race.state.phase = PHASE_CHOICE;
    screen = SCREEN_CHOICE;
    announce('Choose your setup. Nitro, Grip or Balanced.');
  }

  function beginRace() {
    const setup = SETUPS[race.state.choiceIndex];
    race.state.setup = setup;
    // Rebuild the field with the chosen setup's tuning.
    const fresh = createRace(track, race.state.seed, setup.id, race.state.weather.id);
    Object.assign(race.state, fresh.state);
    race.state.phase = PHASE_COUNTDOWN;
    race.startRace();
    screen = SCREEN_COUNTDOWN;
    announce(`Racing. Setup ${setup.name}. Finish top 3 to win.`);
  }

  function showResults() {
    screen = SCREEN_RESULTS;
    const r = race.state.results;
    if (r) {
      audio.finish();
      saveBest(`${r.rank} / ${r.grade} / ${r.bestLap.toFixed(2)}s`);
      announce(`Race over. Finished ${r.rank}. Grade ${r.grade}.`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (click) audio.unlock();
    const s = race.state;

    if (screen === SCREEN_MENU) {
      if (actions & ACTION_UP) { s.menuIndex = (s.menuIndex + 2) % 3; audio.click(); }
      if (actions & ACTION_DOWN) { s.menuIndex = (s.menuIndex + 1) % 3; audio.click(); }
      if (actions & ACTION_CONFIRM && s.menuMode === 'main') {
        audio.click();
        if (s.menuIndex === 0) toChoice();
        else if (s.menuIndex === 1) s.menuMode = 'howto';
        else s.menuMode = 'feats';
      } else if (actions & ACTION_CONFIRM) {
        s.menuMode = 'main';
        audio.click();
      }
      if (click) {
        const p = renderer.toLogical(click.x, click.y);
        if (s.menuMode === 'main' && p.x > 78 && p.x < 378 && p.y > 184 && p.y < 332) {
          s.menuIndex = Math.min(2, Math.floor((p.y - 184) / 48));
          if (s.menuIndex === 0) toChoice();
          else if (s.menuIndex === 1) s.menuMode = 'howto';
          else s.menuMode = 'feats';
        } else if (s.menuMode !== 'main') s.menuMode = 'main';
      }
      return;
    }

    if (screen === SCREEN_CHOICE) {
      if (actions & ACTION_LEFT) { s.choiceIndex = (s.choiceIndex + 2) % 3; audio.click(); }
      if (actions & ACTION_RIGHT) { s.choiceIndex = (s.choiceIndex + 1) % 3; audio.click(); }
      if (actions & ACTION_ONE) s.choiceIndex = 0;
      if (actions & ACTION_TWO) s.choiceIndex = 1;
      if (actions & ACTION_THREE) s.choiceIndex = 2;
      if (click) {
        const p = renderer.toLogical(click.x, click.y);
        const cardW = 360;
        const gap = 32;
        const x0 = (1280 - (3 * cardW + 2 * gap)) / 2;
        for (let i = 0; i < 3; i += 1) {
          if (p.x > x0 + i * (cardW + gap) && p.x < x0 + i * (cardW + gap) + cardW && p.y > 160 && p.y < 540) {
            s.choiceIndex = i;
            audio.click();
          }
        }
      }
      if (actions & ACTION_CONFIRM) beginRace();
      return;
    }

    if (screen === SCREEN_RESULTS) {
      if (actions & ACTION_CONFIRM) {
        // PLAY AGAIN with a fresh seed.
        const fresh = createRace(track, (Math.random() * 4294967296) | 0, 'balanced');
        Object.assign(race.state, fresh.state);
        race.state.phase = PHASE_MENU;
        screen = SCREEN_MENU;
        announce('APEXLINE. Press Space or click to race.');
      }
      return;
    }

    // Race screens: pause, and the finish-wait skip.
    if (actions & ACTION_PAUSE && (screen === SCREEN_RACE || screen === SCREEN_COUNTDOWN)) {
      paused = true;
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      paused = false;
      screen = screenForPhase(race.state.phase);
      announce('Playing.');
    }
    if (screen === SCREEN_FINISH && actions & ACTION_CONFIRM) {
      // Skip the wait: place the field by progress and show results now.
      race.state.finishWait = 99;
    }
  }

  function step() {
    const phase = race.state.phase;
    if (phase === PHASE_MENU || phase === PHASE_CHOICE || phase === PHASE_RESULTS) return;
    if (paused) return;
    race.step(STEP, input.drive());
    if (phase === PHASE_COUNTDOWN && race.state.phase === PHASE_RACE) {
      screen = SCREEN_RACE;
      audio.count(true);
    } else if (race.state.phase === PHASE_FINISH) {
      screen = SCREEN_FINISH;
    } else if (race.state.phase === PHASE_RESULTS) {
      showResults();
    } else if (race.state.phase === PHASE_COUNTDOWN) {
      screen = SCREEN_COUNTDOWN;
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    while (accumulator >= STEP) {
      step();
      accumulator -= STEP;
      if (paused) break;
    }
    if (!paused) renderer.draw(race.state, screen);
    else renderer.draw(race.state, SCREEN_PAUSED);
  }

  // Leaving the tab pauses a running race rather than letting cars run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (screen === SCREEN_RACE || screen === SCREEN_COUNTDOWN)) {
      paused = true;
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('APEXLINE. Press Space or click to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
