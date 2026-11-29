// Tumbleworks — tuning numbers, palette and world layout in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 648 };

/** Fixed simulation step: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;
/** Constraint solver passes per step; more passes = stiffer stacks. */
export const SOLVER_PASSES = 5;
/** Verlet gravity, px/s^2, and the per-step speed cap that stops tunnelling. */
export const GRAVITY = 1500;
export const MAX_SPEED = 1400;
/** Global air drag applied to every particle each step. */
export const DRAG = 0.9985;
/** Restitution of balls and boxes against the ground. */
export const BOUNCE = 0.32;
/** Half-thickness of a stick for particle collisions: beams are solid. */
export const STICK_RADIUS = 6;
/** Friction applied when a particle slides along the ground. */
export const GROUND_FRICTION = 0.86;

export const STAR = { x: 1064, y: 150, radius: 34 };
export const FLAG = { x: 118, y: FIELD.groundY, height: 210 };

export const TOOLBAR = { height: 64 };
export const STATUSBAR = { height: 34 };

export const PALETTE = {
  skyTop: '#7ec8f2',
  skyMid: '#bfe6fb',
  skyBottom: '#fdf3d8',
  sun: '#ffd94d',
  cloud: '#ffffff',
  ground: '#8a6b46',
  groundTop: '#a8835a',
  grass: '#5da24a',
  platform: '#7d7468',
  platformEdge: '#5d554b',
  beam: '#c98f4a',
  beamEdge: '#8f6230',
  plank: '#d9a75e',
  box: '#e07840',
  boxEdge: '#a34d24',
  ball: '#4f9cf7',
  ballEdge: '#2b63ad',
  wheel: '#3d4451',
  wheelEdge: '#22262e',
  rope: '#e8dcc0',
  spring: '#e84c6f',
  pin: '#ffd94d',
  ghost: 'rgba(255, 255, 255, 0.55)',
  panel: 'rgba(20, 28, 40, 0.88)',
  panelEdge: '#3b4a61',
  text: '#f4f7fb',
  muted: '#aeb9c9',
  accent: '#ffd94d',
  danger: '#e5534b',
  good: '#58c472',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best height is kept between visits (this browser only). */
export const BEST_KEY = 'tumbleworks.bestHeight';
