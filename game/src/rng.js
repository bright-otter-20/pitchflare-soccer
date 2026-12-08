// Seeded RNG (mulberry32) so screenshot staging is reproducible, plus the
// small helpers the sim uses. Gameplay uses Math.random; staging swaps in a
// seeded instance via state.rng.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

// Pick a point inside the pitch with a margin, using the state's rng.
export function randomPitchPoint(state, margin = 60) {
  const { PITCH } = state;
  return {
    x: PITCH.x + margin + state.rng() * (PITCH.w - margin * 2),
    y: PITCH.y + margin + state.rng() * (PITCH.h - margin * 2),
  };
}
