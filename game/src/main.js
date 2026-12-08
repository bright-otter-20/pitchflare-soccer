// PITCHFLARE — entry point. Boots the match, runs the loop, and stages
// screenshot scenes from ?shot=<title|play|goal|end>&seed=N. In shot mode the
// world is staged once and then only rendered, so the capture is the staged
// frame; in normal play the loop ticks the simulation at real time.

import { H, W } from './config.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { createMatch } from './state.js';
import { stageShot } from './shots.js';
import { updateWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const input = createInput(canvas);
const state = createMatch('PRO');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shotSeed = Number.parseInt(params.get('seed') ?? '7', 10) || 7;

let shotMode = false;
if (shotName) {
  try {
    stageShot(state, shotName, shotSeed);
    shotMode = true;
  } catch (err) {
    console.error(err);
  }
}

let last = performance.now();
let t = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  t += dt;
  if (!shotMode) updateWorld(state, input, dt);
  render(ctx, state, input, t);
  if (!window.__pitchflare) window.__pitchflare = { state, ready: false, shot: shotName };
  window.__pitchflare.ready = true;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
