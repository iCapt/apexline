// Original WebAudio bleeps — no sound files, nothing fetched. A tiny synth:
// countdown beeps, lap chime, overtake blip, finish fanfare, menu click.
// Created lazily on the first user gesture, so it never blocks the page.

export function createAudio() {
  let ctx = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      ctx = AC ? new AC() : null;
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, secs, type = 'square', gain = 0.05, when = 0) {
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + secs);
    osc.connect(amp).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + secs);
  }

  return {
    unlock() { ensure(); },
    click() { tone(660, 0.06, 'square', 0.04); },
    count(final) { tone(final ? 880 : 440, final ? 0.3 : 0.12, 'square', 0.06); },
    lap() { tone(523, 0.1, 'triangle', 0.06); tone(784, 0.16, 'triangle', 0.06, 0.09); },
    overtake() { tone(980, 0.07, 'sine', 0.05); },
    finish() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.07, i * 0.12));
    },
  };
}
