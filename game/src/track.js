// A circuit as data, not drawing. A closed Catmull-Rom spline
// through the control points is sampled into a dense polyline; an arc-length
// table maps distance-along-track to position and tangent, so cars, laps,
// corners, boost pads and the minimap all read the same table. Nothing here
// touches the DOM or the canvas, so the probe can import it in plain Node.
// One function builds every track in the TRACKS table — the renderer never
// knows which circuit it is drawing.

import { TRACK_HALF, TRACKS } from './config.js';

/** Samples per spline segment; 13 segments x 24 = 312 samples around the loop. */
const SAMPLES_PER_SEGMENT = 24;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSamples(pts) {
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < SAMPLES_PER_SEGMENT; k += 1) {
      samples.push(catmullRom(p0, p1, p2, p3, k / SAMPLES_PER_SEGMENT));
    }
  }
  return samples;
}

/** Signed turn angle at a sample, from its neighbours — the curvature signal. */
function curvatureAt(samples, i) {
  const n = samples.length;
  const a = samples[(i - 1 + n) % n];
  const b = samples[i];
  const c = samples[(i + 1) % n];
  const v1x = b[0] - a[0];
  const v1y = b[1] - a[1];
  const v2x = c[0] - b[0];
  const v2y = c[1] - b[1];
  const cross = v1x * v2y - v1y * v2x;
  const len1 = Math.hypot(v1x, v1y) || 1;
  const len2 = Math.hypot(v2x, v2y) || 1;
  return cross / (len1 * len2);
}

export function createTrack(trackDef = TRACKS[0]) {
  const samples = buildSamples(trackDef.points);
  const count = samples.length;

  // Arc-length table: cumulative distance at each sample, plus tangents.
  const arc = new Array(count + 1);
  const tangent = new Array(count);
  arc[0] = 0;
  for (let i = 0; i < count; i += 1) {
    const next = samples[(i + 1) % count];
    const dx = next[0] - samples[i][0];
    const dy = next[1] - samples[i][1];
    arc[i + 1] = arc[i] + Math.hypot(dx, dy);
    tangent[i] = Math.atan2(dy, dx);
  }
  const length = arc[count];
  // The loop closes: the last sample steps back to the first within a pixel.
  const closureGap = Math.hypot(samples[0][0] - samples[count - 1][0], samples[0][1] - samples[count - 1][1]);

  /** Metres per pixel: the loop IS trackDef.km by definition of the scale. */
  const metresPerPx = (trackDef.km * 1000) / length;

  function wrap(s) {
    let v = s % length;
    if (v < 0) v += length;
    return v;
  }

  function indexAt(s) {
    const target = wrap(s);
    let lo = 0;
    let hi = count;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (arc[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    return Math.max(0, lo - 1);
  }

  /** Position + tangent angle at arc distance s. */
  function pointAt(s) {
    const i = indexAt(s);
    const j = (i + 1) % count;
    const span = arc[i + 1] - arc[i] || 1;
    const t = (wrap(s) - arc[i]) / span;
    const x = samples[i][0] + (samples[j][0] - samples[i][0]) * t;
    const y = samples[i][1] + (samples[j][1] - samples[i][1]) * t;
    let angle = tangent[i] + (tangent[j] - tangent[i]) * t;
    // Tangent wraps at +-PI; take the short way round.
    let diff = tangent[j] - tangent[i];
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    angle = tangent[i] + diff * t;
    return { x, y, angle };
  }

  /** World position of a car at arc distance s and lateral offset lat. */
  function carAt(s, lat) {
    const p = pointAt(s);
    const nx = -Math.sin(p.angle);
    const ny = Math.cos(p.angle);
    return { x: p.x + nx * lat, y: p.y + ny * lat, angle: p.angle };
  }

  /** Curvature (signed) at arc distance s, smoothed over a few samples. */
  function curvature(s) {
    const i = indexAt(s);
    let sum = 0;
    for (let k = -2; k <= 2; k += 1) sum += curvatureAt(samples, (i + k + count) % count);
    return sum / 5;
  }

  /** Fastest speed (px/s) the grip allows at arc distance s. */
  function cornerSpeed(s, latAccel) {
    const k = Math.abs(curvature(s));
    if (k < 0.0004) return Infinity;
    // v = sqrt(a / kappa) with kappa per pixel: radius = 1 / (k / sampleSpacing).
    const spacing = length / count;
    const radius = spacing / k;
    return Math.sqrt(latAccel * radius);
  }

  /** Corner table: each named corner with its measured arc position. */
  const corners = trackDef.corners.map((c) => {
    // Arc position of the control point: nearest sample to the point.
    let best = 0;
    let bestD = Infinity;
    const target = trackDef.points[c.point];
    for (let i = 0; i < count; i += 1) {
      const d = (samples[i][0] - target[0]) ** 2 + (samples[i][1] - target[1]) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return { name: c.name, point: c.point, s: arc[best], sample: best };
  });

  /** Boost pads as arc intervals. */
  const pads = trackDef.pads.map((f) => ({ s0: wrap(f * length), s1: wrap(f * length + 34) }));

  /** Racing line: lateral target that cuts inside each corner, smoothed. */
  function racingLine(s) {
    // Look at curvature a little ahead; inside of a corner is +sign(k):
    // k > 0 is a right turn on screen and lat+ is the right of travel.
    const k = curvature(s + 40);
    if (Math.abs(k) < 0.0006) return 0;
    return Math.sign(k) * 20;
  }

  return {
    name: trackDef.name, km: trackDef.km, def: trackDef,
    samples, count, length, closureGap, metresPerPx, corners, pads,
    wrap, pointAt, carAt, curvature, cornerSpeed, racingLine,
    halfWidth: TRACK_HALF,
    /** km/h from px/s through the track scale. */
    kmh(pxPerSec) {
      return ((pxPerSec * metresPerPx) / 1000) * 3600;
    },
    pxPerSec(kmh) {
      return (kmh / 3.6) / metresPerPx;
    },
  };
}
