// AI drivers: each opponent follows the racing line, brakes for corners from
// the track's curvature table, and holds its skill top speed on the straights.
// No rubber-banding — the spread comes from the car table. An AI lifts off
// when it catches the car ahead instead of driving through it, and steps
// aside to overtake when a gap opens. Pure logic, no DOM.

import { AI, PHYSICS } from './config.js';
import { topSpeedPx } from './car.js';

/** Per-car AI memory, created once per race. */
export function createAi(car, index) {
  return { car, index, latTarget: 0, overtakeTimer: 0, overtakeSide: 0 };
}

/** Speed limit ahead: the slowest corner within the look-ahead window. */
function speedAhead(track, car, latAccel) {
  let limit = Infinity;
  for (let d = 0; d < AI.lookAhead; d += 25) {
    const v = track.cornerSpeed(car.s + d, latAccel);
    if (v < limit) limit = v;
  }
  return limit;
}

/**
 * One AI step. Returns the same input shape the player uses
 * ({ accel, brake, steer, drift }) so the race can drive every car alike.
 */
export function stepAi(ai, race, dt, track) {
  const car = ai.car;
  const lapFactor = car.lap === 0 ? AI.lap1Factor : 1;
  const cruise = topSpeedPx(track, car.topKmh) * lapFactor;
  const limit = Math.min(cruise, speedAhead(track, car, PHYSICS.latAccel * car.grip));
  const input = { accel: false, brake: false, steer: 0, drift: false };

  // Do not rear-end the car ahead: lift when close behind on the same line.
  let ahead = null;
  let aheadGap = Infinity;
  for (const other of race.cars) {
    if (other === car || other.finished) continue;
    let gap = other.s - car.s;
    if (gap < 0) gap += track.length;
    if (gap < aheadGap && Math.abs(other.lat - car.lat) < 26) {
      aheadGap = gap;
      ahead = other;
    }
  }
  let target = limit;
  if (ahead && aheadGap < 46) target = Math.min(target, ahead.speed * 0.96);

  if (car.speed < target) input.accel = true;
  else if (car.speed > target + 4) input.brake = true;

  // Racing line with a per-car offset; step aside to pass a slower car ahead
  // and HOLD the offset until past — a one-tick twitch never gets alongside.
  let line = track.racingLine(car.s) + (ai.index % 3 - 1) * AI.lineOffset;
  if (ahead && aheadGap < 70 && ahead.speed < car.speed + 6 && ai.overtakeTimer <= 0) {
    ai.overtakeSide = ahead.lat > 0 ? -30 : 30;
    ai.overtakeTimer = 1.6;
  }
  if (ai.overtakeTimer > 0) {
    line = ai.overtakeSide;
    ai.overtakeTimer -= dt;
  }
  ai.latTarget = line;
  const diff = line - car.lat;
  input.steer = Math.max(-1, Math.min(1, diff / 18));

  // AI drift: a touch of slide through the tightest corners, for the marks.
  const k = Math.abs(track.curvature(car.s));
  input.drift = k > 0.04 && car.speed > 40 && Math.abs(input.steer) > 0.5;
  return input;
}
