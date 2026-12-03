// Drawing only: the race state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin
// filled with the backdrop colour. Canvas 2D, flat colours, canvas text.
// The HUD shares one palette with the world (asphalt grey, red-white curbs,
// cream panels) — never neutral grey panels on a grey world.

import { CAR, CARS, FEATS, FIELD, FONT, PALETTE, SETUPS, TOTAL_CORNERS, TRACKS } from './config.js';
import { pose } from './car.js';

export const SCREEN_MENU = 'menu';
export const SCREEN_CHOICE = 'choice';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_FINISH = 'finish';
export const SCREEN_RESULTS = 'results';
export const SCREEN_PAUSED = 'paused';

const HINT = 'Up accelerate  ·  Down brake  ·  Left/Right steer  ·  SPACE drift  ·  P pause';

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, ratio: 1 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.ratio = ratio;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align = 'left', weight = 400, baseline = 'alphabetic') {
    const key = `${size}/${weight}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.fillText(value, x, y);
  }

  function shadowText(value, x, y, size, color, align = 'left', weight = 400) {
    context.save();
    context.shadowColor = PALETTE.hudShadow;
    context.shadowBlur = 0;
    context.shadowOffsetY = 2;
    text(value, x, y, size, color, align, weight);
    context.restore();
  }

  function panel(x, y, w, h, fill = PALETTE.panel, edge = PALETTE.panelEdge) {
    context.fillStyle = fill;
    context.fillRect(x, y, w, h);
    context.strokeStyle = edge;
    context.lineWidth = 3;
    context.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  }

  function pill(x, y, w, h, fill) {
    context.fillStyle = fill;
    context.beginPath();
    context.roundRect(x, y, w, h, h / 2);
    context.fill();
  }

  function formatTime(secs) {
    if (!Number.isFinite(secs)) return '--:--.--';
    const m = Math.floor(secs / 60);
    const s = secs - m * 60;
    return `${m}:${s.toFixed(2).padStart(5, '0')}`;
  }

  function ordinal(n) {
    if (n === 1) return '1st';
    if (n === 2) return '2nd';
    if (n === 3) return '3rd';
    return `${n}th`;
  }

  // ---- world ---------------------------------------------------------------

  function tracePath(track) {
    context.beginPath();
    const pts = track.samples;
    context.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i += 1) context.lineTo(pts[i][0], pts[i][1]);
    context.closePath();
  }

  function drawCurbs(track) {
    // Red-white curb dashes hugging the OUTSIDE edge at each named corner:
    // short segments along the track, alternating colour, never across it.
    for (const corner of track.corners) {
      const k = track.curvature(corner.s);
      const side = -Math.sign(k) || 1;
      let seg = 0;
      for (let d = -52; d < 52; d += 13, seg += 1) {
        const a = track.pointAt(corner.s + d);
        const b = track.pointAt(corner.s + d + 11);
        const nx = -Math.sin(a.angle);
        const ny = Math.cos(a.angle);
        const off = (track.halfWidth + 4) * side;
        context.strokeStyle = seg % 2 === 0 ? PALETTE.curbRed : PALETTE.curbWhite;
        context.lineWidth = 8;
        context.beginPath();
        context.moveTo(a.x + nx * off, a.y + ny * off);
        context.lineTo(b.x + nx * off, b.y + ny * off);
        context.stroke();
      }
    }
  }

  function drawStartLine(track) {
    // Checkered band across the track at s = 0, drawn in the track's own
    // frame so the squares sit square on the asphalt, plus a FINISH label
    // on the infield side.
    const p = track.pointAt(0);
    context.save();
    context.translate(p.x, p.y);
    context.rotate(p.angle);
    const w = (track.halfWidth * 2) / 8;
    for (let r = 0; r < 2; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        context.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f5f0';
        context.fillRect((r - 1) * 7 - 3.5, -track.halfWidth + c * w, 7, w);
      }
    }
    context.restore();
    const nx = -Math.sin(p.angle);
    const ny = Math.cos(p.angle);
    text('FINISH', p.x - nx * (track.halfWidth + 22), p.y - ny * (track.halfWidth + 22), 13, '#ffffff', 'center', 700);
  }

  function drawGrandstands(track) {
    // Blocks on the INFIELD side of the main straight and the top straight,
    // where they read and never collide with the HUD.
    const spots = [
      { s: track.length * 0.05, side: -1, w: 150, d: 26 },
      { s: track.length * 0.10, side: -1, w: 120, d: 26 },
      { s: track.length * 0.32, side: -1, w: 130, d: 26 },
    ];
    for (const spot of spots) {
      const p = track.pointAt(spot.s);
      const nx = -Math.sin(p.angle);
      const ny = Math.cos(p.angle);
      const cx = p.x + nx * (track.halfWidth + 14 + spot.d / 2) * spot.side;
      const cy = p.y + ny * (track.halfWidth + 14 + spot.d / 2) * spot.side;
      context.save();
      context.translate(cx, cy);
      context.rotate(p.angle);
      context.fillStyle = PALETTE.grandstandRoof;
      context.fillRect(-spot.w / 2, -spot.d / 2 - 4, spot.w, spot.d + 8);
      context.fillStyle = PALETTE.grandstand;
      context.fillRect(-spot.w / 2, -spot.d / 2, spot.w, spot.d);
      context.fillStyle = '#f5efe0';
      for (let i = 0; i < 8; i += 1) {
        context.fillRect(-spot.w / 2 + 8 + i * ((spot.w - 16) / 8), -spot.d / 2 + 5, 4, 4);
      }
      context.restore();
    }
  }

  function drawBoostPads(track) {
    for (const pad of track.pads) {
      const p = track.pointAt((pad.s0 + pad.s1) / 2);
      context.save();
      context.translate(p.x, p.y);
      context.rotate(p.angle);
      context.fillStyle = PALETTE.boostPad;
      context.globalAlpha = 0.85;
      context.fillRect(-15, -track.halfWidth + 6, 30, (track.halfWidth - 6) * 2);
      context.restore();
      context.globalAlpha = 1;
      // The label stays horizontal so it reads at a glance.
      text('BOOST', p.x, p.y + 5, 13, '#083344', 'center', 800);
    }
  }

  function drawMarks(state) {
    context.strokeStyle = PALETTE.skid;
    context.lineWidth = 4;
    context.lineCap = 'round';
    for (const m of state.marks) {
      context.globalAlpha = Math.min(1, m.life / 6) * 0.8;
      context.beginPath();
      context.moveTo(m.x1, m.y1);
      context.lineTo(m.x2, m.y2);
      context.stroke();
    }
    context.globalAlpha = 1;
  }

  function drawSparks(state) {
    for (const s of state.sparks) {
      context.globalAlpha = Math.min(1, s.life / 0.45);
      context.fillStyle = PALETTE.spark;
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2 + s.life * 9;
        context.fillRect(s.x + Math.cos(a) * 10 * (1 - s.life), s.y + Math.sin(a) * 10 * (1 - s.life), 3, 3);
      }
    }
    context.globalAlpha = 1;
  }

  function drawCar(car, track, state, showBadge) {
    const p = pose(car, track);
    context.save();
    context.translate(p.x, p.y);
    context.rotate(p.angle);
    // Body.
    context.fillStyle = car.spec.dark;
    context.beginPath();
    context.roundRect(-CAR.length / 2 - 1, -CAR.width / 2 - 1, CAR.length + 2, CAR.width + 2, 6);
    context.fill();
    context.fillStyle = car.spec.color;
    context.beginPath();
    context.roundRect(-CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 6);
    context.fill();
    // Windshield + rear wing + nose stripe.
    context.fillStyle = 'rgba(20,24,34,0.85)';
    context.fillRect(1, -CAR.width / 2 + 3, 7, CAR.width - 6);
    context.fillStyle = car.spec.dark;
    context.fillRect(-CAR.length / 2, -CAR.width / 2 - 1, 4, CAR.width + 2);
    context.fillStyle = '#ffffff';
    context.fillRect(-2, -2, 12, 4);
    // Number on the roof.
    context.fillStyle = car.isPlayer ? '#ffffff' : 'rgba(255,255,255,0.9)';
    context.font = `700 10px ${FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(String(car.spec.number), -8, 0);
    context.restore();
    // Position badge above the car.
    if (showBadge) {
      const rank = state.ranks.get(car) ?? 0;
      const bx = p.x;
      const by = p.y - 24;
      context.fillStyle = car.isPlayer ? PALETTE.accent : 'rgba(16,20,28,0.88)';
      context.beginPath();
      context.arc(bx, by, 10, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffffff';
      context.font = `700 11px ${FONT}`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(String(rank), bx, by + 0.5);
      if (car.isPlayer) {
        context.fillStyle = PALETTE.accent;
        context.font = `700 11px ${FONT}`;
        context.fillText('YOU', bx, by - 18);
      }
    }
    // Speed streaks behind a fast car.
    if (car.isPlayer && track.kmh(car.speed) > 160) {
      context.strokeStyle = 'rgba(255,255,255,0.35)';
      context.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        const off = (i - 1) * 9;
        const bx = p.x - Math.cos(p.angle) * (CAR.length / 2 + 4);
        const by = p.y - Math.sin(p.angle) * (CAR.length / 2 + 4);
        const nx = -Math.sin(p.angle);
        const ny = Math.cos(p.angle);
        context.beginPath();
        context.moveTo(bx + nx * off, by + ny * off);
        context.lineTo(bx - Math.cos(p.angle) * 22 + nx * off, by - Math.sin(p.angle) * 22 + ny * off);
        context.stroke();
      }
    }
  }

  function drawWorld(state, showBadges) {
    const track = state.track;
    const w = state.weather;
    context.fillStyle = w.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Grass with mowing stripes.
    context.fillStyle = w.grass;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = w.grassDark;
    for (let i = 0; i < 6; i += 1) {
      if (i % 2 === 0) context.fillRect(0, i * 120, FIELD.width, 120);
    }
    // Asphalt.
    tracePath(track);
    context.strokeStyle = w.asphalt;
    context.lineWidth = track.halfWidth * 2;
    context.lineJoin = 'round';
    context.lineCap = 'round';
    context.stroke();
    // Edge lines + centre dashes.
    tracePath(track);
    context.strokeStyle = '#f2f2e8';
    context.lineWidth = 3;
    context.stroke();
    tracePath(track);
    context.strokeStyle = w.asphalt;
    context.lineWidth = track.halfWidth * 2 - 10;
    context.stroke();
    context.setLineDash([26, 30]);
    tracePath(track);
    context.strokeStyle = w.line;
    context.lineWidth = 3;
    context.stroke();
    context.setLineDash([]);
    drawCurbs(track);
    drawStartLine(track);
    drawGrandstands(track);
    drawBoostPads(track);
    drawMarks(state);
    // Cars, slowest drawn first so the leader sits on top.
    const ordered = [...state.cars].sort((a, b) => (state.ranks.get(a) ?? 0) - (state.ranks.get(b) ?? 0));
    for (const car of ordered) drawCar(car, track, state, showBadges);
    drawSparks(state);
    if (w.rain) {
      context.strokeStyle = 'rgba(220,235,245,0.4)';
      context.lineWidth = 1;
      for (let i = 0; i < 40; i += 1) {
        const x = (i * 173 + state.time * 260) % FIELD.width;
        const y = (i * 97 + state.time * 420) % FIELD.height;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x - 6, y + 16);
        context.stroke();
      }
    }
  }

  // ---- HUD -----------------------------------------------------------------

  function drawMinimap(state, x, y, w, h) {
    const track = state.track;
    panel(x, y, w, h, 'rgba(245,239,224,0.94)');
    const pts = track.samples;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of pts) {
      minX = Math.min(minX, p[0]);
      maxX = Math.max(maxX, p[0]);
      minY = Math.min(minY, p[1]);
      maxY = Math.max(maxY, p[1]);
    }
    const scale = Math.min((w - 16) / (maxX - minX), (h - 16) / (maxY - minY));
    const ox = x + 8 + ((w - 16) - (maxX - minX) * scale) / 2 - minX * scale;
    const oy = y + 8 + ((h - 16) - (maxY - minY) * scale) / 2 - minY * scale;
    context.beginPath();
    for (let i = 0; i < pts.length; i += 1) {
      const px = ox + pts[i][0] * scale;
      const py = oy + pts[i][1] * scale;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.strokeStyle = '#4a4a52';
    context.lineWidth = 5;
    context.stroke();
    for (const car of state.cars) {
      const p = pose(car, track);
      context.fillStyle = car.spec.color;
      context.beginPath();
      context.arc(ox + p.x * scale, oy + p.y * scale, car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
      context.fill();
      if (car.isPlayer) {
        context.strokeStyle = '#e5484d';
        context.lineWidth = 2;
        context.stroke();
      }
    }
  }

  function drawHud(state) {
    const player = state.player;
    const rank = state.ranks.get(player) ?? 0;
    const lap = Math.min(player.lap + 1, 3);
    const kmh = Math.round(state.track.kmh(player.speed));
    // Top-left: position + lap.
    shadowText(`P${rank}`, 24, 52, 32, '#ffffff', 'left', 800);
    shadowText(`/ ${state.cars.length}`, 78, 52, 18, '#e8e8e0', 'left', 600);
    shadowText(`LAP ${lap}/3`, 24, 80, 20, '#ffffff', 'left', 700);
    // Top-centre: speed (dominant number) + boost meter.
    shadowText(String(kmh), FIELD.width / 2 - 8, 54, 40, '#ffffff', 'right', 800);
    shadowText('km/h', FIELD.width / 2 + 4, 54, 16, '#e8e8e0', 'left', 600);
    const meterW = 170;
    const meterX = FIELD.width / 2 - meterW / 2;
    context.fillStyle = 'rgba(0,0,0,0.5)';
    context.fillRect(meterX, 62, meterW, 12);
    context.fillStyle = player.boostTimer > 0 ? PALETTE.boostPad : PALETTE.gold;
    context.fillRect(meterX, 62, meterW * (player.boostTimer > 0 ? 1 : player.drift), 12);
    context.strokeStyle = 'rgba(255,255,255,0.7)';
    context.lineWidth = 1;
    context.strokeRect(meterX + 0.5, 62.5, meterW, 12);
    if (player.drifting) {
      shadowText(`DRIFT ${Math.round(player.drift * 100)}% → BOOST`, FIELD.width / 2, 94, 15, '#ffd75e', 'center', 800);
    } else if (player.boostTimer > 0) {
      shadowText('BOOST!', FIELD.width / 2, 94, 15, PALETTE.boostPad, 'center', 800);
    } else {
      shadowText('BOOST', FIELD.width / 2, 94, 13, 'rgba(255,255,255,0.75)', 'center', 700);
    }
    // Top-right: timer + minimap.
    shadowText(formatTime(state.time), FIELD.width - 24, 40, 20, '#ffffff', 'right', 700);
    shadowText(`BEST ${formatTime(Math.min(...player.lapTimes, Infinity))}`, FIELD.width - 24, 64, 14, '#e8e8e0', 'right', 600);
    drawMinimap(state, FIELD.width - 204, 76, 180, 118);
    // Commentator pill, below the top bar, never crossing a slot.
    if (state.comment && state.commentTimer > 0) {
      const cw = context.measureText(state.comment).width;
      context.font = `600 18px ${FONT}`;
      const w = context.measureText(state.comment).width + 36;
      pill(FIELD.width / 2 - w / 2, 112, w, 32, 'rgba(16,20,28,0.85)');
      text(state.comment, FIELD.width / 2, 134, 18, '#ffffff', 'center', 600);
    }
    // WIN/LOSE line + hint bar, bottom.
    pill(FIELD.width / 2 - 130, 636, 260, 28, 'rgba(217,165,20,0.92)');
    text('FINISH TOP 3 TO WIN', FIELD.width / 2, 656, 15, '#1d1d24', 'center', 800);
    context.fillStyle = 'rgba(16,20,28,0.72)';
    context.fillRect(0, 678, FIELD.width, 42);
    text(HINT, FIELD.width / 2, 705, 15, '#f5efe0', 'center', 600);
  }

  // ---- screens ---------------------------------------------------------------

  function drawTrackMap(state, x, y, w, h) {
    const track = state.track;
    panel(x, y, w, h);
    text(`${track.name} — TRACK MAP`, x + 18, y + 30, 16, PALETTE.text, 'left', 800);
    text(`${track.km.toFixed(1)} km  ·  ${track.corners.length} corners  ·  start/finish on the main straight`, x + 18, y + 52, 13, PALETTE.muted, 'left', 600);
    const pts = track.samples;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of pts) {
      minX = Math.min(minX, p[0]);
      maxX = Math.max(maxX, p[0]);
      minY = Math.min(minY, p[1]);
      maxY = Math.max(maxY, p[1]);
    }
    const mapW = w - 36;
    const mapH = h - 130;
    const scale = Math.min(mapW / (maxX - minX), mapH / (maxY - minY));
    const ox = x + 18 + (mapW - (maxX - minX) * scale) / 2 - minX * scale;
    const oy = y + 66 + (mapH - (maxY - minY) * scale) / 2 - minY * scale;
    context.beginPath();
    for (let i = 0; i < pts.length; i += 1) {
      const px = ox + pts[i][0] * scale;
      const py = oy + pts[i][1] * scale;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.strokeStyle = '#4a4a52';
    context.lineWidth = 14;
    context.lineJoin = 'round';
    context.stroke();
    context.strokeStyle = '#f2f2e8';
    context.lineWidth = 2;
    context.stroke();
    // Corner names on the map — the counting frame for >=8 corners.
    // Labels are clamped inside the panel so none clips at the edge.
    context.font = `700 14px ${FONT}`;
    for (const corner of track.corners) {
      const p = track.pointAt(corner.s);
      const px = ox + p.x * scale;
      const py = oy + p.y * scale;
      context.fillStyle = '#e5484d';
      context.beginPath();
      context.arc(px, py, 5, 0, Math.PI * 2);
      context.fill();
      const labelW = context.measureText(corner.name).width;
      const lx = Math.max(x + labelW / 2 + 6, Math.min(x + w - labelW / 2 - 6, px));
      // Name above the dot in the top half, below it in the bottom half.
      // A dot too close to the subtitle/panel edge gets its label on the
      // other side of the dot instead of being clamped onto a neighbour's
      // label (two top corners clamped to the same y overlapped).
      const above = py < oy + mapH / 2;
      let ly;
      if (above) ly = py - 10 >= y + 78 ? py - 10 : py + 20;
      else ly = py + 20 <= y + h - 10 ? py + 20 : py - 10;
      context.fillStyle = PALETTE.text;
      context.textAlign = 'center';
      context.textBaseline = 'alphabetic';
      context.fillText(corner.name, lx, ly);
    }
    // Start/finish marker.
    const sp = track.pointAt(0);
    context.fillStyle = '#111111';
    context.fillRect(ox + sp.x * scale - 8, oy + sp.y * scale - 8, 16, 16);
    context.fillStyle = '#ffffff';
    context.fillRect(ox + sp.x * scale - 8, oy + sp.y * scale - 8, 8, 8);
    context.fillRect(ox + sp.x * scale, oy + sp.y * scale, 8, 8);
  }

  function drawRoster(state, x, y, w) {
    text('THE FIELD — 10 CARS', x, y, 15, '#ffffff', 'left', 800);
    const cw = (w - 9 * 8) / 10;
    for (let i = 0; i < state.cars.length; i += 1) {
      const car = state.cars[i];
      const cx = x + i * (cw + 8);
      context.fillStyle = 'rgba(245,239,224,0.94)';
      context.fillRect(cx, y + 8, cw, 46);
      context.fillStyle = car.spec.color;
      context.beginPath();
      context.roundRect(cx + 8, y + 18, cw - 16, 14, 5);
      context.fill();
      context.fillStyle = PALETTE.text;
      context.font = `700 12px ${FONT}`;
      context.textAlign = 'center';
      context.fillText(`#${car.spec.number} ${car.spec.name}`, cx + cw / 2, y + 46);
    }
  }

  function drawMenu(state) {
    drawWorld(state, false);
    context.fillStyle = 'rgba(10,12,18,0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Left: title + menu.
    panel(48, 48, 560, 420, 'rgba(245,239,224,0.96)');
    text('APEXLINE', 78, 128, 64, PALETTE.accent, 'left', 900);
    text('3 laps. 10 cars. 3 tracks.', 78, 162, 18, PALETTE.text, 'left', 600);
    const items = ['RACE', 'HOW TO PLAY', 'FEATS'];
    for (let i = 0; i < items.length; i += 1) {
      const iy = 210 + i * 48;
      const selected = state.menuIndex === i && state.menuMode === 'main';
      if (selected) {
        context.fillStyle = PALETTE.accent;
        context.fillRect(78, iy - 26, 300, 38);
        text(`> ${items[i]}`, 92, iy, 24, '#ffffff', 'left', 800);
      } else {
        text(items[i], 92, iy, 24, PALETTE.text, 'left', 700);
      }
    }
    // Track picker: the 3 circuits, one row each (22px), selected highlighted.
    // Rows sit at baselines 368 / 390 / 412; the input reads the same geometry.
    text('TRACK — ← / → to change, or click', 78, 344, 15, PALETTE.muted, 'left', 700);
    for (let i = 0; i < TRACKS.length; i += 1) {
      const t = TRACKS[i];
      const by = 368 + i * 22;
      const selected = state.track.name === t.name && state.menuMode === 'main';
      if (selected) {
        context.fillStyle = PALETTE.accent;
        context.fillRect(78, by - 18, 300, 22);
        text(`${t.name} — ${t.km.toFixed(1)} km · ${t.corners.length} corners`, 92, by, 15, '#ffffff', 'left', 800);
      } else {
        text(`${t.name} — ${t.km.toFixed(1)} km · ${t.corners.length} corners`, 92, by, 15, PALETTE.text, 'left', 700);
      }
    }
    text(`SEED ${state.seed}  ·  WEATHER: ${state.weather.name}`, 78, 432, 15, PALETTE.muted, 'left', 700);
    text('FEATS 0/10  ·  BEST —:--.--', 78, 454, 15, PALETTE.muted, 'left', 700);
    // Right: track map.
    drawTrackMap(state, 648, 48, 584, 420);
    // Bottom: roster + footer strip (the counting frame).
    drawRoster(state, 48, 496, FIELD.width - 96);
    context.fillStyle = 'rgba(217,165,20,0.95)';
    context.fillRect(48, 566, FIELD.width - 96, 34);
    text(`10 CARS  ·  3 LAPS  ·  3 TRACKS  ·  ${TOTAL_CORNERS} CORNERS  ·  3 SETUPS  ·  10 FEATS  ·  3 WEATHERS`, FIELD.width / 2, 589, 16, '#1d1d24', 'center', 800);
    context.fillStyle = 'rgba(16,20,28,0.72)';
    context.fillRect(0, 678, FIELD.width, 42);
    text(HINT, FIELD.width / 2, 705, 15, '#f5efe0', 'center', 600);
    if (state.menuMode === 'howto') {
      panel(340, 150, 600, 380, 'rgba(245,239,224,0.98)');
      text('HOW TO PLAY', 640, 210, 36, PALETTE.accent, 'center', 900);
      const lines = [
        'Race 3 laps against 9 AI cars — pick 1 of 3 tracks first.',
        'Finish TOP 3 to win. Overtake, defend, drift the corners.',
        'Up / Down — accelerate / brake.  Left / Right — steer.',
        'SPACE — drift through a corner, release for a boost.',
        'Cyan strips are boost pads. Grass slows you to half speed.',
        'Bumps cost speed. Clean laps and drifts earn feats.',
      ];
      lines.forEach((line, i) => text(line, 640, 258 + i * 34, 17, PALETTE.text, 'center', 600));
      text('Enter / click — back to menu', 640, 486, 16, PALETTE.muted, 'center', 700);
    }
    if (state.menuMode === 'feats') {
      panel(340, 130, 600, 420, 'rgba(245,239,224,0.98)');
      text('FEATS — 10 TO EARN', 640, 186, 32, PALETTE.accent, 'center', 900);
      FEATS.forEach((f, i) => {
        text(`${i + 1}. ${f.name}`, 380, 226 + i * 30, 16, PALETTE.text, 'left', 700);
        text(f.desc, 620, 226 + i * 30, 14, PALETTE.muted, 'left', 600);
      });
      text('Enter / click — back to menu', 640, 526, 16, PALETTE.muted, 'center', 700);
    }
  }

  function drawChoice(state) {
    context.fillStyle = '#10141c';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    drawWorld(state, false);
    context.fillStyle = 'rgba(10,12,18,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text('CHOOSE YOUR SETUP', FIELD.width / 2, 92, 44, '#ffffff', 'center', 900);
    text('Every setup trades something. Pick the price you will pay.', FIELD.width / 2, 126, 18, '#f5efe0', 'center', 600);
    const cardW = 360;
    const cardH = 380;
    const gap = 32;
    const total = 3 * cardW + 2 * gap;
    const x0 = (FIELD.width - total) / 2;
    for (let i = 0; i < SETUPS.length; i += 1) {
      const s = SETUPS[i];
      const x = x0 + i * (cardW + gap);
      const y = 160;
      const selected = state.choiceIndex === i;
      panel(x, y, cardW, cardH, selected ? '#fff8e6' : PALETTE.panel);
      if (selected) {
        context.strokeStyle = PALETTE.accent;
        context.lineWidth = 5;
        context.strokeRect(x + 2, y + 2, cardW - 4, cardH - 4);
        pill(x + cardW / 2 - 62, y + 18, 124, 28, PALETTE.accent);
        text('SELECTED', x + cardW / 2, y + 38, 14, '#ffffff', 'center', 800);
      }
      text(`${i + 1}. ${s.name}`, x + cardW / 2, y + 96, 36, PALETTE.accent, 'center', 900);
      // Car preview in the setup's spirit: NITRO red, GRIP green, BALANCED blue.
      const previewColor = s.id === 'nitro' ? '#e5484d' : s.id === 'grip' ? '#42be65' : '#6b8afd';
      context.save();
      context.translate(x + cardW / 2, y + 160);
      context.rotate(-0.12);
      context.fillStyle = previewColor;
      context.beginPath();
      context.roundRect(-52, -16, 104, 32, 10);
      context.fill();
      context.fillStyle = 'rgba(20,24,34,0.85)';
      context.fillRect(4, -12, 16, 24);
      context.restore();
      text(s.benefit, x + cardW / 2, y + 232, 20, '#1e6b34', 'center', 800);
      text(s.cost, x + cardW / 2, y + 262, 20, '#8f1d20', 'center', 800);
      text(`Top speed ${s.topKmh} km/h`, x + cardW / 2, y + 306, 17, PALETTE.text, 'center', 600);
      text(`Grip ${s.id === 'nitro' ? 'LOW' : s.id === 'grip' ? 'HIGH' : 'MEDIUM'}  ·  Handling ${s.handling >= 0 ? '+' : ''}${s.handling}`, x + cardW / 2, y + 334, 17, PALETTE.text, 'center', 600);
    }
    text('1 / 2 / 3 or click to pick — Enter to race', FIELD.width / 2, 590, 18, '#f5efe0', 'center', 700);
    context.fillStyle = 'rgba(16,20,28,0.72)';
    context.fillRect(0, 678, FIELD.width, 42);
    text(HINT, FIELD.width / 2, 705, 15, '#f5efe0', 'center', 600);
  }

  function drawResults(state) {
    const r = state.results;
    context.fillStyle = '#10141c';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    drawWorld(state, false);
    context.fillStyle = 'rgba(10,12,18,0.6)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(190, 56, 900, 560, 'rgba(245,239,224,0.97)');
    text(`${state.track.name} — RACE RESULTS`, 640, 112, 26, PALETTE.muted, 'center', 800);
    const win = r.rank <= 3;
    text(`${ordinal(r.rank)} — ${r.rank === 1 ? 'RACE WINNER' : win ? 'PODIUM' : 'FINISHED'}`, 620, 196, 58, win ? PALETTE.accent : PALETTE.text, 'center', 900);
    // Grade badge, clear of the title.
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.arc(1032, 168, 34, 0, Math.PI * 2);
    context.fill();
    text(`GRADE ${r.grade}`, 1032, 178, 20, '#1d1d24', 'center', 900);
    text(`Race time ${formatTime(r.time)}   ·   Best lap ${formatTime(r.bestLap)}   ·   Fastest lap of the field ${formatTime(r.aiBest)}`, 640, 236, 17, PALETTE.text, 'center', 600);
    // Per-lap chart — 3 rows, best lap highlighted.
    text('LAP TIMES', 280, 286, 16, PALETTE.muted, 'left', 800);
    r.lapTimes.forEach((lt, i) => {
      const y = 316 + i * 36;
      const isBest = lt === r.bestLap;
      if (isBest) {
        context.fillStyle = 'rgba(217,165,20,0.25)';
        context.fillRect(270, y - 24, 740, 32);
      }
      text(`LAP ${i + 1}`, 280, y, 20, PALETTE.text, 'left', 700);
      text(formatTime(lt), 420, y, 20, isBest ? '#8a6d00' : PALETTE.text, 'left', 800);
      if (isBest) text('BEST LAP', 560, y, 16, '#8a6d00', 'left', 800);
      const barW = Math.max(20, (lt / Math.max(...r.lapTimes)) * 380);
      context.fillStyle = isBest ? PALETTE.gold : '#9a9aa5';
      context.fillRect(700, y - 16, barW, 18);
    });
    // Feats row — all 10 in one row, the counting frame.
    text('FEATS', 280, 452, 16, PALETTE.muted, 'left', 800);
    const fw = (1010 - 280 - 9 * 6) / 10;
    r.feats.forEach((f, i) => {
      const x = 280 + i * (fw + 6);
      context.fillStyle = f.earned ? 'rgba(217,165,20,0.3)' : 'rgba(90,90,102,0.12)';
      context.fillRect(x, 464, fw, 56);
      text(f.earned ? '★' : '☆', x + fw / 2, 492, 22, f.earned ? '#8a6d00' : '#8a8a96', 'center', 800);
      context.font = `700 10px ${FONT}`;
      context.fillStyle = PALETTE.text;
      context.textAlign = 'center';
      const words = f.name.split(' ');
      words.forEach((w, wi) => text(w, x + fw / 2, 506 + wi * 11, 10, PALETTE.text, 'center', 700));
    });
    text(`SEED ${r.seed}  ·  SAME SEED replays this race  ·  WEATHER ${r.weather}  ·  SETUP ${r.setup}`, 640, 556, 14, PALETTE.muted, 'center', 700);
    text('PLAY AGAIN (new seed)  ·  SAME SEED  ·  MENU', 640, 588, 16, PALETTE.accent, 'center', 800);
    context.fillStyle = 'rgba(16,20,28,0.72)';
    context.fillRect(0, 678, FIELD.width, 42);
    text(HINT, FIELD.width / 2, 705, 15, '#f5efe0', 'center', 600);
  }

  function drawCountdown(state) {
    drawWorld(state, true);
    drawHud(state);
    const n = Math.ceil(state.countdown);
    context.fillStyle = 'rgba(10,12,18,0.35)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    shadowText(n > 0 ? String(n) : 'GO!', FIELD.width / 2, 380, 150, n > 0 ? '#ffffff' : '#42be65', 'center', 900);
    shadowText('GET READY', FIELD.width / 2, 300, 28, '#ffffff', 'center', 800);
  }

  function drawPaused(state) {
    drawWorld(state, true);
    drawHud(state);
    context.fillStyle = 'rgba(10,12,18,0.6)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(440, 250, 400, 180);
    text('PAUSED', 640, 330, 44, PALETTE.accent, 'center', 900);
    text('Press P to resume', 640, 380, 18, PALETTE.text, 'center', 600);
  }

  function drawFinishWait(state) {
    drawWorld(state, true);
    drawHud(state);
    pill(FIELD.width / 2 - 210, 300, 420, 44, 'rgba(16,20,28,0.88)');
    text('CHECKERED FLAG — WAITING FOR FIELD…', FIELD.width / 2, 329, 18, '#ffffff', 'center', 700);
  }

  /** Paint one frame: the world, then the HUD or a panel for the screen. */
  function draw(state, screen) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_MENU) { drawMenu(state); return; }
    if (screen === SCREEN_CHOICE) { drawChoice(state); return; }
    if (screen === SCREEN_RESULTS) { drawResults(state); return; }
    if (screen === SCREEN_COUNTDOWN) { drawCountdown(state); return; }
    if (screen === SCREEN_PAUSED) { drawPaused(state); return; }
    if (screen === SCREEN_FINISH) { drawFinishWait(state); return; }
    drawWorld(state, true);
    drawHud(state);
  }

  /** Convert canvas-relative CSS-pixel click coordinates to logical playfield coordinates. */
  function toLogical(cssX, cssY) {
    return {
      x: (cssX * view.ratio - view.x) / view.scale,
      y: (cssY * view.ratio - view.y) / view.scale,
    };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical, formatTime, ordinal };
}
