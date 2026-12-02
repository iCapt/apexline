// D3 feasibility probe (in-engine, numeric pass/fail) + P4 breadth count check.
// Runs the real race code in plain Node — no browser, no canvas.
//   node tools/probe.mjs
// Exit 0 when every probe passes; prints one PASS/FAIL line per probe plus a
// JSON summary at tools/probe-result.json.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { CARS, CORNERS, FEATS, SEED, STEP, WEATHER } from '../game/src/config.js';
import { createTrack } from '../game/src/track.js';
import { createRace, PHASE_RESULTS } from '../game/src/race.js';
import { autopilotInput, stageShot } from '../game/src/shots.js';

const here = dirname(fileURLToPath(import.meta.url));
const results = { seed: SEED, probes: {}, feats: {}, determinism: null, cover: null, setups: {} };
let failures = 0;

function check(name, pass, detail) {
  results.probes[name] = { pass, detail };
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name} — ${detail}`);
  if (!pass) failures += 1;
}

// --- P1: the circuit is a closed loop with >=8 corners ----------------------
const track = createTrack();
const cornerOnTrack = track.corners.every((c) => {
  const p = track.pointAt(c.s);
  const target = track.samples[c.sample];
  return Math.hypot(p.x - target[0], p.y - target[1]) < 2;
});
check(
  'P1 track',
  track.closureGap <= 15 && track.corners.length >= 8 && cornerOnTrack,
  `length=${track.length.toFixed(0)}px closureGap=${track.closureGap.toFixed(1)}px ` +
  `corners=${track.corners.length} (${track.corners.map((c) => c.name).join(', ')}) onTrack=${cornerOnTrack}`,
);

// --- P4: breadth floors, enumerated from the tables --------------------------
const distinctColors = new Set(CARS.map((c) => c.color)).size;
const distinctNames = new Set(CARS.map((c) => c.name)).size;
const weatherPalettes = new Set(WEATHER.map((w) => `${w.sky}|${w.grass}|${w.asphalt}`)).size;
check(
  'P4 breadth',
  CARS.length >= 10 && distinctColors >= 10 && distinctNames >= 10
    && CORNERS.length >= 8 && FEATS.length >= 10 && WEATHER.length >= 3 && weatherPalettes >= 3,
  `cars=${CARS.length} (colors ${distinctColors}, names ${distinctNames}) ` +
  `corners=${CORNERS.length} feats=${FEATS.length} weather=${WEATHER.length} (palettes ${weatherPalettes})`,
);

// Judge-visible counting frames exist in the renderer (static presence check).
const renderSrc = readFileSync(join(here, '../game/src/render.js'), 'utf8');
const frames = {
  roster: renderSrc.includes('THE FIELD — 10 CARS'),
  mapCorners: renderSrc.includes('track.corners') && renderSrc.includes('corner.name'),
  featsRow: renderSrc.includes('r.feats.forEach'),
  footerStrip: renderSrc.includes('9 CORNERS'),
};
check(
  'P4 counting frames',
  Object.values(frames).every(Boolean),
  `roster=${frames.roster} mapCorners=${frames.mapCorners} featsRow=${frames.featsRow} footerStrip=${frames.footerStrip}`,
);

// --- Full autopilot race: P2 laps, P3 AI, feats, determinism ----------------
function runRace() {
  const race = createRace(track, SEED, 'balanced');
  race.startRace();
  const aiLap1 = {};
  let aiLap1DoneAt = null;
  let steps = 0;
  const maxSteps = Math.floor(600 / STEP);
  while (steps < maxSteps && race.state.phase !== PHASE_RESULTS) {
    race.step(STEP, autopilotInput(race, STEP, track, 'push'));
    steps += 1;
    if (aiLap1DoneAt === null) {
      for (const car of race.state.cars) {
        if (!car.isPlayer && car.lapTimes.length > 0 && !(car.spec.name in aiLap1)) {
          aiLap1[car.spec.name] = {
            lap1: car.lapTimes[0],
            offTrackSecs: Number(car.offTrackTime.toFixed(2)),
          };
        }
      }
      if (Object.keys(aiLap1).length === 9) aiLap1DoneAt = race.state.time;
    }
  }
  return { race, aiLap1, aiLap1DoneAt, steps };
}

const run1 = runRace();
const s1 = run1.race.state;
check(
  'P2 laps',
  s1.phase === PHASE_RESULTS && s1.player.lap >= 3 && s1.player.lapTimes.length === 3,
  `phase=${s1.phase} playerLaps=${s1.player.lap} lapTimes=[${s1.player.lapTimes.map((t) => t.toFixed(1)).join(', ')}] ` +
  `raceTime=${s1.time.toFixed(1)}s steps=${run1.steps}`,
);

const aiOk = Object.keys(run1.aiLap1).length === 9
  && Object.values(run1.aiLap1).every((a) => a.lap1 < 90 && a.offTrackSecs <= 2);
check(
  'P3 AI lap',
  aiOk,
  `aiFinishedLap1=${Object.keys(run1.aiLap1).length}/9 at ${run1.aiLap1DoneAt?.toFixed(1)}s; ` +
  Object.entries(run1.aiLap1).map(([n, a]) => `${n} ${a.lap1.toFixed(1)}s off${a.offTrackSecs}s`).join(', '),
);

// Feats earned by the autopilot in one run.
const earned = [...s1.feats.entries()].filter(([, v]) => v).map(([k]) => k);
results.feats = { earned, total: FEATS.length };
check(
  'feats all earned',
  earned.length === FEATS.length,
  `earned ${earned.length}/${FEATS.length}: ${earned.join(', ') || 'none'}; ` +
  `missing: ${FEATS.map((f) => f.id).filter((id) => !earned.includes(id)).join(', ') || 'none'}`,
);
console.log(`      result: P${s1.results.rank} grade ${s1.results.grade} best ${s1.results.bestLap.toFixed(2)}s ` +
  `maxKmh ${s1.maxKmh.toFixed(0)} overtakes ${s1.featProgress.overtakes} boosts ${s1.player.boosts} ` +
  `driftsBestLap ${s1.featProgress.driftsBestLap}`);

// Determinism: a second run with the same seed must be identical.
const run2 = runRace();
const s2 = run2.race.state;
const det = s1.player.lapTimes.map((t, i) => Math.abs(t - s2.player.lapTimes[i]) < 1e-9).every(Boolean)
  && s1.results.rank === s2.results.rank
  && JSON.stringify([...s1.feats.entries()]) === JSON.stringify([...s2.feats.entries()]);
results.determinism = det;
check('determinism', det, `lapTimes identical=${s1.player.lapTimes.map((t) => t.toFixed(3)).join(',')} rank ${s1.results.rank} vs ${s2.results.rank}`);

// --- Cover staging: lap 2, mid-pack, mid-drift -------------------------------
const coverRace = createRace(track, SEED, 'balanced');
const coverScene = stageShot('cover', coverRace, track);
const cs = coverRace.state;
results.cover = {
  screen: coverScene.screen,
  lap: cs.player.lap + 1,
  rank: cs.ranks.get(cs.player),
  drift: Number(cs.player.drift.toFixed(2)),
  kmh: Math.round(track.kmh(cs.player.speed)),
  marks: cs.marks.length,
  carsVisible: cs.cars.length,
};
check(
  'cover staging',
  coverScene.screen === 'race' && cs.player.lap + 1 === 2
    && (cs.ranks.get(cs.player) ?? 99) >= 3 && (cs.ranks.get(cs.player) ?? 99) <= 5
    && cs.player.drift >= 0.8 && cs.marks.length > 0,
  `lap=${cs.player.lap + 1} rank=P${cs.ranks.get(cs.player)} drift=${cs.player.drift.toFixed(2)} ` +
  `speed=${results.cover.kmh}km/h marks=${cs.marks.length} cars=${cs.cars.length}`,
);

// --- Menu / choice staging must not throw ------------------------------------
for (const name of ['menu', 'choice']) {
  const r = createRace(track, SEED, 'balanced');
  const scene = stageShot(name, r, track);
  check(`stage ${name}`, scene.screen === name, `screen=${scene.screen}`);
}

// --- Setups are functional: each changes the measured top speed --------------
// Solo runs (AI parked) so traffic cannot blur the ordering.
for (const setup of ['nitro', 'balanced', 'grip']) {
  const race = createRace(track, SEED, setup);
  race.startRace();
  for (const car of race.state.cars) if (!car.isPlayer) car.finished = true;
  let maxKmh = 0;
  let steps = 0;
  while (steps < Math.floor(30 / STEP) && race.state.phase !== PHASE_RESULTS) {
    race.step(STEP, autopilotInput(race, STEP, track, 'push'));
    maxKmh = Math.max(maxKmh, track.kmh(race.state.player.speed));
    steps += 1;
  }
  results.setups[setup] = { maxKmh: Number(maxKmh.toFixed(1)), offTrackSecs: Number(race.state.player.offTrackTime.toFixed(2)) };
}
const order = results.setups.nitro.maxKmh > results.setups.balanced.maxKmh
  && results.setups.balanced.maxKmh > results.setups.grip.maxKmh;
check(
  'setups functional',
  order,
  `maxKmh nitro=${results.setups.nitro.maxKmh} balanced=${results.setups.balanced.maxKmh} grip=${results.setups.grip.maxKmh}; ` +
  `offTrack nitro=${results.setups.nitro.offTrackSecs}s balanced=${results.setups.balanced.offTrackSecs}s grip=${results.setups.grip.offTrackSecs}s`,
);

writeFileSync(join(here, 'probe-result.json'), `${JSON.stringify(results, null, 2)}\n`);
console.log(failures === 0 ? 'PROBE: ALL PASS' : `PROBE: ${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
