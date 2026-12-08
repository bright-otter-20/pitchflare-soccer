// Physics + match rules: player movement, dribbling, shooting, tackling,
// ball flight and the goal check. The goal check is guarded by phase: it
// only fires while the match is actually in play (play, or the title demo),
// never while a celebration is already running — otherwise the score would
// run away and the celebration would never end.

import { COLORS, GOAL, PITCH, TEAMS, TUNE } from './config.js';
import { angleTo, clamp, dist } from './rng.js';
import { resetKickoff, snapshotEndStats } from './state.js';

export function goalLineX(teamKey) {
  // The goal a team attacks: home attacks right, away attacks left.
  return teamKey === 'home' ? PITCH.x + PITCH.w : PITCH.x;
}

export function goalCenterY() {
  return PITCH.y + PITCH.h / 2;
}

function insideGoalMouth(y) {
  return Math.abs(y - goalCenterY()) <= GOAL.half;
}

/** Move a player by a direction vector, with acceleration and friction. */
export function stepPlayer(p, dx, dy, dt, speed) {
  p.vx += dx * TUNE.accel * dt;
  p.vy += dy * TUNE.accel * dt;
  const sp = Math.hypot(p.vx, p.vy);
  const max = speed;
  if (sp > max) {
    p.vx = (p.vx / sp) * max;
    p.vy = (p.vy / sp) * max;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.vx *= Math.pow(TUNE.friction, dt * 60);
  p.vy *= Math.pow(TUNE.friction, dt * 60);
  if (Math.abs(p.vx) > 12 || Math.abs(p.vy) > 12) p.face = p.vx >= 0 ? 1 : -1;
  p.x = clamp(p.x, PITCH.x - 14, PITCH.x + PITCH.w + 14);
  p.y = clamp(p.y, PITCH.y - 14, PITCH.y + PITCH.h + 14);
  if (p.tackleCd > 0) p.tackleCd -= dt;
  if (p.slide > 0) p.slide -= dt;
  if (p.stumble > 0) p.stumble -= dt;
  if (p.dive > 0) p.dive -= dt;
}

/** The ball follows its owner while dribbling, else flies with friction. */
export function stepBall(state, dt) {
  const b = state.ball;
  if (b.owner) {
    const o = b.owner;
    const a = angleTo(o.x, o.y, o.x + o.face * 10, o.y);
    const gx = o.x + Math.cos(a) * TUNE.dribbleGap;
    const gy = o.y + Math.sin(a) * TUNE.dribbleGap;
    b.x += (gx - b.x) * Math.min(1, dt * 18);
    b.y += (gy - b.y) * Math.min(1, dt * 18);
    b.vx = 0;
    b.vy = 0;
    b.trail.length = 0;
    return;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.vx *= Math.pow(TUNE.ballFriction, dt * 60);
  b.vy *= Math.pow(TUNE.ballFriction, dt * 60);
  if (Math.hypot(b.vx, b.vy) < TUNE.ballStop) {
    b.vx = 0;
    b.vy = 0;
  }
  // Keep the ball on the pitch except through the goal mouths.
  const inMouth = insideGoalMouth(b.y);
  if (b.x < PITCH.x) {
    if (!inMouth || b.x < PITCH.x - GOAL.depth) {
      b.x = PITCH.x;
      b.vx = Math.abs(b.vx) * 0.55;
    }
  }
  if (b.x > PITCH.x + PITCH.w) {
    if (!inMouth || b.x > PITCH.x + PITCH.w + GOAL.depth) {
      b.x = PITCH.x + PITCH.w;
      b.vx = -Math.abs(b.vx) * 0.55;
    }
  }
  if (b.y < PITCH.y) {
    b.y = PITCH.y;
    b.vy = Math.abs(b.vy) * 0.55;
  }
  if (b.y > PITCH.y + PITCH.h) {
    b.y = PITCH.y + PITCH.h;
    b.vy = -Math.abs(b.vy) * 0.55;
  }
  // Ball height (shot lift) rises then falls back to the turf.
  if (b.z > 0 || b.vz !== 0) {
    b.z += b.vz * dt;
    b.vz -= 900 * dt;
    if (b.z <= 0) {
      b.z = 0;
      b.vz = 0;
    }
  }
  // Flame trail while the ball is a live shot.
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 520) {
    b.trail.push({ x: b.x, y: b.y, life: 0.28, max: 0.28 });
  }
  for (const t of b.trail) t.life -= dt;
  while (b.trail.length && b.trail[0].life <= 0) b.trail.shift();
  if (b.trail.length > 26) b.trail.splice(0, b.trail.length - 26);

  checkGoal(state);
}

/**
 * Goal detection, phase-guarded (correctness requirement 1): only a match in
 * progress may score. During the 'goal' celebration the ball sits in the net
 * and must NOT re-trigger onGoal.
 */
function checkGoal(state) {
  if (state.phase !== 'play' && state.phase !== 'title') return;
  const b = state.ball;
  if (b.owner) return;
  const cy = goalCenterY();
  const leftLine = PITCH.x - GOAL.depth + 4;
  const rightLine = PITCH.x + PITCH.w + GOAL.depth - 4;
  // Left net belongs to away (home attacks right): a ball in it means away
  // conceded and home scored. Right net is the mirror image.
  if (b.x <= leftLine && Math.abs(b.y - cy) <= GOAL.half - 6) {
    onGoal(state, 'away');
  } else if (b.x >= rightLine && Math.abs(b.y - cy) <= GOAL.half - 6) {
    onGoal(state, 'home');
  }
}

function onGoal(state, concedingTeam) {
  // `concedingTeam` is the side whose net the ball entered; the other side
  // scored.
  const scoringTeam = concedingTeam === 'home' ? 'away' : 'home';
  state.score[scoringTeam] += 1;
  const scorer = state.players.find(
    (p) => p.team === scoringTeam && p.num === (scoringTeam === 'home' ? 9 : 8),
  );
  const speedKmh = Math.round(
    (Math.hypot(state.ball.vx, state.ball.vy) * 3.6) / 10,
  );
  state.goal = {
    team: scoringTeam,
    scorer: scorer ? scorer.num : 9,
    speedKmh: Math.max(72, Math.min(148, speedKmh || 114)),
    timer: 2.4,
  };
  state.freeze = 0.3; // hit-stop
  state.shake = 0.45;
  state.zoom = 1.12;
  state.phase = 'goal';
  state.ball.vx *= 0.12;
  state.ball.vy *= 0.12;
  state.ball.owner = null;
  spawnGoalBurst(state, scoringTeam);
}

/** Confetti + spark burst in the scorer's colours. */
export function spawnGoalBurst(state, teamKey) {
  const team = TEAMS[teamKey];
  const gx = teamKey === 'home' ? PITCH.x + PITCH.w - 30 : PITCH.x + 30;
  const gy = goalCenterY();
  for (let i = 0; i < 90; i++) {
    const a = state.rng() * Math.PI * 2;
    const sp = 60 + state.rng() * 320;
    state.confetti.push({
      x: gx,
      y: gy,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 120,
      life: 1 + state.rng() * 1.4,
      max: 2.4,
      size: 3 + state.rng() * 5,
      color: [team.kit, team.trim, COLORS.gold, '#FFFFFF'][i % 4],
      spin: (state.rng() - 0.5) * 12,
      rot: state.rng() * Math.PI,
    });
  }
  for (let i = 0; i < 26; i++) {
    state.particles.push({
      x: state.ball.x,
      y: state.ball.y,
      vx: (state.rng() - 0.5) * 500,
      vy: (state.rng() - 0.5) * 500,
      life: 0.4 + state.rng() * 0.4,
      max: 0.8,
      size: 2 + state.rng() * 3,
      color: i % 2 ? COLORS.trailFrom : COLORS.trailTo,
    });
  }
}

export function stepParticles(state, dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92;
    p.vy *= 0.92;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const c of state.confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy += 420 * dt;
    c.vx *= 0.985;
    c.rot += c.spin * dt;
    c.life -= dt;
  }
  state.confetti = state.confetti.filter((c) => c.life > 0);
}

/** A shot from `shooter` toward the goal they attack. Returns the power 0..1. */
export function shoot(state, shooter, power) {
  const targetX = goalLineX(shooter.team);
  const cy = goalCenterY();
  // Aim at a corner: pick the far post from the shooter's lane, with spread.
  const lane = shooter.y < cy ? 1 : -1;
  const aimY = cy + lane * (GOAL.half - 16) * (0.55 + state.rng() * 0.45);
  const a = angleTo(shooter.x, shooter.y, targetX, aimY);
  const speed = TUNE.shotMin + (TUNE.shotMax - TUNE.shotMin) * power;
  state.ball.owner = null;
  shooter.hasBall = false;
  state.ball.vx = Math.cos(a) * speed;
  state.ball.vy = Math.sin(a) * speed;
  state.ball.vz = 160 + power * 260;
  state.ball.z = 2;
  state.ball.lastTouch = shooter.team;
  state.stats[shooter.team].shots += 1;
  // On target: the aim line passes through the mouth.
  if (Math.abs(aimY - cy) <= GOAL.half) state.stats[shooter.team].onTarget += 1;
  // Flame trail seeds at the boot.
  for (let i = 0; i < 8; i++) {
    state.particles.push({
      x: shooter.x + Math.cos(a) * i * 6,
      y: shooter.y + Math.sin(a) * i * 6,
      vx: Math.cos(a) * 120,
      vy: Math.sin(a) * 120,
      life: 0.3,
      max: 0.3,
      size: 3 + i * 0.4,
      color: i % 2 ? COLORS.trailFrom : COLORS.trailTo,
    });
  }
  return power;
}

/** A pass to the most advanced teammate in the facing direction. */
export function passBall(state, passer) {
  const mates = state.players.filter(
    (p) => p.team === passer.team && p !== passer && p.role !== 'GK',
  );
  if (!mates.length) return false;
  const dir = TEAMS[passer.team].attackDir;
  mates.sort((a, b) => dir * (b.x - a.x) - dir * (a.x - b.x));
  // Prefer a mate ahead; fall back to the nearest.
  const target = mates.find((m) => dir * (m.x - passer.x) > 40) ?? mates[0];
  const a = angleTo(passer.x, passer.y, target.x, target.y);
  state.ball.owner = null;
  passer.hasBall = false;
  state.ball.vx = Math.cos(a) * TUNE.passSpeed;
  state.ball.vy = Math.sin(a) * TUNE.passSpeed;
  state.ball.lastTouch = passer.team;
  // The pass is "caught" when it reaches the target: tag the intended receiver.
  state.ball.intended = target;
  return true;
}

/** A slide tackle: lunge at the ball carrier; a clean hit steals the ball. */
export function tackle(state, tackler) {
  if (tackler.tackleCd > 0 || tackler.slide > 0) return false;
  const b = state.ball;
  if (!b.owner || b.owner.team === tackler.team) return false;
  if (dist(tackler.x, tackler.y, b.owner.x, b.owner.y) > TUNE.tackleRange + 26) return false;
  tackler.tackleCd = TUNE.tackleCooldown;
  tackler.slide = 0.32;
  tackler.slideDir = angleTo(tackler.x, tackler.y, b.owner.x, b.owner.y);
  state.stats[tackler.team].tackles += 1;
  const carrier = b.owner;
  if (state.rng() < TUNE.stealChance) {
    carrier.hasBall = false;
    carrier.stumble = 0.5;
    b.owner = tackler;
    tackler.hasBall = true;
    b.lastTouch = tackler.team;
    // Loose-ball pop for a beat of chaos.
    b.x = tackler.x + Math.cos(tackler.slideDir) * 12;
    b.y = tackler.y + Math.sin(tackler.slideDir) * 12;
  }
  return true;
}

/** Anyone close enough to a loose ball traps it. */
export function collectLooseBall(state) {
  const b = state.ball;
  if (b.owner) return;
  if (Math.hypot(b.vx, b.vy) > 240) return;
  let best = null;
  let bestD = 30;
  for (const p of state.players) {
    if (p.stumble > 0 || p.dive > 0) continue;
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) {
    // The intended pass receiver gets priority if they are near.
    if (b.intended && dist(b.intended.x, b.intended.y, b.x, b.y) < 46) best = b.intended;
    b.owner = best;
    best.hasBall = true;
    b.lastTouch = best.team;
    b.intended = null;
    b.vx = 0;
    b.vy = 0;
  }
}

/** After a celebration, kick off again for the team that conceded. */
export function afterGoal(state) {
  const conceding = state.goal ? (state.goal.team === 'home' ? 'away' : 'home') : 'away';
  clearCelebrationState(state);
  resetKickoff(state, conceding);
  if (state.demo) {
    // Title demo: back to the title screen, clock untouched.
    state.phase = 'title';
    return;
  }
  if (state.clock > 0) {
    state.phase = 'play';
  } else {
    state.phase = 'end';
    snapshotEndStats(state);
  }
}

function clearCelebrationState(state) {
  state.goal = null;
  state.freeze = 0;
  state.shake = 0;
  state.zoom = 1;
  state.particles.length = 0;
  state.confetti.length = 0;
}
