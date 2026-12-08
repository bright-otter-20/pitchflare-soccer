// Screenshot staging: deterministic scene setups for the four shots the
// dossier carries. Each one builds its picture from the same simulation the
// player gets, then freezes it — the page renders but does not advance the
// world in shot mode, so the capture is exactly the staged frame.
//
// Correctness requirement 2 lives here: the title scene runs the demo sim
// first and then NORMALIZES (back to title, score and clock zeroed,
// celebration and particles cleared) before the capture — otherwise the shot
// could catch a GOAL banner or a stray scoreline.

import { GOAL, PITCH } from './config.js';
import { mulberry32 } from './rng.js';
import { clearCelebration, resetKickoff, snapshotEndStats } from './state.js';
import { updateWorld, startMatch } from './world.js';
import { spawnGoalBurst } from './physics.js';

function centerY() {
  return PITCH.y + PITCH.h / 2;
}

function findPlayer(state, team, num) {
  return state.players.find((p) => p.team === team && p.num === num);
}

/** Run the demo sim for `seconds` at fixed steps. */
function runDemo(state, seconds) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) updateWorld(state, null, 1 / 60);
}

/** Title normalization: clean title state, kickoff formation, nothing left over. */
function normalizeTitle(state) {
  state.phase = 'title';
  state.demo = true;
  state.score = { home: 0, away: 0 };
  state.clock = 120;
  clearCelebration(state);
  resetKickoff(state, 'home');
  // A touch of life: the two #8s lean toward the centre spot.
  const h8 = findPlayer(state, 'home', 8);
  const a8 = findPlayer(state, 'away', 8);
  if (h8) h8.x += 26;
  if (a8) a8.x -= 26;
}

function stageTitle(state, seed) {
  state.rng = mulberry32(seed);
  runDemo(state, 6);
  normalizeTitle(state);
  runDemo(state, 0.75);
  // Normalize AGAIN after the last sim burst: the demo may have scored in
  // those 45 ticks, and the capture must be a clean title screen.
  normalizeTitle(state);
}

function stagePlay(state, seed) {
  state.rng = mulberry32(seed);
  startMatch(state);
  state.score = { home: 1, away: 1 };
  state.clock = 42; // 00:42 left
  resetKickoff(state, 'home');
  // Shape the scene: SOL #9 on the edge of the arc, shot already away.
  const shooter = findPlayer(state, 'home', 9);
  const gk = findPlayer(state, 'away', 1);
  const defender = findPlayer(state, 'away', 5);
  const mate8 = findPlayer(state, 'home', 8);
  const mate4 = findPlayer(state, 'home', 4);
  const cy = centerY();
  const gx = PITCH.x + PITCH.w;
  if (shooter) {
    shooter.x = gx - 268;
    shooter.y = cy - 52;
    shooter.face = 1;
    shooter.hasBall = false;
  }
  // Ball flying to the top corner, flame trail seeded along its path.
  const bx = gx - 210;
  const by = cy - 78;
  const aimX = gx + GOAL.depth - 6;
  const aimY = cy - GOAL.half + 14;
  const ang = Math.atan2(aimY - by, aimX - bx);
  state.ball.owner = null;
  state.ball.x = bx;
  state.ball.y = by;
  state.ball.vx = Math.cos(ang) * 820;
  state.ball.vy = Math.sin(ang) * 820;
  state.ball.vz = 210;
  state.ball.z = 6;
  state.ball.lastTouch = 'home';
  state.ball.trail.length = 0;
  for (let i = 1; i <= 22; i++) {
    state.ball.trail.push({
      x: bx - Math.cos(ang) * i * 11,
      y: by - Math.sin(ang) * i * 11,
      life: 0.28 - i * 0.008,
      max: 0.28,
    });
  }
  // Keeper mid-dive toward the top corner.
  if (gk) {
    gk.x = gx - 34;
    gk.y = cy - 18;
    gk.dive = 0.5;
    gk.diveDir = Math.atan2(-1, 0.4);
  }
  // Blue defender sliding in with kicked-up turf.
  if (defender) {
    defender.x = gx - 320;
    defender.y = cy + 44;
    defender.slide = 0.3;
    defender.slideDir = Math.atan2(-60, 120);
  }
  if (mate8) {
    mate8.x = gx - 430;
    mate8.y = cy + 96;
  }
  if (mate4) {
    mate4.x = PITCH.x + PITCH.w * 0.42;
    mate4.y = cy - 120;
  }
  for (let i = 0; i < 14; i++) {
    state.particles.push({
      x: gx - 320 + (state.rng() - 0.5) * 40,
      y: cy + 44 + (state.rng() - 0.5) * 26,
      vx: (state.rng() - 0.5) * 160,
      vy: -40 - state.rng() * 120,
      life: 0.5,
      max: 0.5,
      size: 2 + state.rng() * 2,
      color: '#2FA36B',
    });
  }
  state.stats.home.shots = 6;
  state.stats.home.onTarget = 4;
  state.stats.away.shots = 5;
  state.stats.away.onTarget = 3;
}

function stageGoal(state, seed) {
  state.rng = mulberry32(seed);
  startMatch(state);
  state.score = { home: 2, away: 1 };
  state.clock = 97; // 01:37 left
  resetKickoff(state, 'home');
  const cy = centerY();
  const gx = PITCH.x + PITCH.w;
  // Ball buried in the right-hand net, celebration frozen mid-burst.
  state.ball.owner = null;
  state.ball.x = gx + GOAL.depth - 8;
  state.ball.y = cy - 24;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.z = 0;
  state.ball.trail.length = 0;
  state.goal = { team: 'home', scorer: 9, speedKmh: 114, timer: 1.6 };
  state.phase = 'goal';
  state.freeze = 0;
  state.shake = 0;
  state.zoom = 1;
  spawnGoalBurst(state, 'home');
  // Scorer wheeling away near the arc, keeper beaten on the turf.
  const scorer = findPlayer(state, 'home', 9);
  if (scorer) {
    scorer.x = gx - 300;
    scorer.y = cy - 60;
    scorer.hasBall = false;
  }
  const gk = findPlayer(state, 'away', 1);
  if (gk) {
    gk.x = gx - 20;
    gk.y = cy + 40;
    gk.dive = 0.4;
    gk.diveDir = Math.atan2(1, -0.3);
  }
}

function stageEnd(state, seed) {
  state.rng = mulberry32(seed);
  startMatch(state);
  state.score = { home: 3, away: 1 };
  state.clock = 0;
  state.stats.home = { possession: 58, shots: 9, onTarget: 5, tackles: 7 };
  state.stats.away = { possession: 42, shots: 5, onTarget: 2, tackles: 9 };
  snapshotEndStats(state);
  state.phase = 'end';
  state.demo = false;
  // Gold confetti drifting over the frozen pitch.
  for (let i = 0; i < 70; i++) {
    state.confetti.push({
      x: PITCH.x + state.rng() * PITCH.w,
      y: PITCH.y + state.rng() * PITCH.h * 0.7,
      vx: (state.rng() - 0.5) * 40,
      vy: 20 + state.rng() * 50,
      life: 2 + state.rng(),
      max: 3,
      size: 3 + state.rng() * 4,
      color: ['#FFD166', '#FF4D3D', '#FFE066', '#FFFFFF'][i % 4],
      spin: (state.rng() - 0.5) * 8,
      rot: state.rng() * Math.PI,
    });
  }
}

const STAGES = { title: stageTitle, play: stagePlay, goal: stageGoal, end: stageEnd };

/** Stage one named scene on a fresh match. Returns the staged state. */
export function stageShot(state, name, seed = 7) {
  const fn = STAGES[name];
  if (!fn) throw new Error(`unknown shot scene: ${name}`);
  fn(state, seed);
  return state;
}

export const SHOT_NAMES = Object.keys(STAGES);
