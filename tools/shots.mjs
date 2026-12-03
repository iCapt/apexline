// APEXLINE — headless play-test + screenshot capture (CDP, real input).
// Serves game/ locally, drives headless Chromium through the DevTools
// protocol: real keyboard/mouse events, real state reads, real screenshots.
// Usage: node tools/shots.mjs   (needs CHROME env or the default path)
// Exits non-zero on any failure. The four shots use seed 20261203 (the run
// seed in the number ledger) so they come from one consistent run.
// Two extra captures (menu on track 1 and track 2) go to /tmp for the
// builder's visual check of the new circuits — never into screenshots/.
import { spawn } from 'node:child_process';
import { writeFileSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, '..');
const NODE = process.env.NODE_BIN || '/home/hatch/workspace/tools/node22/node-v22.23.4-linux-x64/bin/node';
const CHROME = process.env.CHROME
  || '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const PORT = 8903;
const CDP_PORT = 9224;
const SEED = 20261203;
const SHOTS = [
  { name: 'cover', file: '1-cover.jpg', query: `?shot=cover&seed=${SEED}` },
  { name: 'menu', file: '2-menu.jpg', query: `?shot=menu&seed=${SEED}` },
  { name: 'choice', file: '3-choice.jpg', query: `?shot=choice&seed=${SEED}` },
  { name: 'end', file: '4-end.jpg', query: `?shot=end&seed=${SEED}` },
];
const TRACKMAPS = [
  { name: 'menu-track1-needle', file: 'menu-track1-needle.jpg', query: `?shot=menu&seed=${SEED}&track=1` },
  { name: 'menu-track2-gale', file: 'menu-track2-gale.jpg', query: `?shot=menu&seed=${SEED}&track=2` },
];

const results = [];
let failures = 0;
function check(name, cond, detail) {
  results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!cond) failures += 1;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function spawnLogged(cmd, args, name) {
  const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.on('data', () => {});
  child.stderr.on('data', () => {});
  child.on('error', (err) => console.log(`${name} failed to start: ${err.message}`));
  return child;
}

async function getJson(url) {
  const res = await fetch(url);
  return res.json();
}

// Minimal CDP client over Node's built-in WebSocket.
class CDP {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = reject;
    });
    this.ws.onmessage = (msg) => {
      const data = JSON.parse(msg.data);
      if (data.id && this.pending.has(data.id)) {
        const { resolve, reject } = this.pending.get(data.id);
        this.pending.delete(data.id);
        if (data.error) reject(new Error(data.error.message));
        else resolve(data.result);
      } else if (data.method) {
        this.events.push(data);
      }
    };
  }

  async send(method, params) {
    await this.ready;
    const id = this.nextId += 1;
    const p = new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
    this.ws.send(JSON.stringify({ id, method, params: params || {} }));
    return p;
  }

  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`eval threw: ${JSON.stringify(r.exceptionDetails)}`);
    return r.result.value;
  }

  async key(code, key, type) {
    await this.send('Input.dispatchKeyEvent', {
      type, code, key, windowsVirtualKeyCode: 0, nativeVirtualKeyCode: 0,
    });
  }

  async tapKey(code, key) {
    await this.key(code, key, 'keyDown');
    await sleep(60);
    await this.key(code, key, 'keyUp');
  }

  async holdKey(code, key, ms) {
    await this.key(code, key, 'keyDown');
    await sleep(ms);
    await this.key(code, key, 'keyUp');
  }

  async click(x, y) {
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await sleep(50);
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  }
}

async function captureShot(cdp, shot, outDir) {
  await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/${shot.query}` });
  let ready = false;
  for (let i = 0; i < 60; i += 1) {
    await sleep(100);
    try {
      ready = await cdp.eval('window.__shotReady === true');
    } catch { ready = false; }
    if (ready) break;
  }
  check(`shot ${shot.name} ready`, ready);
  const shotResult = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
  const file = join(outDir, shot.file);
  writeFileSync(file, Buffer.from(shotResult.data, 'base64'));
  const size = statSync(file).size;
  check(`shot ${shot.name} saved (${shot.file})`, size > 10000, `${size} bytes`);
  check(`shot ${shot.name} under 256 KiB`, size <= 262144, `${size} bytes`);
  return file;
}

async function main() {
  console.log('APEXLINE PLAY-TEST + SCREENSHOTS');
  mkdirSync(join(ROOT, 'screenshots'), { recursive: true });
  mkdirSync('/tmp/trackmaps', { recursive: true });

  const server = spawnLogged(NODE, [join(ROOT, 'tools', 'serve.mjs'), '--port', String(PORT)], 'serve.mjs');
  const chrome = spawnLogged(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu',
    `--remote-debugging-port=${CDP_PORT}`, '--window-size=1280,720', 'about:blank',
  ], 'chrome');
  try {
    let targets = null;
    for (let i = 0; i < 40; i += 1) {
      try {
        targets = await getJson(`http://127.0.0.1:${CDP_PORT}/json/list`);
        break;
      } catch { await sleep(250); }
    }
    check('chrome CDP reachable', !!targets, targets ? `${targets.length} targets` : 'no response');
    if (!targets) throw new Error('chrome did not start');
    const page = targets.find((t) => t.type === 'page');
    check('page target found', !!page);
    const cdp = new CDP(page.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1280, height: 720, deviceScaleFactor: 1, mobile: false,
    });

    // --- Play-test: real input on the live game (seeded, so it repeats). ---
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/?seed=${SEED}` });
    await sleep(2500);
    // Headless tabs start unfocused, and keydown needs a focused page —
    // bring it to front before any keyboard input.
    await cdp.send('Page.bringToFront');
    await cdp.eval('window.focus()');
    await sleep(300);
    check('game handle exists', await cdp.eval('!!window.__apexline'));
    check('starts on the menu', (await cdp.eval('window.__apexline.screen')) === 'menu');
    check('starts on Crescent Loop', (await cdp.eval('window.__apexline.trackName')) === 'CRESCENT LOOP');
    check('no console exceptions so far',
      !cdp.events.some((e) => e.method === 'Runtime.exceptionThrown'),
      `${cdp.events.filter((e) => e.method === 'Runtime.exceptionThrown').length} exceptions`);

    // Track picker: LEFT/RIGHT cycles the 3 circuits.
    await cdp.tapKey('ArrowRight', 'ArrowRight');
    await sleep(300);
    check('RIGHT picks Needle', (await cdp.eval('window.__apexline.trackIndex')) === 1
      && (await cdp.eval('window.__apexline.trackName')) === 'NEEDLE CIRCUIT',
      await cdp.eval('window.__apexline.trackName'));
    await cdp.tapKey('ArrowRight', 'ArrowRight');
    await sleep(300);
    check('RIGHT picks Gale', (await cdp.eval('window.__apexline.trackIndex')) === 2
      && (await cdp.eval('window.__apexline.trackName')) === 'GALE RING',
      await cdp.eval('window.__apexline.trackName'));
    await cdp.tapKey('ArrowLeft', 'ArrowLeft');
    await sleep(300);
    check('LEFT back to Needle', (await cdp.eval('window.__apexline.trackIndex')) === 1);

    // Track picker: a real mouse click on the Gale row selects it.
    await cdp.click(200, 405);
    await sleep(300);
    check('click on Gale row picks Gale', (await cdp.eval('window.__apexline.trackIndex')) === 2
      && (await cdp.eval('window.__apexline.screen')) === 'menu',
      `track=${await cdp.eval('window.__apexline.trackIndex')} screen=${await cdp.eval('window.__apexline.screen')}`);
    await cdp.tapKey('ArrowLeft', 'ArrowLeft');
    await sleep(200);
    await cdp.tapKey('ArrowLeft', 'ArrowLeft');
    await sleep(300);
    check('back to Crescent Loop', (await cdp.eval('window.__apexline.trackIndex')) === 0);

    // Enter on RACE goes to the setup choice; Enter again starts the countdown.
    await cdp.tapKey('Enter', 'Enter');
    await sleep(400);
    check('Enter opens the setup choice', (await cdp.eval('window.__apexline.screen')) === 'choice');
    await cdp.tapKey('Enter', 'Enter');
    await sleep(500);
    check('Enter starts the countdown', (await cdp.eval('window.__apexline.screen')) === 'countdown');
    await sleep(4000);
    check('countdown reaches the race', (await cdp.eval('window.__apexline.screen')) === 'race');

    // Hold Up to accelerate: the car moves and the clock runs.
    const s0 = await cdp.eval('window.__apexline.state.player.s');
    await cdp.holdKey('ArrowUp', 'ArrowUp', 4000);
    const s1 = await cdp.eval('window.__apexline.state.player.s');
    const speed = await cdp.eval('window.__apexline.state.player.speed');
    const time = await cdp.eval('window.__apexline.state.time');
    check('holding Up accelerates the car', s1 > s0 && speed > 0, `s ${s0.toFixed(0)} -> ${s1.toFixed(0)}, speed ${speed.toFixed(1)}px/s, time ${time.toFixed(1)}s`);

    check('no console exceptions during play',
      !cdp.events.some((e) => e.method === 'Runtime.exceptionThrown'));

    // --- Screenshots: one per shot, real render, seeded. ---
    for (const shot of SHOTS) {
      await captureShot(cdp, shot, join(ROOT, 'screenshots'));
    }
    // --- Track-map verification captures (NOT part of the submission). ---
    for (const shot of TRACKMAPS) {
      await captureShot(cdp, shot, '/tmp/trackmaps');
    }
    check('no console exceptions on shot pages',
      !cdp.events.some((e) => e.method === 'Runtime.exceptionThrown'));
  } finally {
    chrome.kill('SIGKILL');
    server.kill('SIGKILL');
  }

  console.log(`\n${results.join('\n')}`);
  console.log(`\nAPEXLINE PLAY-TEST  ${results.filter((r) => r.startsWith('PASS')).length}/${results.length} passed`);
  if (failures > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error('PLAY-TEST ERROR:', err.message);
  process.exitCode = 1;
});
