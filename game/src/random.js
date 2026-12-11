// A seeded random number generator (mulberry32) plus the small helpers the
// world builder leans on: pick one, shuffle, roll a die. The same seed
// always builds the same mountain, which is what makes a run shareable and
// its screenshots repeatable.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer from 0 (inclusive) to n (exclusive). */
export function rollInt(random, n) {
  return Math.floor(random() * n);
}

/** One element of `list`, uniformly. */
export function pick(random, list) {
  return list[rollInt(random, list.length)];
}

/** A die roll: 1..sides. */
export function rollDie(random, sides) {
  return 1 + rollInt(random, sides);
}

/** Fisher-Yates, in place, driven by the seeded random. */
export function shuffle(random, list) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = rollInt(random, i + 1);
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}
