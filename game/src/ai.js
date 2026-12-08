// Team AI: outfield positioning, ball chasing, pressing and the goalkeeper.
// The same brain drives the title-screen demo (both teams) and every shirt
// the player is not wearing. Difficulty scales speed and reaction.

import { DIFFICULTY, GOAL, PITCH, TEAMS, TUNE } from './config.js';
import { angleTo, clamp, dist } from './rng.js';
import { goalCenterY, goalLineX, passBall, shoot, stepPlayer, tackle } from './physics.js';

function aiSpeed(state) {
  return TUNE.playerSpeed * DIFFICULTY[state.difficulty].aiSpeed;
}

function react(state) {
  return DIFFICULTY[state.difficulty].aiReact;
}

/** Where this player wants to stand when their team has the ball / not. */
function anchorSpot(state, p) {
  const fx = p.team === 'home' ? p.homeX : 1 - p.homeX;
  const bx = (state.ball.x - PITCH.x) / PITCH.w - 0.5; // -0.5..0.5
  const by = (state.ball.y - PITCH.y) / PITCH.h - 0.5;
  // The shape shifts toward the ball: press high when attacking, drop when not.
  const shiftX = bx * 0.16;
  const shiftY = by * 0.22;
  const x = PITCH.x + clamp(fx + shiftX, 0.03, 0.97) * PITCH.w;
  const y = PITCH.y + clamp(p.homeY + shiftY, 0.05, 0.95) * PITCH.h;
  return { x, y };
}

function moveToward(state, p, tx, ty, dt, mult = 1) {
  const d = dist(p.x, p.y, tx, ty);
  if (d < 6) {
    stepPlayer(p, 0, 0, dt, aiSpeed(state) * mult);
    return;
  }
  const a = angleTo(p.x, p.y, tx, ty);
  stepPlayer(p, Math.cos(a), Math.sin(a), dt, aiSpeed(state) * mult);
}

/** Keeper: patrol the mouth, track the ball, dive at fast shots. */
export function stepGoalkeeper(state, gk, dt) {
  const b = state.ball;
  const lineX = goalLineX(gk.team) + (gk.team === 'home' ? -16 : 16);
  const cy = goalCenterY();
  // Stay on the line, shading toward the ball's lane.
  const targetY = clamp(cy + (b.y - cy) * 0.55, cy - GOAL.half + 8, cy + GOAL.half - 8);
  const targetX = lineX + (gk.team === 'home' ? -6 : 6);
  if (gk.dive > 0) {
    // Mid-dive: keep sliding across the mouth.
    gk.x += Math.cos(gk.diveDir) * TUNE.gkSpeed * 1.5 * dt;
    gk.y += Math.sin(gk.diveDir) * TUNE.gkSpeed * 1.5 * dt;
    return;
  }
  moveToward(state, gk, targetX, targetY, dt, 0.9);
  // Dive when a shot is flying at this goal.
  if (!b.owner && Math.hypot(b.vx, b.vy) > 480) {
    const flyingAtMe = gk.team === 'home' ? b.vx < 0 : b.vx > 0;
    const timeToLine = Math.abs((lineX - b.x) / (b.vx || 1));
    if (flyingAtMe && timeToLine < 0.55 && Math.abs(b.y - cy) < GOAL.half + 40) {
      gk.dive = 0.55;
      gk.diveDir = angleTo(gk.x, gk.y, gk.x, b.y + (b.y > cy ? 26 : -26));
      // A good dive smothers the shot.
      if (state.rng() < 0.45 * DIFFICULTY[state.difficulty].gkReach) {
        b.vx *= 0.12;
        b.vy *= 0.12;
        b.owner = gk;
        gk.hasBall = true;
      }
    }
  }
  // A keeper who caught the ball boots it upfield after a beat.
  if (b.owner === gk && gk.dive <= 0) {
    const mates = state.players.filter((p) => p.team === gk.team && p.role !== 'GK');
    const up = mates[Math.floor(state.rng() * mates.length)];
    if (up) {
      const a = angleTo(gk.x, gk.y, up.x, up.y);
      b.owner = null;
      gk.hasBall = false;
      b.vx = Math.cos(a) * 640;
      b.vy = Math.sin(a) * 640;
      b.intended = up;
    }
  }
}

/** Outfield AI for one player. `user` is the human-driven shirt (or null in demo). */
export function stepOutfieldAI(state, p, dt, user) {
  if (p === user) return;
  if (p.stumble > 0) {
    stepPlayer(p, 0, 0, dt, aiSpeed(state));
    return;
  }
  const b = state.ball;
  const myTeam = p.team;
  const teamHasBall = b.owner && b.owner.team === myTeam;
  const iHaveBall = b.owner === p;
  const r = react(state);

  if (iHaveBall) {
    // Dribble upfield, shoot when in range, pass when pressed.
    const targetX = goalLineX(myTeam);
    const cy = goalCenterY();
    const dGoal = Math.abs(targetX - p.x);
    const nearestFoe = nearestOpponent(state, p);
    const pressed = nearestFoe && nearestFoe.d < 46;
    if (dGoal < 300 && state.rng() < 0.012 * r) {
      shoot(state, p, 0.55 + state.rng() * 0.4);
      return;
    }
    if (pressed && state.rng() < 0.03 * r) {
      passBall(state, p);
      return;
    }
    // Dribble toward the goal, bending to the open lane.
    const lane = p.y < cy ? 1 : -1;
    const tx = targetX - TEAMS[myTeam].attackDir * 40;
    const ty = clamp(p.y + lane * 30, PITCH.y + 30, PITCH.y + PITCH.h - 30);
    moveToward(state, p, tx, ty, dt, 1.05);
    return;
  }

  if (teamHasBall) {
    // Support: hold a passing lane ahead of the ball.
    const spot = anchorSpot(state, p);
    const ahead = TEAMS[myTeam].attackDir * 60;
    moveToward(state, p, spot.x + ahead, spot.y, dt, 0.85);
    return;
  }

  // Opponent has it (or it is loose): the closest shirt presses, others hold shape.
  const closest = closestToBall(state, myTeam);
  if (closest === p) {
    if (b.owner) {
      moveToward(state, p, b.owner.x, b.owner.y, dt, 1.08);
      tackle(state, p);
    } else {
      moveToward(state, p, b.x, b.y, dt, 1.05);
    }
  } else {
    const spot = anchorSpot(state, p);
    moveToward(state, p, spot.x, spot.y, dt, 0.8);
  }
}

function nearestOpponent(state, p) {
  let best = null;
  let bestD = Infinity;
  for (const q of state.players) {
    if (q.team === p.team) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < bestD) {
      bestD = d;
      best = q;
    }
  }
  return best ? { player: best, d: bestD } : null;
}

function closestToBall(state, teamKey) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== teamKey || p.role === 'GK') continue;
    const d = dist(p.x, p.y, state.ball.x, state.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}
