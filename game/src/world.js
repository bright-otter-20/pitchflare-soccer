// World step: one fixed tick of the match. Owns the phase machine (title demo,
// live play, goal celebration, full time), the player's controls, the clock
// and possession accounting. Screenshot staging calls this too, so the shots
// are the same simulation the player gets.

import { MATCH_SECONDS, TUNE } from './config.js';
import { clickedRect, endFrame, moveVector, shootHeld, sprintHeld } from './input.js';
import { stepGoalkeeper, stepOutfieldAI } from './ai.js';
import {
  afterGoal,
  collectLooseBall,
  shoot,
  stepBall,
  stepParticles,
  stepPlayer,
  tackle,
} from './physics.js';
import { LAYOUT } from './render.js';
import { resetKickoff, snapshotEndStats } from './state.js';

function userShirt(state) {
  return state.players.find((p) => p.isUser);
}

/** Step the human-controlled shirt: move, sprint, charge a shot or tackle. */
function stepUser(state, input, dt) {
  const user = userShirt(state);
  if (!user) return;
  if (user.stumble > 0) {
    stepPlayer(user, 0, 0, dt, TUNE.playerSpeed);
    return;
  }
  const mv = moveVector(input);
  const sprinting = sprintHeld(input) && (mv.x !== 0 || mv.y !== 0) && user.boost > 1;
  if (sprinting) user.boost = Math.max(0, user.boost - 34 * dt);
  else user.boost = Math.min(100, user.boost + 13 * dt);
  let speed = TUNE.playerSpeed * (sprinting ? TUNE.sprintMult : 1);
  if (state.charging) speed *= 0.35; // planting the feet to shoot
  stepPlayer(user, mv.x, mv.y, dt, speed);

  if (input.shootPressed) {
    if (user.hasBall) {
      state.charging = true;
      state.charge = 0;
    } else {
      tackle(state, user);
    }
  }
  if (state.charging) {
    if (shootHeld(input)) {
      state.charge = Math.min(1, state.charge + dt / TUNE.chargeTime);
    }
    if (input.shootReleased) {
      shoot(state, user, 0.25 + state.charge * 0.75);
      state.charging = false;
      state.charge = 0;
    }
  }
  // Click on the pitch: pass to the mate nearest the click.
  if (input.mouse.clicked && state.phase === 'play' && user.hasBall) {
    const { x, y } = input.mouse;
    const insidePitch =
      x > 100 && x < 1180 && y > 80 && y < 660;
    if (insidePitch) passToward(state, user, x, y);
  }
}

function passToward(state, passer, x, y) {
  const mates = state.players.filter(
    (p) => p.team === passer.team && p !== passer && p.role !== 'GK',
  );
  if (!mates.length) return;
  mates.sort(
    (a, b) =>
      Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y),
  );
  const target = mates[0];
  const a = Math.atan2(target.y - passer.y, target.x - passer.x);
  state.ball.owner = null;
  passer.hasBall = false;
  state.ball.vx = Math.cos(a) * TUNE.passSpeed;
  state.ball.vy = Math.sin(a) * TUNE.passSpeed;
  state.ball.lastTouch = passer.team;
  state.ball.intended = target;
}

/** Drive every AI shirt for this tick (goalkeepers + outfield). */
function stepAI(state, dt, demo) {
  const user = demo ? null : userShirt(state);
  for (const p of state.players) {
    if (p.role === 'GK') stepGoalkeeper(state, p, dt);
    else stepOutfieldAI(state, p, dt, user);
  }
}

function stepMatchSim(state, dt, demo) {
  stepAI(state, dt, demo);
  stepBall(state, dt);
  collectLooseBall(state);
  stepParticles(state, dt);
}

/** One tick. `input` may be null when staging headlessly. */
export function updateWorld(state, input, dt) {
  state.demoTime += dt;
  if (state.freeze > 0) {
    state.freeze -= dt;
    return;
  }
  if (state.shake > 0) state.shake -= dt;
  if (state.zoom > 1) state.zoom = Math.max(1, state.zoom - dt * 0.5);

  switch (state.phase) {
    case 'title': {
      // Demo match: both teams AI, clock frozen, goals celebrated briefly.
      stepMatchSim(state, dt, true);
      if (input) handleTitleInput(state, input);
      break;
    }
    case 'play': {
      state.clock -= dt;
      // Possession: whoever holds the ball owns the second.
      if (state.ball.owner) state.stats[state.ball.owner.team].possession += dt;
      if (input) stepUser(state, input, dt);
      stepMatchSim(state, dt, false);
      if (state.clock <= 0 && state.phase === 'play') {
        state.clock = 0;
        state.phase = 'end';
        snapshotEndStats(state);
      }
      break;
    }
    case 'goal': {
      stepParticles(state, dt);
      // The ball rests in the net; players hold their celebration spots.
      if (state.goal) {
        state.goal.timer -= dt;
        if (state.goal.timer <= 0) afterGoal(state);
      }
      break;
    }
    case 'end': {
      stepParticles(state, dt);
      if (input) handleEndInput(state, input);
      break;
    }
    default:
      break;
  }
  if (input) endFrame(input);
}

function handleTitleInput(state, input) {
  if (clickedRect(input, LAYOUT.kickOff) || input.anyKey) {
    startMatch(state);
    return;
  }
  for (const key of ['ROOKIE', 'PRO', 'LEGEND']) {
    if (clickedRect(input, LAYOUT.difficulty[key])) state.difficulty = key;
  }
}

function handleEndInput(state, input) {
  if (clickedRect(input, LAYOUT.rematch)) {
    startMatch(state);
  } else if (clickedRect(input, LAYOUT.mainMenu)) {
    state.phase = 'title';
    state.demo = true;
    state.score = { home: 0, away: 0 };
    state.clock = MATCH_SECONDS;
    resetKickoff(state, 'home');
  }
}

/** Start a fresh 2:00 match from the title or the end card. */
export function startMatch(state) {
  state.demo = false;
  state.score = { home: 0, away: 0 };
  state.clock = MATCH_SECONDS;
  state.stats = {
    home: { possession: 0, shots: 0, onTarget: 0, tackles: 0 },
    away: { possession: 0, shots: 0, onTarget: 0, tackles: 0 },
  };
  state.endStats = null;
  state.goal = null;
  state.particles.length = 0;
  state.confetti.length = 0;
  state.charge = 0;
  state.charging = false;
  resetKickoff(state, 'home');
  state.phase = 'play';
}
