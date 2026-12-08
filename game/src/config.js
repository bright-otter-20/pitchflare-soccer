// PITCHFLARE — shared constants: colours, pitch geometry, teams, difficulty.
// Written for the make.fun best-soccer-game bounty. All art is original vector
// work drawn on canvas; no assets, no network.

export const W = 1280;
export const H = 720;

// The pitch lives inside the stands; goals sit on its left / right edges.
export const PITCH = { x: 112, y: 92, w: 1056, h: 556 };
export const GOAL = { half: 74, depth: 26 }; // goal-mouth half height, net depth
export const MATCH_SECONDS = 120;

export const COLORS = {
  night: '#0B1020',
  stand: '#151E36',
  crowdDim: '#2A3759',
  crowdGold: '#FFD166',
  grassLight: '#1E8E5A',
  grassDark: '#177A4C',
  apron: '#115E3B',
  line: 'rgba(241,247,244,0.88)',
  goalFrame: '#F8FAFC',
  net: 'rgba(216,230,224,0.45)',
  homeKit: '#FF4D3D',
  homeTrim: '#FFE066',
  homeEdge: '#8F1D14',
  awayKit: '#00C2FF',
  awayTrim: '#FFFFFF',
  awayEdge: '#004E7A',
  ball: '#FFFFFF',
  ballMark: '#1A2238',
  ballShadow: 'rgba(0,0,0,0.35)',
  trailFrom: '#FFE066',
  trailTo: '#FF4D3D',
  glass: 'rgba(11,16,32,0.84)',
  glassEdge: 'rgba(255,255,255,0.16)',
  gold: '#FFD166',
  ink: '#F8FAFC',
  muted: '#94A3B8',
  stamina: '#22E58B',
  staminaLow: '#FF4D6D',
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'SOLARIS FC',
    short: 'SOL',
    kit: COLORS.homeKit,
    trim: COLORS.homeTrim,
    edge: COLORS.homeEdge,
    attackDir: 1, // attacks the right-hand goal
    crest: 'sun',
  },
  away: {
    key: 'away',
    name: 'CRYO UNITED',
    short: 'CRY',
    kit: COLORS.awayKit,
    trim: COLORS.awayTrim,
    edge: COLORS.awayEdge,
    attackDir: -1, // attacks the left-hand goal
    crest: 'bolt',
  },
};

// Difficulty tunes AI speed / reaction and the player's shot assist.
export const DIFFICULTY = {
  ROOKIE: { label: 'ROOKIE', aiSpeed: 0.82, aiReact: 0.55, gkReach: 0.8 },
  PRO: { label: 'PRO', aiSpeed: 1.0, aiReact: 0.8, gkReach: 1.0 },
  LEGEND: { label: 'LEGEND', aiSpeed: 1.14, aiReact: 1.0, gkReach: 1.18 },
};
export const DIFFICULTY_ORDER = ['ROOKIE', 'PRO', 'LEGEND'];

// Squad numbers and home-formation anchor spots (fractions of the pitch).
// The player drives SOL #9; in the title demo every shirt is AI-driven.
export const SQUAD = [
  { num: 1, role: 'GK', fx: 0.04, fy: 0.5 },
  { num: 4, role: 'DF', fx: 0.26, fy: 0.24 },
  { num: 5, role: 'MF', fx: 0.42, fy: 0.72 },
  { num: 8, role: 'FW', fx: 0.58, fy: 0.3 },
  { num: 9, role: 'FW', fx: 0.62, fy: 0.58 },
];
export const PLAYER_NUM = 9;

// Physics tuning.
export const TUNE = {
  playerSpeed: 265,
  sprintMult: 1.55,
  accel: 2600,
  friction: 0.86,
  ballFriction: 0.985,
  ballStop: 6,
  dribbleGap: 15,
  tackleRange: 34,
  tackleCooldown: 0.9,
  shotMin: 420,
  shotMax: 980,
  chargeTime: 0.9,
  passSpeed: 560,
  stealChance: 0.62,
  gkSpeed: 300,
};
