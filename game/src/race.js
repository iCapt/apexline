// The race: state machine, laps, live positions, feats, collisions, boost pads,
// skid marks, commentator. Pure logic — no canvas, no DOM — so the probe can
// run a whole race in Node and the browser can render the same state.
//
// Phases: menu -> choice -> countdown -> race -> finish -> results.
// The countdown holds every car; GO starts the clock. Positions rank by
// progress (lap * length + s); finished cars rank by finish time.

import {
  BOOST_PADS, CARS, DIALOG, FEATS, LAPS, PHYSICS, SEED, STEP, TRACK_HALF, WEATHER,
} from './config.js';
import { createField, advance, pose, stepPlayer } from './car.js';
import { createAi, stepAi } from './ai.js';
import { createRandom } from './random.js';

export const PHASE_MENU = 'menu';
export const PHASE_CHOICE = 'choice';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACE = 'race';
export const PHASE_FINISH = 'finish';
export const PHASE_RESULTS = 'results';

const COUNTDOWN_SECS = 3.2;

function progressOf(car, length) {
  return car.lap * length + car.s;
}

export function createRace(track, seed = SEED, setupId = 'balanced', weatherId = null) {
  const random = createRandom(seed);
  const field = createField(track, setupId);
  const cars = field.cars;
  const player = cars.find((c) => c.isPlayer);
  const ais = cars.map((car, i) => createAi(car, i));
  const weather = weatherId
    ? WEATHER.find((w) => w.id === weatherId) ?? WEATHER[0]
    : WEATHER[seed % WEATHER.length];

  const state = {
    track, seed, setup: field.setup, weather,
    phase: PHASE_MENU,
    cars, player, ais,
    time: 0,
    countdown: COUNTDOWN_SECS,
    countdownShown: 3,
    ranks: new Map(),
    feats: new Map(FEATS.map((f) => [f.id, false])),
    featProgress: { overtakes: 0, boosts: 0, driftsBestLap: 0 },
    marks: [],          // skid marks: {x1,y1,x2,y2,life}
    sparks: [],         // bump sparks: {x,y,life}
    log: [],            // event log for the probe / play-test
    comment: '',
    commentTimer: 0,
    maxKmh: 0,
    playerRank: CARS.length,
    prevRank: CARS.length,
    finishWait: 0,
    results: null,
    menuMode: 'main',
    menuIndex: 0,
    choiceIndex: 0,
    markTimer: 0,
  };

  function log(type, detail) {
    state.log.push({ t: Number(state.time.toFixed(3)), type, detail });
  }

  function say(line) {
    state.comment = line;
    state.commentTimer = 3.5;
  }

  function rankCars() {
    const sorted = [...cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return progressOf(b, track.length) - progressOf(a, track.length);
    });
    state.ranks = new Map(sorted.map((c, i) => [c, i + 1]));
    return sorted;
  }

  function earn(featId) {
    if (!state.feats.get(featId)) {
      state.feats.set(featId, true);
      log('feat', featId);
    }
  }

  function checkPad(car, prevS) {
    for (const pad of track.pads) {
      const crossed = prevS < pad.s0 && car.s >= pad.s0 && car.s < pad.s1 + 60;
      if (crossed && car.padBoostTimer <= 0) {
        car.padBoostTimer = PHYSICS.padBoostSecs;
        if (car.isPlayer) {
          car.boosts += 1;
          log('pad', `boost pad at ${(pad.s0 / track.length).toFixed(2)}`);
        }
      }
    }
  }

  function checkBumps() {
    for (let i = 0; i < cars.length; i += 1) {
      for (let j = i + 1; j < cars.length; j += 1) {
        const a = cars[i];
        const b = cars[j];
        if (a.finished || b.finished) continue;
        const dp = progressOf(a, track.length) - progressOf(b, track.length);
        if (Math.abs(dp) > 26 || Math.abs(a.lat - b.lat) > 16) continue;
        if (state.time - (a.lastBump ?? -99) < 1.5 || state.time - (b.lastBump ?? -99) < 1.5) continue;
        a.lastBump = state.time;
        b.lastBump = state.time;
        a.speed *= 0.92;
        b.speed *= 0.92;
        const push = a.lat <= b.lat ? -5 : 5;
        a.lat = Math.max(-70, Math.min(70, a.lat + push));
        b.lat = Math.max(-70, Math.min(70, b.lat - push));
        a.bumps += 1;
        b.bumps += 1;
        const pa = pose(a, track);
        state.sparks.push({ x: pa.x, y: pa.y, life: 0.45 });
        if (a.isPlayer || b.isPlayer) log('bump', `P${state.ranks.get(player)} bump at ${state.time.toFixed(1)}s`);
      }
    }
  }

  function onLapCross(car) {
    const lapTime = state.time - car.lapStart;
    car.lapTimes.push(lapTime);
    car.lapStart = state.time;
    car.lap += 1;
    if (car.isPlayer) {
      // Rank at the exact crossing moment, not last tick's table.
      rankCars();
      if (car.lapClean) earn('cleanlap');
      if (car.driftsThisLap >= 3) earn('driftking');
      state.featProgress.driftsBestLap = Math.max(state.featProgress.driftsBestLap, car.driftsThisLap);
      car.driftsThisLap = 0;
      car.lapClean = true;
      if (car.lap === 1) {
        if (state.ranks.get(car) === 1) earn('pole');
        say(DIALOG.lap[0]);
      } else if (car.lap === 2) say(DIALOG.lap[1]);
      else if (car.lap === 3) say(DIALOG.lap[2]);
      log('lap', `lap ${car.lap} in ${lapTime.toFixed(2)}s, P${state.ranks.get(car)}`);
    }
    if (car.lap >= LAPS) {
      car.finished = true;
      car.finishTime = state.time;
      if (car.isPlayer) {
        earn('finisher');
        say(DIALOG.finish);
        log('finish', `P${state.ranks.get(car)} in ${state.time.toFixed(2)}s`);
      }
    }
  }

  function stepCar(car, ai, input, dt) {
    const prevS = car.s;
    const prevLap = car.lap;
    if (car.isPlayer) {
      const ev = stepPlayer(car, input, dt, track);
      if (ev === 1) say(DIALOG.drift);
      if (ev === 2) log('boost', 'drift boost fired');
    } else {
      stepPlayer(car, input, dt, track);
    }
    if (advance(car, dt, track)) onLapCross(car);
    checkPad(car, prevS);
    // Off-track: grass slows the car and voids the clean lap.
    const wasOff = car.offTrack;
    car.offTrack = Math.abs(car.lat) > TRACK_HALF + 6;
    if (car.offTrack) {
      car.offTrackTime += dt;
      if (car.isPlayer) {
        car.lapClean = false;
        if (!wasOff) log('offtrack', `P${state.ranks.get(car)} off at s=${car.s.toFixed(0)}`);
      }
    }
    // Skid marks while drifting.
    if (car.drifting) {
      state.markTimer += dt;
      if (state.markTimer > 0.06) {
        state.markTimer = 0;
        const p = pose(car, track);
        const back = 12;
        const bx = p.x - Math.cos(p.angle) * back;
        const by = p.y - Math.sin(p.angle) * back;
        const nx = -Math.sin(p.angle);
        const ny = Math.cos(p.angle);
        for (const side of [-7, 7]) {
          state.marks.push({
            x1: bx + nx * side, y1: by + ny * side,
            x2: bx + nx * side - Math.cos(p.angle) * 6,
            y2: by + ny * side - Math.sin(p.angle) * 6,
            life: 6,
          });
        }
        if (state.marks.length > 240) state.marks.splice(0, state.marks.length - 240);
      }
    }
    if (prevLap !== car.lap) return;
  }

  function updateFeatsLive() {
    const kmh = track.kmh(player.speed);
    if (kmh > state.maxKmh) state.maxKmh = kmh;
    if (state.maxKmh >= 200) earn('topspeed');
    if (player.boosts >= 3) earn('booster');
    if (state.featProgress.overtakes >= 5) earn('overtaker');
    if (player.wasLast && state.playerRank <= 3) earn('comeback');
  }

  function finishRace() {
    const sorted = rankCars();
    const bestLap = (car) => (car.lapTimes.length ? Math.min(...car.lapTimes) : Infinity);
    const playerBest = bestLap(player);
    const aiBest = Math.min(...cars.filter((c) => !c.isPlayer).map(bestLap));
    if (playerBest <= aiBest) earn('fastest');
    const rank = state.ranks.get(player);
    if (rank <= 3) earn('podium');
    const grade = rank === 1 ? 'S' : rank <= 3 ? 'A' : rank <= 6 ? 'B' : 'C';
    state.results = {
      rank, grade,
      time: player.finishTime,
      bestLap: playerBest,
      lapTimes: [...player.lapTimes],
      aiBest,
      feats: FEATS.map((f) => ({ ...f, earned: state.feats.get(f.id) })),
      seed: state.seed,
      weather: state.weather.name,
      setup: state.setup.name,
      sorted: sorted.map((c) => ({ name: c.spec.name, number: c.spec.number, color: c.spec.color, time: c.finishTime, bestLap: bestLap(c) })),
    };
    state.phase = PHASE_RESULTS;
    log('results', `P${rank} grade ${grade} best ${playerBest.toFixed(2)}s`);
  }

  function step(dt, input) {
    if (state.phase === PHASE_COUNTDOWN) {
      state.countdown -= dt;
      const shown = Math.ceil(state.countdown);
      if (shown !== state.countdownShown && shown > 0) {
        state.countdownShown = shown;
        log('countdown', String(shown));
      }
      if (state.countdown <= 0) {
        state.phase = PHASE_RACE;
        state.time = 0;
        for (const car of cars) car.lapStart = 0;
        say(DIALOG.lap[0]);
        log('go', 'green flag');
      }
      return;
    }
    if (state.phase !== PHASE_RACE && state.phase !== PHASE_FINISH) return;
    state.time += dt;
    if (state.commentTimer > 0) state.commentTimer -= dt;

    for (let i = 0; i < cars.length; i += 1) {
      const car = cars[i];
      if (car.finished) continue;
      const aiInput = car.isPlayer ? input : stepAi(state.ais[i], state, dt, track);
      stepCar(car, state.ais[i], aiInput, dt);
    }
    checkBumps();
    rankCars();

    // Player rank movement = overtakes; last place flags the comeback.
    const rank = state.ranks.get(player);
    if (rank < state.prevRank) {
      const gained = state.prevRank - rank;
      state.featProgress.overtakes += gained;
      if (state.time > 2) say(DIALOG.overtake);
      log('overtake', `P${state.prevRank} -> P${rank}`);
    }
    if (rank === CARS.length) player.wasLast = true;
    state.prevRank = rank;
    state.playerRank = rank;
    updateFeatsLive();

    // Fade marks and sparks.
    for (const m of state.marks) m.life -= dt;
    state.marks = state.marks.filter((m) => m.life > 0);
    for (const s of state.sparks) s.life -= dt;
    state.sparks = state.sparks.filter((s) => s.life > 0);

    if (state.phase === PHASE_RACE && player.finished) {
      state.phase = PHASE_FINISH;
      state.finishWait = 0;
    }
    if (state.phase === PHASE_FINISH) {
      state.finishWait += dt;
      const allDone = cars.every((c) => c.finished);
      if (allDone || state.finishWait > 20) finishRace();
    }
  }

  function startRace() {
    for (const car of cars) {
      car.speed = 0;
      car.lap = 0;
      car.finished = false;
      car.finishTime = 0;
      car.lapTimes = [];
      car.lapStart = 0;
      car.drift = 0;
      car.boostTimer = 0;
      car.padBoostTimer = 0;
      car.offTrackTime = 0;
      car.bumps = 0;
      car.overtakes = 0;
      car.driftsThisLap = 0;
      car.boosts = 0;
      car.lapClean = true;
      car.wasLast = false;
    }
    state.marks = [];
    state.sparks = [];
    state.log = [];
    state.feats = new Map(FEATS.map((f) => [f.id, false]));
    state.featProgress = { overtakes: 0, boosts: 0, driftsBestLap: 0 };
    state.time = 0;
    state.maxKmh = 0;
    state.playerRank = CARS.length;
    state.prevRank = CARS.length;
    state.phase = PHASE_COUNTDOWN;
    state.countdown = COUNTDOWN_SECS;
    state.countdownShown = 3;
    state.results = null;
    log('race-start', `seed ${seed} setup ${state.setup.name} weather ${state.weather.name}`);
  }

  rankCars();
  return { state, step, startRace, rankCars, say, log };
}
