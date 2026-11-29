// A tiny deterministic RNG (mulberry32) so the staged screenshot scenes
// always build the same frame from the same seed.
export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick a value in [min, max) from a rng function. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick an integer in [min, max] from a rng function. */
export function intRange(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}
