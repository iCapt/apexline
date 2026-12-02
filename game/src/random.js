// A small seeded random number generator: the same seed gives the same race,
// which is what makes the screenshot scenes and the SAME SEED replay repeatable.
// Implemented here from the standard splitmix32 recurrence.

export function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x9e3779b9) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 16), 0x21f0aaad);
    t = Math.imul(t ^ (t >>> 15), 0x735a2d97);
    return ((t ^ (t >>> 15)) >>> 0) / 4294967296;
  };
}

/** Integer in [0, n) from a seeded random. */
export function randomInt(random, n) {
  return Math.floor(random() * n);
}
