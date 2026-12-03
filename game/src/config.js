// APEXLINE — every tuning number and every content table in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size. Content scales through
// DATA TABLES + one renderer each (cars, tracks, corners, feats, weather) — never
// hand-authored one-offs. Floors: >=10 cars, >=3 tracks, >=26 corners, >=10 feats.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Default race seed. Every staged shot and every probe run uses this seed. */
export const SEED = 20261203;

export const LAPS = 3;

/** Half the asphalt width, in pixels. |lat| beyond this is grass. */
export const TRACK_HALF = 48;

/** Car body size, in pixels (top-down). */
export const CAR = { length: 30, width: 16 };

// ---------------------------------------------------------------------------
// Car table — one renderer draws every car from this table. 10 entries.
// skill spreads top speed and cornering; the player drives entry 0 (APEX).
// ---------------------------------------------------------------------------
export const CARS = [
  { name: 'APEX',   number: 7,  color: '#e5484d', dark: '#8f1d20', skill: 1.0,  player: true },
  { name: 'NOVA',   number: 12, color: '#f76b15', dark: '#9a3d05', skill: 0.97 },
  { name: 'COMET',  number: 23, color: '#f5d90a', dark: '#8a7a00', skill: 0.94 },
  { name: 'VOLT',   number: 31, color: '#3ddbd9', dark: '#147d7c', skill: 0.92 },
  { name: 'ZEPHYR', number: 44, color: '#42be65', dark: '#1e6b34', skill: 0.90 },
  { name: 'ORION',  number: 55, color: '#6b8afd', dark: '#2c3f9e', skill: 0.88 },
  { name: 'LYNX',   number: 66, color: '#a56ef5', dark: '#5b2ea6', skill: 0.86 },
  { name: 'FALCON', number: 77, color: '#f4f4f4', dark: '#8a8a8a', skill: 0.84 },
  { name: 'ROCKET', number: 88, color: '#ff7eb6', dark: '#a83a6e', skill: 0.82 },
  { name: 'STORM',  number: 99, color: '#12a594', dark: '#075e54', skill: 0.80 },
];

// ---------------------------------------------------------------------------
// Tracks — three circuits as data tables, one renderer draws them all.
// Each track: control points (closed, start/finish at point 0 on the main
// straight, traced the same way round as the Crescent Loop), named corners
// (indices into the points), boost pads (arc fractions), and the stated
// length in km (sets the metre scale). The spline is sampled and each
// corner's arc position is measured from the sample table, never hand-placed.
// Floors: >=3 tracks, >=26 corners total.
// ---------------------------------------------------------------------------
export const TRACKS = [
  {
    id: 'crescent', name: 'CRESCENT LOOP', km: 2.4,
    points: [
      [420, 605], [700, 600], [940, 575],
      [1090, 500], [1110, 350], [1040, 210], [820, 150],
      [560, 140], [350, 170], [240, 260], [200, 400],
      [165, 500], [170, 590],
    ],
    corners: [
      { name: 'PIT BEND',   point: 12 },
      { name: 'FINAL BEND', point: 2 },
      { name: 'HAIRPIN',    point: 3 },
      { name: 'CRESCENT',   point: 5 },
      { name: 'KINK',       point: 6 },
      { name: 'ESSES',      point: 8 },
      { name: 'SWEEPER',    point: 9 },
      { name: 'CAROUSEL',   point: 10 },
      { name: 'DIPPER',     point: 11 },
    ],
    pads: [0.10, 0.55],
  },
  {
    id: 'needle', name: 'NEEDLE CIRCUIT', km: 1.8,
    points: [
      [640, 600], [732, 582], [774, 494], [871, 456],
      [980, 360], [862, 268], [845, 155], [709, 194],
      [640, 140], [560, 166], [520, 240], [427, 272],
      [310, 360], [455, 437], [456, 544], [571, 526],
    ],
    corners: [
      { name: 'VICE',   point: 1 },
      { name: 'COIL',   point: 2 },
      { name: 'HOOK',   point: 3 },
      { name: 'NEEDLE', point: 4 },
      { name: 'WIGGLE', point: 6 },
      { name: 'LOOP',   point: 8 },
      { name: 'CORK',   point: 9 },
      { name: 'TWIST',  point: 10 },
      { name: 'SNAKE',  point: 12 },
      { name: 'KNOT',   point: 14 },
      { name: 'PINCH',  point: 15 },
    ],
    pads: [0.08, 0.50],
  },
  {
    id: 'gale', name: 'GALE RING', km: 1.9,
    points: [
      [717, 598], [899, 548], [1020, 360], [883, 184],
      [702, 170], [578, 170], [381, 172], [260, 360],
      [397, 536], [566, 588],
    ],
    corners: [
      { name: 'BANKER',     point: 1 },
      { name: 'GALE',       point: 2 },
      { name: 'SLIPSTREAM', point: 4 },
      { name: 'DRAFT',      point: 6 },
      { name: 'RING',       point: 7 },
      { name: 'SWEEPER',    point: 8 },
    ],
    pads: [0.15, 0.60],
  },
];

/** Total named corners across all tracks (9 + 11 + 6 = 26). */
export const TOTAL_CORNERS = TRACKS.reduce((n, t) => n + t.corners.length, 0);

// ---------------------------------------------------------------------------
// Setups — the priced choice at race start. Every card prints a benefit AND
// a cost; choosing one changes the player's measured tuning.
// ---------------------------------------------------------------------------
export const SETUPS = [
  { id: 'nitro', name: 'NITRO', topKmh: 230, grip: 0.80, handling: -1,
    benefit: '+15% top speed', cost: '-20% grip, -1 handling' },
  { id: 'grip', name: 'GRIP', topKmh: 180, grip: 1.20, handling: 1,
    benefit: '+20% cornering', cost: '-10% top speed' },
  { id: 'balanced', name: 'BALANCED', topKmh: 200, grip: 1.0, handling: 0,
    benefit: 'No trade-off', cost: 'No bonus either' },
];

// ---------------------------------------------------------------------------
// Feats — 10 feats, every one earnable in one run. The autopilot proves it.
// ---------------------------------------------------------------------------
export const FEATS = [
  { id: 'pole',      name: 'POLE',       desc: 'Lead at the end of lap 1' },
  { id: 'cleanlap',  name: 'CLEAN LAP',  desc: 'A lap with no off-track' },
  { id: 'fastest',   name: 'FASTEST LAP', desc: 'Hold the fastest lap' },
  { id: 'podium',    name: 'PODIUM',     desc: 'Finish top 3' },
  { id: 'comeback',  name: 'COMEBACK',   desc: 'From last to top 3' },
  { id: 'driftking', name: 'DRIFT KING', desc: '3 drifts in one lap' },
  { id: 'overtaker', name: 'OVERTAKER',  desc: '5 overtakes in one race' },
  { id: 'booster',   name: 'BOOSTER',    desc: '3 boosts in one race' },
  { id: 'topspeed',  name: 'TOP SPEED',  desc: 'Reach 200 km/h' },
  { id: 'finisher',  name: 'FINISHER',   desc: 'Complete 3 laps' },
];

// ---------------------------------------------------------------------------
// Weather — the extra data-driven axis. One palette per condition; the seed
// picks the race weather, the menu shows all three.
// ---------------------------------------------------------------------------
export const WEATHER = [
  { id: 'clear', name: 'CLEAR', sky: '#7ec8e3', grass: '#4da34d', grassDark: '#3d8a3d',
    asphalt: '#4a4a52', line: '#f2f2e8', rain: false },
  { id: 'dusk', name: 'DUSK', sky: '#e8915a', grass: '#5d7a35', grassDark: '#4a6229',
    asphalt: '#45404e', line: '#f2e8d8', rain: false },
  { id: 'rain', name: 'RAIN', sky: '#5a6b7d', grass: '#3f7a4a', grassDark: '#33663c',
    asphalt: '#3c3f47', line: '#e8e8e0', rain: true },
];

/** Player physics, in pixels and seconds. Speeds in km/h convert via the track scale. */
export const PHYSICS = {
  accel: 34,          // px/s^2 reaching top speed
  brake: 85,          // px/s^2
  drag: 0.25,         // 1/s proportional drag at speed
  steerRate: 95,      // px/s of lateral movement at full steer
  driftFill: 1 / 1.5, // drift meter per second while drifting
  driftBoost: 1.25,   // top-speed multiplier for 2 s after a drift
  driftBoostSecs: 2,
  padBoost: 1.15,     // top-speed multiplier for 1.5 s on a pad
  padBoostSecs: 1.5,
  grassFactor: 0.5,   // top-speed multiplier off track
  latAccel: 18,       // px/s^2 lateral grip — sets corner speed limits
  bumpLoss: 0.85,     // speed kept after a bump
};

/** AI: first-lap caution (cold tyres) lets a strong player climb the field. */
export const AI = {
  lap1Factor: 0.86,
  accelScale: 0.9,
  lookAhead: 130,     // px ahead when reading corner limits
  lineOffset: 16,     // px of racing-line offset per car
};

/** Commentator lines, one per lap, plus event lines. */
export const DIALOG = {
  lap: [
    'Lights out — go, go, go!',
    'Halfway — hold your line.',
    'Final lap — everything on the line.',
  ],
  overtake: 'Overtake! Position gained.',
  drift: 'Sideways through the corner!',
  finish: 'Checkered flag — race done!',
};

export const PALETTE = {
  backdrop: '#10141c',
  panel: '#f5efe0',
  panelEdge: '#2b2b33',
  text: '#1d1d24',
  muted: '#5a5a66',
  accent: '#e5484d',
  gold: '#d9a514',
  hudText: '#ffffff',
  hudShadow: 'rgba(0,0,0,0.55)',
  curbRed: '#e5484d',
  curbWhite: '#f5f5f0',
  grandstand: '#8a6d3b',
  grandstandRoof: '#5d4a26',
  boostPad: '#3ddbd9',
  skid: 'rgba(20,20,24,0.55)',
  spark: '#ffd75e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'apexline.best';
