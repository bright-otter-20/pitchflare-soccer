// Match state: creation, kickoff reset and the per-team stat book.
// A match is one object; every module reads it, nobody keeps a second copy.

import { MATCH_SECONDS, PITCH, SQUAD, TEAMS } from './config.js';

export function makePlayer(team, spec, isUser) {
  return {
    team: team.key,
    num: spec.num,
    role: spec.role,
    homeX: spec.fx, // formation anchor, pitch fractions
    homeY: spec.fy,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    face: team.attackDir,
    isUser: !!isUser,
    boost: 100,
    tackleCd: 0,
    dive: 0, // goalkeeper dive timer, >0 while mid-dive
    diveDir: 0,
    slide: 0, // slide-tackle animation timer
    slideDir: 0,
    hasBall: false,
    stumble: 0,
  };
}

function placeSquad(teamKey) {
  const team = TEAMS[teamKey];
  return SQUAD.map((spec) => {
    const p = makePlayer(team, spec, teamKey === 'home' && spec.num === 9);
    // Away mirrors the formation: they defend the left goal.
    const fx = teamKey === 'home' ? spec.fx : 1 - spec.fx;
    p.x = PITCH.x + fx * PITCH.w;
    p.y = PITCH.y + spec.fy * PITCH.h;
    p.face = team.attackDir;
    return p;
  });
}

export function createMatch(difficulty = 'PRO') {
  const state = {
    phase: 'title', // title | play | goal | end
    difficulty,
    rng: Math.random,
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    // Stats feed the full-time card: possession seconds, shots, on target, tackles.
    stats: {
      home: { possession: 0, shots: 0, onTarget: 0, tackles: 0 },
      away: { possession: 0, shots: 0, onTarget: 0, tackles: 0 },
    },
    players: [...placeSquad('home'), ...placeSquad('away')],
    ball: { x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: 'home', trail: [] },
    kickoffTeam: 'home',
    goal: null, // { team, scorer, speedKmh, timer } while the GOAL banner shows
    freeze: 0, // hit-stop timer after a goal
    shake: 0, // camera shake timer
    zoom: 1, // camera zoom (goal moment punch-in)
    particles: [],
    confetti: [],
    charge: 0, // player shot charge 0..1
    charging: false,
    message: '',
    demoTime: 0,
    demo: true, // title screen: both teams AI, clock frozen
    endStats: null,
  };
  // Formation spots come from the module constants; resetKickoff below puts
  // the ball on the centre spot and the taker over it.
  resetKickoff(state, 'home');
  return state;
}

/** Put everyone on their formation spots and the ball on the centre spot. */
export function resetKickoff(state, teamKey) {
  state.kickoffTeam = teamKey;
  for (const p of state.players) {
    const fx = p.team === 'home' ? p.homeX : 1 - p.homeX;
    p.x = PITCH.x + fx * PITCH.w;
    p.y = PITCH.y + p.homeY * PITCH.h;
    p.vx = 0;
    p.vy = 0;
    p.face = TEAMS[p.team].attackDir;
    p.hasBall = false;
    p.dive = 0;
    p.slide = 0;
    p.stumble = 0;
  }
  // The kickoff taker stands over the ball.
  const taker = state.players.find(
    (p) => p.team === teamKey && p.num === (teamKey === 'home' ? 9 : 8),
  );
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  if (taker) {
    taker.x = cx - TEAMS[teamKey].attackDir * 26;
    taker.y = cy + 8;
    taker.hasBall = true;
  }
  state.ball.x = cx;
  state.ball.y = cy;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.z = 0;
  state.ball.vz = 0;
  state.ball.owner = taker ?? null;
  state.ball.lastTouch = teamKey;
  state.ball.trail.length = 0;
}

/** Clear every transient celebration so a fresh scene starts clean. */
export function clearCelebration(state) {
  state.goal = null;
  state.freeze = 0;
  state.shake = 0;
  state.zoom = 1;
  state.particles.length = 0;
  state.confetti.length = 0;
  state.charge = 0;
  state.charging = false;
}

/** Snapshot the stats for the full-time card. */
export function snapshotEndStats(state) {
  const s = state.stats;
  const homePoss = s.home.possession + s.away.possession > 0
    ? Math.round((s.home.possession / (s.home.possession + s.away.possession)) * 100)
    : 50;
  state.endStats = {
    score: { ...state.score },
    possession: { home: homePoss, away: 100 - homePoss },
    shots: { home: s.home.shots, away: s.away.shots },
    onTarget: { home: s.home.onTarget, away: s.away.onTarget },
    tackles: { home: s.home.tackles, away: s.away.tackles },
  };
}
