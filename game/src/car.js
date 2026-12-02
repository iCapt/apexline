// Cars: state and physics, no drawing. Every car — player or AI — is the same
// shape: arc distance s along the loop, lateral offset lat, speed, heading.
// The player steers across the track and drifts; the renderer reads the same
// fields. A car is plain data, so the probe can drive a whole race in Node.

import { CAR, CARS, PHYSICS, SETUPS } from './config.js';

/** Top speed in px/s for a car spec at a given setup and track scale. */
export function topSpeedPx(track, kmh) {
  return track.pxPerSec(kmh);
}

/** Create the field: one car per table row, gridded behind the start line. */
export function createField(track, setupId) {
  const setup = SETUPS.find((s) => s.id === setupId) ?? SETUPS[2];
  const cars = CARS.map((spec, i) => {
    const isPlayer = spec.player === true;
    // Grid: fastest AI at the front, player last (P10) — the COMEBACK start.
    // AI grid order follows skill; the player starts behind them all.
    const gridSlot = isPlayer ? CARS.length - 1 : orderIndex(i);
    return {
      spec, isPlayer,
      s: -18 - gridSlot * 24,
      lat: gridSlot % 2 === 0 ? -20 : 20,
      speed: 0,
      angle: 0,
      lap: 0,
      finished: false,
      finishTime: 0,
      lapTimes: [],
      lapStart: 0,
      topKmh: isPlayer ? setup.topKmh : 155 + spec.skill * 45,
      grip: isPlayer ? setup.grip : 1,
      drift: 0,          // drift meter 0..1
      drifting: false,
      driftAngle: 0,
      boostTimer: 0,
      padBoostTimer: 0,
      offTrack: false,
      offTrackTime: 0,
      bumps: 0,
      overtakes: 0,
      driftsThisLap: 0,
      boosts: 0,
      lastLapClean: true,
      lapClean: true,
      wasLast: false,
      finishedLaps: 0,
    };
  });
  // Grid order for AI: sort by skill descending, assign slots 0..8.
  function orderIndex(i) {
    const ai = CARS.map((c, j) => ({ c, j })).filter((o) => !o.c.player)
      .sort((a, b) => b.c.skill - a.c.skill);
    return ai.findIndex((o) => o.j === i);
  }
  return { cars, setup };
}

/**
 * One physics step for the PLAYER car. input: { accel, brake, steer, drift }
 * (steer -1..1). Returns event flags for the race: DRIFT_START, BOOST, PAD.
 */
export function stepPlayer(car, input, dt, track) {
  const top = topSpeedPx(track, car.topKmh) * (car.boostTimer > 0 ? PHYSICS.driftBoost : 1)
    * (car.padBoostTimer > 0 ? PHYSICS.padBoost : 1)
    * (car.offTrack ? PHYSICS.grassFactor : 1);
  if (input.accel) car.speed += PHYSICS.accel * car.grip * dt;
  if (input.brake) car.speed -= PHYSICS.brake * dt;
  car.speed -= car.speed * PHYSICS.drag * dt;
  if (!input.accel && !input.brake) car.speed -= car.speed * 0.12 * dt;
  car.speed = Math.max(0, Math.min(top, car.speed));
  if (car.boostTimer > 0) car.boostTimer -= dt;
  if (car.padBoostTimer > 0) car.padBoostTimer -= dt;

  // Steering moves the car across the track; faster steering while drifting.
  const steerPower = PHYSICS.steerRate * (car.drifting ? 1.6 : 1) * Math.min(1, car.speed / 30 + 0.25);
  car.lat += input.steer * steerPower * dt;
  // Cornering too fast pushes the car wide — off the racing line, toward the
  // grass. Drifting holds the slide: a drifted car keeps its line at speeds
  // that would push a gripping car off the track. That is what the drift is for.
  const cornerLimit = track.cornerSpeed(car.s, PHYSICS.latAccel * car.grip);
  if (car.speed > cornerLimit) {
    const excess = car.speed - cornerLimit;
    // Too fast for the corner: the car slides OUTSIDE (away from the turn),
    // -sign(k). Drifting holds the slide.
    const slide = -Math.sign(track.curvature(car.s)) || 1;
    car.lat += slide * excess * 0.9 * dt * (car.drifting ? 0.25 : 1);
  }
  car.lat = Math.max(-70, Math.min(70, car.lat));

  // Drift: hold SPACE + steer through a corner. The meter fills; releasing with
  // a half-full meter fires the boost. Skid marks are recorded by the race.
  const wasDrifting = car.drifting;
  car.drifting = Boolean(input.drift && input.steer !== 0 && car.speed > 25);
  if (car.drifting) {
    car.drift = Math.min(1, car.drift + PHYSICS.driftFill * dt);
    car.driftAngle += (input.steer * 0.55 - car.driftAngle) * Math.min(1, dt * 6);
  } else {
    car.driftAngle *= Math.max(0, 1 - dt * 8);
    if (wasDrifting && car.drift >= 0.5) {
      car.boostTimer = PHYSICS.driftBoostSecs;
      car.drift = 0;
      car.boosts += 1;
      car.driftsThisLap += 1;
      return 2; // BOOST
    }
    if (wasDrifting) car.driftsThisLap += 1;
    car.drift = Math.max(0, car.drift - dt * 2);
  }
  if (car.drifting && !wasDrifting) return 1; // DRIFT_START
  return 0;
}

/** Advance a car along the loop by its speed; returns true when it crosses the line. */
export function advance(car, dt, track) {
  car.s += car.speed * dt;
  if (car.s >= track.length) {
    car.s -= track.length;
    return true;
  }
  return false;
}

/** World position + visual heading for a car (drift angle included). */
export function pose(car, track) {
  const p = track.carAt(car.s, car.lat);
  return { x: p.x, y: p.y, angle: p.angle + car.driftAngle };
}

export { CAR };
