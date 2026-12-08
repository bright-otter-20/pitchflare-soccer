// Rendering: floodlit night pitch, 2.5D players, broadcast HUD, radar, title,
// goal banner and the full-time glass card. All vector art on one canvas;
// the layout rects are exported so main.js can hit-test the same buttons.

import { COLORS, GOAL, H, PITCH, TEAMS, W } from './config.js';
import { clamp, lerp } from './rng.js';
import { goalCenterY } from './physics.js';

// Button rects, shared with main.js hit-testing.
export const LAYOUT = {
  kickOff: { x: W / 2 - 130, y: 352, w: 260, h: 58 },
  difficulty: {
    ROOKIE: { x: W / 2 - 252, y: 436, w: 156, h: 40 },
    PRO: { x: W / 2 - 78, y: 436, w: 156, h: 40 },
    LEGEND: { x: W / 2 + 96, y: 436, w: 156, h: 40 },
  },
  rematch: { x: W / 2 - 228, y: 578, w: 210, h: 52 },
  mainMenu: { x: W / 2 + 18, y: 578, w: 210, h: 52 },
  endCard: { x: W / 2 - 260, y: 148, w: 520, h: 396 },
};

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function skewButton(ctx, rect, fill, stroke, skew = 14) {
  ctx.beginPath();
  ctx.moveTo(rect.x + skew, rect.y);
  ctx.lineTo(rect.x + rect.w, rect.y);
  ctx.lineTo(rect.x + rect.w - skew, rect.y + rect.h);
  ctx.lineTo(rect.x, rect.y + rect.h);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function crowdDots(ctx, state, t) {
  // Deterministic speckle: a fixed pseudo-random field, a few dots twinkling.
  for (let i = 0; i < 340; i++) {
    const sx = (i * 7919) % 1280;
    const sy = (i * 104729) % 720;
    const inPitch =
      sx > PITCH.x - 8 && sx < PITCH.x + PITCH.w + 8 && sy > PITCH.y - 8 && sy < PITCH.y + PITCH.h + 8;
    if (inPitch) continue;
    const tw = 0.35 + 0.3 * Math.sin(t * 1.7 + i);
    ctx.globalAlpha = Math.max(0.08, tw);
    ctx.fillStyle = i % 23 === 0 ? COLORS.crowdGold : COLORS.crowdDim;
    ctx.fillRect(sx, sy, 2.4, 2.4);
  }
  ctx.globalAlpha = 1;
}

export function drawPitch(ctx, state, t) {
  const { x, y, w, h } = PITCH;
  // Night stands.
  ctx.fillStyle = COLORS.night;
  ctx.fillRect(0, 0, W, H);
  // Stand tiers.
  ctx.fillStyle = COLORS.stand;
  ctx.fillRect(0, 0, W, 34);
  ctx.fillRect(0, H - 26, W, 26);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(0, 40 + i * 6, W, 2);
    ctx.fillRect(0, H - 32 - i * 6, W, 2);
  }
  crowdDots(ctx, state, t);

  // Apron around the grass.
  ctx.fillStyle = COLORS.apron;
  roundRect(ctx, x - 22, y - 22, w + 44, h + 44, 10);
  ctx.fill();

  // Mow stripes: 12 alternating vertical bands.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.grassLight : COLORS.grassDark;
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }

  // Floodlight wash, brighter toward the centre.
  const wash = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 720);
  wash.addColorStop(0, 'rgba(210,255,225,0.14)');
  wash.addColorStop(0.6, 'rgba(210,255,225,0.05)');
  wash.addColorStop(1, 'rgba(210,255,225,0)');
  ctx.fillStyle = wash;
  ctx.fillRect(x, y, w, h);
  // Four corner light cones.
  ctx.globalCompositeOperation = 'screen';
  for (const [cx, cy] of [[0, 0], [W, 0], [0, H], [W, H]]) {
    const cone = ctx.createRadialGradient(cx, cy, 10, cx, cy, 560);
    cone.addColorStop(0, 'rgba(190,225,255,0.20)');
    cone.addColorStop(1, 'rgba(190,225,255,0)');
    ctx.fillStyle = cone;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.globalCompositeOperation = 'source-over';

  // Line markings.
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, w, h);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Boxes, six-yard boxes, arcs, penalty spots, corner arcs.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(bx, bx + dir * 168), y + h / 2 - 148, 168, 296);
    ctx.strokeRect(Math.min(bx, bx + dir * 66), y + h / 2 - 88, 66, 176);
    ctx.beginPath();
    ctx.arc(bx + dir * 168, y + h / 2, 78, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx + dir * 118, y + h / 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
    for (const cy2 of [y, y + h]) {
      ctx.beginPath();
      ctx.arc(bx, cy2, 14, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
      ctx.stroke();
    }
  }
  drawGoals(ctx);
}

function drawGoals(ctx) {
  const { x, y, w, h } = PITCH;
  const cy = y + h / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? -1 : 1;
    // Net: hatched mesh behind the mouth.
    ctx.save();
    ctx.beginPath();
    ctx.rect(Math.min(gx, gx + dir * GOAL.depth), cy - GOAL.half, GOAL.depth, GOAL.half * 2);
    ctx.clip();
    ctx.strokeStyle = COLORS.net;
    ctx.lineWidth = 1;
    for (let i = -GOAL.half; i <= GOAL.half; i += 9) {
      ctx.beginPath();
      ctx.moveTo(gx, cy + i);
      ctx.lineTo(gx + dir * GOAL.depth, cy + i - dir * 6);
      ctx.stroke();
    }
    for (let i = 0; i <= GOAL.depth; i += 9) {
      ctx.beginPath();
      ctx.moveTo(gx + dir * i, cy - GOAL.half);
      ctx.lineTo(gx + dir * i, cy + GOAL.half);
      ctx.stroke();
    }
    ctx.restore();
    // Frame: posts + crossbar.
    ctx.strokeStyle = COLORS.goalFrame;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(gx, cy - GOAL.half);
    ctx.lineTo(gx, cy + GOAL.half);
    ctx.moveTo(gx, cy - GOAL.half);
    ctx.lineTo(gx + dir * 5, cy - GOAL.half);
    ctx.moveTo(gx, cy + GOAL.half);
    ctx.lineTo(gx + dir * 5, cy + GOAL.half);
    ctx.stroke();
  }
}

function drawShadow(ctx, x, y, rx, ry, alpha = 0.32) {
  ctx.fillStyle = `rgba(0,0,0,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawPlayer(ctx, state, p, t, isUser) {
  const team = TEAMS[p.team];
  const diving = p.dive > 0;
  const sliding = p.slide > 0;
  // Contact shadow.
  drawShadow(ctx, p.x, p.y + 12, 17, 6);
  ctx.save();
  ctx.translate(p.x, p.y);
  if (diving) ctx.rotate(p.diveDir);
  if (sliding) ctx.rotate(p.slideDir);
  const bob = Math.hypot(p.vx, p.vy) > 40 ? Math.sin(t * 14 + p.num) * 1.5 : 0;
  ctx.translate(0, bob);
  // Torso: kit circle with shoulder stripe + trim ring.
  ctx.fillStyle = team.edge;
  ctx.beginPath();
  ctx.arc(0, 0, 15.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
  ctx.fill();
  // Shoulder stripe.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 10, -Math.PI * 0.78, -Math.PI * 0.22);
  ctx.stroke();
  // Head: skin circle with hair cap + highlight.
  ctx.fillStyle = '#F2C89B';
  ctx.beginPath();
  ctx.arc(0, -13, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1A2238';
  ctx.beginPath();
  ctx.arc(0, -15, 7.5, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.arc(-2.5, -17, 2, 0, Math.PI * 2);
  ctx.fill();
  // Number.
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), 0, 1);
  ctx.restore();

  if (isUser) {
    // Gold direction arrow + stamina arc under the controlled shirt.
    const a = Math.atan2(p.vy, p.vx);
    const moving = Math.hypot(p.vx, p.vy) > 30;
    const aa = moving ? a : -Math.PI / 2;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(aa);
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(16, -6);
    ctx.lineTo(16, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Stamina arc.
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = p.boost < 30 ? COLORS.staminaLow : COLORS.stamina;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 22, -Math.PI / 2, -Math.PI / 2 + (p.boost / 100) * Math.PI * 2);
    ctx.stroke();
    // Shot-charge ring.
    if (state.charging && state.charge > 0.02) {
      const c = state.charge;
      ctx.strokeStyle = c < 0.6 ? COLORS.trailFrom : COLORS.trailTo;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 28, -Math.PI / 2, -Math.PI / 2 + c * Math.PI * 2);
      ctx.stroke();
    }
  }
  // Ball carrier gets a subtle ring so the eye finds the ball.
  if (p.hasBall) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 19, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawBall(ctx, state) {
  const b = state.ball;
  // Flame trail.
  for (const t of b.trail) {
    const k = t.life / t.max;
    ctx.globalAlpha = k * 0.85;
    ctx.fillStyle = k > 0.5 ? COLORS.trailFrom : COLORS.trailTo;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 3 + k * 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Shadow on the turf (shrinks as the ball rises).
  const shScale = clamp(1 - b.z / 220, 0.45, 1);
  drawShadow(ctx, b.x, b.y + 8, 10 * shScale, 4 * shScale, 0.35 * shScale);
  // Ball: white with dark patches, lifted by z.
  const by = b.y - b.z * 0.35;
  ctx.fillStyle = COLORS.ball;
  ctx.beginPath();
  ctx.arc(b.x, by, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.ballMark;
  ctx.beginPath();
  ctx.arc(b.x - 2.5, by - 2, 2.6, 0, Math.PI * 2);
  ctx.arc(b.x + 3.5, by + 2.5, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(26,34,56,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(b.x, by, 8.5, 0, Math.PI * 2);
  ctx.stroke();
}

export function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.globalAlpha = clamp(c.life / c.max, 0, 1);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function drawHUD(ctx, state, input) {
  const { home, away } = state.score;
  const cx = W / 2;
  // Broadcast score bug: skewed dark bar, team chips, clock, progress line.
  ctx.save();
  ctx.translate(cx, 10);
  ctx.beginPath();
  ctx.moveTo(-196, 0);
  ctx.lineTo(196, 0);
  ctx.lineTo(184, 44);
  ctx.lineTo(-184, 44);
  ctx.closePath();
  ctx.fillStyle = 'rgba(8,12,26,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Team chips.
  skewButton(ctx, { x: -192, y: 5, w: 62, h: 34 }, TEAMS.home.kit, null, 8);
  skewButton(ctx, { x: 130, y: 5, w: 62, h: 34 }, TEAMS.away.kit, null, 8);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SOL', -161, 23);
  ctx.fillText('CRY', 161, 23);
  // Scores + clock.
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText(String(home), -96, 24);
  ctx.fillText(String(away), 96, 24);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = 'bold 19px "Courier New", monospace';
  ctx.fillText(fmtClock(state.clock), 0, 23);
  // Match progress line (gold drains as the clock runs down).
  const frac = clamp(state.clock / 120, 0, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(-184, 42, 368, 2);
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(-184, 42, 368 * frac, 2);
  ctx.restore();

  drawRadar(ctx, state);
  drawBoost(ctx, state);
}

function drawRadar(ctx, state) {
  const rx = 16;
  const ry = H - 106;
  const rw = 140;
  const rh = 90;
  ctx.fillStyle = 'rgba(8,12,26,0.8)';
  roundRect(ctx, rx, ry, rw, rh, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Mini pitch.
  const mx = rx + 10;
  const my = ry + 8;
  const mw = rw - 20;
  const mh = rh - 16;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeRect(mx, my, mw, mh);
  ctx.beginPath();
  ctx.moveTo(mx + mw / 2, my);
  ctx.lineTo(mx + mw / 2, my + mh);
  ctx.stroke();
  const dot = (px, py, color, r = 3) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(mx + ((px - PITCH.x) / PITCH.w) * mw, my + ((py - PITCH.y) / PITCH.h) * mh, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const p of state.players) dot(p.x, p.y, TEAMS[p.team].kit, p.isUser ? 4 : 3);
  dot(state.ball.x, state.ball.y, '#FFFFFF', 3.5);
}

function drawBoost(ctx, state) {
  const user = state.players.find((p) => p.isUser);
  const boost = user ? user.boost : 100;
  const bx = W - 216;
  const by = H - 34;
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('BOOST', bx - 8, by + 7);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, bx, by, 200, 14, 7);
  ctx.fill();
  ctx.fillStyle = boost < 30 ? COLORS.staminaLow : COLORS.stamina;
  if (boost > 1) {
    roundRect(ctx, bx, by, 200 * clamp(boost / 100, 0, 1), 14, 7);
    ctx.fill();
  }
}

export function drawTitle(ctx, state, input, t) {
  // Radial vignette over the live demo match.
  const vg = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 620);
  vg.addColorStop(0, 'rgba(11,16,32,0.25)');
  vg.addColorStop(1, 'rgba(11,16,32,0.78)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  // Logo: PITCH white + FLARE gold gradient, italic, hard shadow.
  ctx.save();
  ctx.translate(W / 2, 208);
  ctx.rotate((-8 * Math.PI) / 180);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 900 96px Arial, sans-serif';
  ctx.fillStyle = 'rgba(6,10,24,0.9)';
  ctx.fillText('PITCHFLARE', 6, 7);
  const grad = ctx.createLinearGradient(-260, 0, 260, 0);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.52, '#FFFFFF');
  grad.addColorStop(0.53, '#FFE066');
  grad.addColorStop(1, '#FF7A1A');
  ctx.fillStyle = grad;
  ctx.fillText('PITCHFLARE', 0, 0);
  ctx.restore();

  ctx.fillStyle = 'rgba(248,250,252,0.85)';
  ctx.font = 'bold 17px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('5 V 5   F L O O D L I G H T   A R C A D E', W / 2, 268);

  // KICK OFF button, breathing glow.
  const pulse = 0.55 + 0.25 * Math.sin(t * 3);
  ctx.save();
  ctx.shadowColor = `rgba(255,209,102,${pulse})`;
  ctx.shadowBlur = 26;
  skewButton(ctx, LAYOUT.kickOff, COLORS.gold, null, 16);
  ctx.restore();
  ctx.fillStyle = '#0B1020';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KICK OFF', W / 2, LAYOUT.kickOff.y + 30);

  // Difficulty capsules.
  for (const key of ['ROOKIE', 'PRO', 'LEGEND']) {
    const r = LAYOUT.difficulty[key];
    const active = state.difficulty === key;
    const hover = input && input.mouse.x >= r.x && input.mouse.x <= r.x + r.w && input.mouse.y >= r.y && input.mouse.y <= r.y + r.h;
    ctx.fillStyle = active ? 'rgba(255,209,102,0.16)' : 'rgba(11,16,32,0.6)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 20);
    ctx.fill();
    ctx.strokeStyle = active ? COLORS.gold : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = active ? 2 : 1;
    ctx.stroke();
    ctx.fillStyle = active ? COLORS.gold : 'rgba(248,250,252,0.75)';
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.fillText(key, r.x + r.w / 2, r.y + 21);
    if (hover && !active) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  ctx.fillStyle = 'rgba(248,250,252,0.9)';
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText('SOLARIS FC  vs  CRYO UNITED — first to bragging rights in 2:00', W / 2, 508);

  // Key-cap hints along the bottom.
  const hints = [
    ['WASD', 'MOVE'],
    ['SPACE', 'SHOOT / TACKLE'],
    ['SHIFT', 'SPRINT'],
  ];
  let hx = W / 2 - 250;
  ctx.textAlign = 'left';
  for (const [key, label] of hints) {
    ctx.font = 'bold 13px Arial, sans-serif';
    const kw = ctx.measureText(key).width + 18;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    roundRect(ctx, hx, 668, kw, 26, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(key, hx + 9, 682);
    ctx.fillStyle = 'rgba(248,250,252,0.8)';
    ctx.font = '13px Arial, sans-serif';
    ctx.fillText(label, hx + kw + 8, 682);
    ctx.font = 'bold 13px Arial, sans-serif';
    hx += kw + 8 + ctx.measureText(label).width + 42;
  }
}

export function drawGoalBanner(ctx, state) {
  const g = state.goal;
  if (!g) return;
  const team = TEAMS[g.team];
  // Diagonal full-width band sweeping in.
  const progress = clamp(1 - g.timer / 2.4, 0, 1);
  const slide = lerp(-W, 0, Math.min(1, progress * 3));
  ctx.save();
  ctx.translate(slide, 0);
  ctx.translate(W / 2, H / 2 - 30);
  ctx.rotate((-6 * Math.PI) / 180);
  ctx.fillStyle = 'rgba(8,12,26,0.82)';
  ctx.fillRect(-W, -78, W * 2, 156);
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(-W, -78, W * 2, 3);
  ctx.fillRect(-W, 75, W * 2, 3);
  // Speed lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const yy = -60 + i * 17;
    ctx.beginPath();
    ctx.moveTo(-W + 60 + i * 40, yy);
    ctx.lineTo(-W + 260 + i * 40, yy);
    ctx.stroke();
  }
  // GOAL! in gold gradient with a hard shadow.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 900 92px Arial, sans-serif';
  ctx.fillStyle = 'rgba(6,10,24,0.9)';
  ctx.fillText('GOAL!', 5, 8);
  const grad = ctx.createLinearGradient(-220, 0, 220, 0);
  grad.addColorStop(0, '#FFE066');
  grad.addColorStop(1, '#FF9A1F');
  ctx.fillStyle = grad;
  ctx.fillText('GOAL!', 0, 0);
  // Sub-line: scorer + speed.
  ctx.font = 'bold 17px "Courier New", monospace';
  const sub = `${team.name} · #${g.scorer} · ${g.speedKmh} KM/H`;
  const sw = ctx.measureText(sub).width + 36;
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(-sw / 2, 52, sw, 30);
  ctx.fillStyle = '#0B1020';
  ctx.fillText(sub, 0, 68);
  ctx.restore();
}

export function drawCrest(ctx, cx, cy, r, teamKey) {
  const team = TEAMS[teamKey];
  ctx.save();
  ctx.translate(cx, cy);
  // Hexagon shield.
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = teamKey === 'home' ? '#7A130C' : '#062A4A';
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 3;
  ctx.stroke();
  if (teamKey === 'home') {
    // Sunburst: sharp gold rays.
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i;
      const a2 = a + Math.PI / 8;
      ctx.moveTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
      ctx.lineTo(Math.cos(a2) * r * 0.2, Math.sin(a2) * r * 0.2);
      ctx.lineTo(Math.cos(a + Math.PI / 4) * r * 0.62, Math.sin(a + Math.PI / 4) * r * 0.62);
    }
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Ice bolt.
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(4, -r * 0.6);
    ctx.lineTo(-14, 6);
    ctx.lineTo(-2, 6);
    ctx.lineTo(-6, r * 0.6);
    ctx.lineTo(14, -8);
    ctx.lineTo(1, -8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function statBar(ctx, y, label, leftVal, rightVal, leftLabel, rightLabel, invert = false) {
  const cx = W / 2;
  const barW = 190;
  const barY = y + 16;
  ctx.fillStyle = COLORS.muted;
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, y + 8);
  const max = Math.max(leftVal, rightVal, 1);
  const lw = (leftVal / max) * barW;
  const rw = (rightVal / max) * barW;
  // Left bar grows leftward from centre, right bar rightward.
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(cx - barW - 6, barY, barW, 10);
  ctx.fillRect(cx + 6, barY, barW, 10);
  ctx.fillStyle = TEAMS.home.kit;
  ctx.fillRect(cx - 6 - lw, barY, lw, 10);
  ctx.fillStyle = TEAMS.away.kit;
  ctx.fillRect(cx + 6, barY, rw, 10);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(leftLabel, cx - barW - 16, barY + 9);
  ctx.textAlign = 'left';
  ctx.fillText(rightLabel, cx + barW + 16, barY + 9);
}

export function drawEndCard(ctx, state, input) {
  const s = state.endStats;
  if (!s) return;
  const homeWon = s.score.home > s.score.away;
  const drawn = s.score.home === s.score.away;
  // Dim the frozen pitch.
  ctx.fillStyle = 'rgba(11,16,32,0.72)';
  ctx.fillRect(0, 0, W, H);

  const card = LAYOUT.endCard;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 30;
  ctx.fillStyle = 'rgba(13,19,38,0.94)';
  roundRect(ctx, card.x, card.y, card.w, card.h, 16);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = COLORS.glassEdge;
  ctx.lineWidth = 1;
  roundRect(ctx, card.x, card.y, card.w, card.h, 16);
  ctx.stroke();
  // Gold top edge.
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(card.x + 4, card.y, card.w - 8, 3);

  const cx = W / 2;
  const result = drawn ? 'DRAW' : homeWon ? 'VICTORY' : 'DEFEAT';
  ctx.fillStyle = homeWon || drawn ? COLORS.gold : TEAMS.away.kit;
  ctx.font = '900 44px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(result, cx, card.y + 44);
  ctx.fillStyle = COLORS.muted;
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.fillText(`FULL TIME · ${state.difficulty} · PITCHFLARE`, cx, card.y + 76);

  // Crests + score.
  drawCrest(ctx, cx - 150, card.y + 138, 34, 'home');
  drawCrest(ctx, cx + 150, card.y + 138, 34, 'away');
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 52px Arial, sans-serif';
  ctx.fillText(`${s.score.home} — ${s.score.away}`, cx, card.y + 140);
  ctx.fillStyle = 'rgba(248,250,252,0.85)';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText('SOLARIS FC', cx - 150, card.y + 186);
  ctx.fillText('CRYO UNITED', cx + 150, card.y + 186);

  // Four stat bars.
  let sy = card.y + 208;
  statBar(ctx, sy, 'POSSESSION', s.possession.home, s.possession.away, `${s.possession.home}%`, `${s.possession.away}%`);
  statBar(ctx, sy + 40, 'SHOTS', s.shots.home, s.shots.away, String(s.shots.home), String(s.shots.away));
  statBar(ctx, sy + 80, 'ON TARGET', s.onTarget.home, s.onTarget.away, String(s.onTarget.home), String(s.onTarget.away));
  statBar(ctx, sy + 120, 'TACKLES', s.tackles.home, s.tackles.away, String(s.tackles.home), String(s.tackles.away));

  // Buttons below the card.
  const r = LAYOUT.rematch;
  const m = LAYOUT.mainMenu;
  skewButton(ctx, r, COLORS.gold, null, 12);
  ctx.fillStyle = '#0B1020';
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.fillText('REMATCH', r.x + r.w / 2, r.y + 27);
  skewButton(ctx, m, 'rgba(11,16,32,0.7)', 'rgba(255,255,255,0.4)', 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText('MAIN MENU', m.x + m.w / 2, m.y + 27);
}

/** One frame: pitch, actors, particles, then the phase overlay. */
export function render(ctx, state, input, t) {
  ctx.save();
  // Goal punch-in + shake.
  if (state.zoom !== 1 || state.shake > 0) {
    const zx = state.shake > 0 ? (state.rng() - 0.5) * 7 : 0;
    const zy = state.shake > 0 ? (state.rng() - 0.5) * 7 : 0;
    ctx.translate(W / 2 + zx, H / 2 + zy);
    ctx.scale(state.zoom, state.zoom);
    ctx.translate(-W / 2, -H / 2);
  }
  drawPitch(ctx, state, t);
  const user = state.players.find((p) => p.isUser);
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, state, p, t, p === user && state.phase !== 'title');
  drawBall(ctx, state);
  drawParticles(ctx, state);
  ctx.restore();

  if (state.phase === 'play' || state.phase === 'goal') drawHUD(ctx, state, input);
  if (state.phase === 'goal') drawGoalBanner(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state, input, t);
  if (state.phase === 'end') drawEndCard(ctx, state, input);
}
