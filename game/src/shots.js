// The screenshot scenes behind ?shot=cover|menu|choice|end. Each one plays the
// real rules forward from a fresh race for a fixed script, steered by an
// autopilot that reads the same curvature table the AI uses, so the frame is
// what a real race looks like and the same seed always gives the same frame.
// Pure logic — no canvas, no DOM — so the probe can run it in plain Node.
//
// cover: lap 2, mid-pack P4, mid-drift — the money shot. The cover pilot
// holds P4 (lifts when ahead, pushes when behind) and drifts through a
// corner until the meter reads 82%, with the skid marks it laid down.
// menu:  the title screen over the gridded field (no race started).
// choice: the setup screen with NITRO highlighted.
// end:   a full autopilot race to the results screen (all 10 feats earned).

import { PHYSICS, STEP } from './config.js';
import { topSpeedPx } from './car.js';
import { PHASE_CHOICE, PHASE_MENU, PHASE_RESULTS } from './race.js';

const COVER_TARGET_RANK = 4;
const END_LIMIT_SECONDS = 600;

/**
 * The autopilot: one function, two jobs. In 'push' mode it drives flat out
 * (the end scene); in 'hold' mode it modulates speed to sit on a target rank
 * (the cover scene). It steers toward the racing line, brakes for corners
 * from the curvature table, steps aside to pass, and drifts the tight
 * corners — the same inputs a player would give.
 */
export function autopilotInput(race, dt, track, mode) {
  const state = race.state;
  const car = state.player;
  const top = topSpeedPx(track, car.topKmh)
    * (car.boostTimer > 0 ? PHYSICS.driftBoost : 1)
    * (car.padBoostTimer > 0 ? PHYSICS.padBoost : 1);
  // Corner limit ahead: the slowest corner inside the look-ahead window.
  let limit = Infinity;
  for (let d = 0; d < 130; d += 25) {
    const v = track.cornerSpeed(car.s + d, PHYSICS.latAccel * car.grip);
    if (v < limit) limit = v;
  }
  let target = Math.min(top, limit);
  if (mode === 'hold') {
    const rank = state.ranks.get(car) ?? 10;
    if (rank === 1) target *= 0.60;
    else if (rank === 2) target *= 0.72;
    else if (rank < COVER_TARGET_RANK) target *= 0.85;
    else if (rank > COVER_TARGET_RANK) target *= 1.05;
  }
  const input = { accel: false, brake: false, steer: 0, drift: false };
  if (car.speed < target) input.accel = true;
  else if (car.speed > target + 4) input.brake = true;

  // Overtake: step to the open side of a slower car ahead.
  let ahead = null;
  let aheadGap = Infinity;
  for (const other of state.cars) {
    if (other === car || other.finished) continue;
    let gap = other.s - car.s;
    if (gap < 0) gap += track.length;
    if (gap < aheadGap && Math.abs(other.lat - car.lat) < 26) {
      aheadGap = gap;
      ahead = other;
    }
  }
  let line = track.racingLine(car.s + 30);
  if (ahead && aheadGap < 150 && ahead.speed < car.speed + 8) {
    line = ahead.lat > 0 ? -34 : 34;
  }
  const diff = line - car.lat;
  input.steer = Math.max(-1, Math.min(1, diff / 14));

  // Drift the tight corners: hold SPACE and aim deeper inside the corner
  // (not hard lock — that runs the car off the track). The slide is held,
  // the meter fills, the exit fires the boost.
  const k = track.curvature(car.s + 40);
  if (Math.abs(k) > 0.04 && car.speed > 42) {
    input.drift = true;
    const insideLine = track.racingLine(car.s + 30) + Math.sign(k) * 25;
    input.steer = Math.max(-1, Math.min(1, (Math.max(-40, Math.min(40, insideLine)) - car.lat) / 10));
  }
  return input;
}

/** Step the race with the autopilot until `stop(state)` is true or time runs out. */
function driveUntil(race, track, mode, stop, limitSeconds) {
  const state = race.state;
  let steps = 0;
  const maxSteps = Math.floor(limitSeconds / STEP);
  while (steps < maxSteps && !stop(state)) {
    race.step(STEP, autopilotInput(race, STEP, track, mode));
    steps += 1;
  }
  return { steps, stopped: stop(state) };
}

function stageCover(race, track) {
  race.startRace();
  // Lap 1 flat out, then hold P4 through lap 2…
  driveUntil(race, track, 'push', (s) => s.player.lap >= 1, 120);
  driveUntil(race, track, 'hold', (s) => {
    const rank = s.ranks.get(s.player) ?? 9;
    // player.lap is 0-based: lap 1 is the second lap (LAP 2/3 on the HUD).
    return s.player.lap >= 1 && rank >= 3 && rank <= 5;
  }, 90);
  // …then wait for a corner approach, and drift it until the meter reads
  // 82%, with the skid marks laid down behind the car.
  const car = race.state.player;
  const cornerAhead = () => {
    let m = 0;
    for (let d = 0; d <= 120; d += 15) m = Math.max(m, Math.abs(track.curvature(car.s + d)));
    return m;
  };
  let guard = 0;
  while (cornerAhead() < 0.03 && guard < 600) {
    race.step(STEP, autopilotInput(race, STEP, track, 'hold'));
    guard += 1;
  }
  guard = 0;
  while (car.drift < 0.82 && guard < 200) {
    const input = autopilotInput(race, STEP, track, 'hold');
    input.drift = true;
    const k = track.curvature(car.s + 40);
    const insideLine = track.racingLine(car.s + 30) + Math.sign(k) * 25;
    input.steer = Math.max(-1, Math.min(1, (Math.max(-40, Math.min(40, insideLine)) - car.lat) / 10));
    input.accel = true;
    race.step(STEP, input);
    guard += 1;
  }
  return { screen: 'race' };
}

function stageEnd(race, track) {
  race.startRace();
  driveUntil(race, track, 'push', (s) => s.phase === PHASE_RESULTS, END_LIMIT_SECONDS);
  return { screen: 'results' };
}

/**
 * Set `race` to the named scene (cover, menu, choice or end; anything else
 * is menu) and return the screen to draw over it.
 */
export function stageShot(name, race, track) {
  if (name === 'cover') return stageCover(race, track);
  if (name === 'end') return stageEnd(race, track);
  if (name === 'choice') {
    race.state.phase = PHASE_CHOICE;
    race.state.choiceIndex = 0;
    return { screen: 'choice' };
  }
  race.state.phase = PHASE_MENU;
  return { screen: 'menu' };
}
