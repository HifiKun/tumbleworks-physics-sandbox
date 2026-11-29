// Tumbleworks world: the things a player builds, the challenge around them,
// and the particles (dust, confetti, sparks) that show force.
import { FIELD, STAR } from './config.js';
import {
  addBody, explode, makeBody, makeParticle, makeSpring, makeStick, makeWorld,
  removeBody, stepWorld,
} from './physics.js';
import { makeRng, range } from './rng.js';

export const TOOLS = [
  { id: 'grab', key: '1', label: 'Grab', hint: 'Drag parts around' },
  { id: 'beam', key: '2', label: 'Beam', hint: 'Drag to lay a wooden beam' },
  { id: 'box', key: '3', label: 'Box', hint: 'Click to drop a crate' },
  { id: 'ball', key: '4', label: 'Ball', hint: 'Click to drop a steel ball' },
  { id: 'wheel', key: '5', label: 'Wheel', hint: 'Click to drop a wheel' },
  { id: 'rope', key: '6', label: 'Rope', hint: 'Drag to hang a rope' },
  { id: 'spring', key: '7', label: 'Spring', hint: 'Click two parts to link them' },
  { id: 'pin', key: '8', label: 'Pin', hint: 'Click a part to pin it in place' },
  { id: 'bomb', key: '9', label: 'Bomb', hint: 'Click to blow things apart' },
  { id: 'erase', key: '0', label: 'Erase', hint: 'Click a part to remove it' },
];

export function toolById(id) {
  return TOOLS.find((t) => t.id === id) ?? TOOLS[0];
}

export function makeGame() {
  const world = makeWorld();
  const game = {
    world,
    tool: 'beam',
    partsUsed: 0,
    bestHeight: 0,
    starReached: false,
    starTimer: 0,
    paused: false,
    muted: false,
    dust: [],
    confetti: [],
    sparks: [],
    message: '',
    messageTimer: 0,
    drag: null,
    springFrom: null,
    ghost: null,
    shake: 0,
  };
  buildStarterScene(game);
  return game;
}

function beamBody(x1, y1, x2, y2) {
  const a = makeParticle(x1, y1, 7, 1.2);
  const b = makeParticle(x2, y2, 7, 1.2);
  return makeBody('beam', [a, b], [makeStick(a, b, 0.5)], { width: 14 });
}

function boxBody(x, y, size = 46) {
  const h = size / 2;
  const corners = [
    makeParticle(x - h, y - h, 8, 1.6),
    makeParticle(x + h, y - h, 8, 1.6),
    makeParticle(x + h, y + h, 8, 1.6),
    makeParticle(x - h, y + h, 8, 1.6),
  ];
  const [a, b, c, d] = corners;
  return makeBody('box', corners, [
    makeStick(a, b, 0.35), makeStick(b, c, 0.35), makeStick(c, d, 0.35), makeStick(d, a, 0.35),
    makeStick(a, c, 0.35), makeStick(b, d, 0.35),
  ], { size });
}

function ballBody(x, y, radius = 20) {
  const p = makeParticle(x, y, radius, radius / 8);
  return makeBody('ball', [p], [], { radius });
}

function wheelBody(x, y, radius = 34) {
  const hub = makeParticle(x, y, 8, 2.2);
  const rim = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    rim.push(makeParticle(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, 7, 1));
  }
  const sticks = rim.map((p) => makeStick(hub, p, 0.4));
  for (let i = 0; i < 8; i++) {
    sticks.push(makeStick(rim[i], rim[(i + 1) % 8], 0.4));
  }
  return makeBody('wheel', [hub, ...rim], sticks, { radius });
}

function ropeBody(x1, y1, x2, y2, segments = 8) {
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    pts.push(makeParticle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 4, 0.5, i === 0));
  }
  const sticks = [];
  for (let i = 0; i < segments; i++) sticks.push(makeStick(pts[i], pts[i + 1], 0.9));
  return makeBody('rope', pts, sticks, {});
}

export function spawnToolBody(game, tool, x1, y1, x2, y2) {
  const world = game.world;
  let body = null;
  if (tool === 'beam') {
    if (Math.hypot(x2 - x1, y2 - y1) < 24) return null;
    body = beamBody(x1, y1, x2, y2);
  } else if (tool === 'box') {
    body = boxBody(x1, y1);
  } else if (tool === 'ball') {
    body = ballBody(x1, y1);
  } else if (tool === 'wheel') {
    body = wheelBody(x1, y1);
  } else if (tool === 'rope') {
    if (Math.hypot(x2 - x1, y2 - y1) < 30) return null;
    body = ropeBody(x1, y1, x2, y2);
  }
  if (!body) return null;
  addBody(world, body);
  game.partsUsed += 1;
  return body;
}

export function linkSpring(game, particleA, particleB) {
  if (!particleA || !particleB || particleA === particleB) return null;
  const spring = makeSpring(particleA, particleB, 0.4, 1.1);
  const body = makeBody('spring', [], [spring], {});
  // A spring joins two existing particles, so it owns no particles of its own.
  game.world.constraints.push(spring);
  game.world.bodies.push(body);
  game.partsUsed += 1;
  return body;
}

export function pinParticle(game, particle) {
  if (!particle || particle.pinned) return false;
  particle.pinned = true;
  particle.px = particle.x;
  particle.py = particle.y;
  return true;
}

export function bodyAt(game, x, y) {
  let best = null;
  let bestDist = 34;
  for (const body of game.world.bodies) {
    for (const p of body.particles) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < p.radius + 16 && d < bestDist) {
        best = body;
        bestDist = d;
      }
    }
  }
  return best;
}

export function particleAt(game, x, y) {
  let best = null;
  let bestDist = 26;
  for (const body of game.world.bodies) {
    for (const p of body.particles) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < p.radius + 12 && d < bestDist) {
        best = p;
        bestDist = d;
      }
    }
  }
  return best;
}

export function eraseAt(game, x, y) {
  const body = bodyAt(game, x, y);
  if (!body) return false;
  removeBody(game.world, body);
  return true;
}

export function bombAt(game, x, y) {
  explode(game.world, x, y, 190, 16);
  burstSparks(game, x, y, 26);
  game.shake = 14;
}

export function clearPlayerBodies(game) {
  for (const body of [...game.world.bodies]) removeBody(game.world, body);
  game.partsUsed = 0;
  game.starReached = false;
  game.starTimer = 0;
  buildStarterScene(game);
}

/** A truss: one body whose particles are shared between its sticks, so the
 *  frame holds its shape instead of shearing like loose beams. Points are
 *  {x, y, pinned}; links are [i, j, breakStrain?]. */
export function trussBody(points, links) {
  const particles = points.map((pt) => makeParticle(pt.x, pt.y, 7, 1.2, !!pt.pinned));
  const constraints = links.map(([i, j, bs]) => makeStick(particles[i], particles[j], bs ?? 0.4));
  return makeBody('truss', particles, constraints, { width: 14 });
}

function seesawBody(x1, y, x2) {
  const midX = (x1 + x2) / 2;
  const left = makeParticle(x1, y, 7, 1.2);
  const centre = makeParticle(midX, y, 7, 1.2, true);
  const right = makeParticle(x2, y, 7, 1.2);
  return makeBody('beam', [left, centre, right], [
    makeStick(left, centre, 0.5),
    makeStick(centre, right, 0.5),
  ], { width: 14 });
}

/** A tower truss leaning toward the star: cross-braced every storey, feet
 *  bolted to the ground. Returns the top's position for the next beam. */
export function raiseTowerTruss(game, rng, levels) {
  const ground = FIELD.groundY;
  const storey = 62;
  const points = [];
  const links = [];
  let left = 980;
  let right = 1100;
  for (let i = 0; i <= levels; i++) {
    points.push({ x: left, y: ground - i * storey, pinned: i === 0 });
    points.push({ x: right, y: ground - i * storey, pinned: i === 0 });
    if (i > 0) {
      const below = (i - 1) * 2;
      const here = i * 2;
      links.push([below, here], [below + 1, here + 1]);
      links.push([below, here + 1], [below + 1, here]);
    }
    links.push([i * 2, i * 2 + 1]);
    left += range(rng, -4, 2);
    right += range(rng, -2, 4);
  }
  const tower = trussBody(points, links);
  addBody(game.world, tower);
  game.partsUsed += links.length;
  return { topY: ground - levels * storey, left, right };
}

function buildStarterScene(game) {
  const g = FIELD.groundY;
  // A low wooden trestle the player can build on: one truss, feet bolted
  // down, cross-braced, so the frame stands instead of shearing.
  const trestle = trussBody([
    { x: 180, y: g, pinned: true },
    { x: 330, y: g, pinned: true },
    { x: 180, y: g - 90 },
    { x: 330, y: g - 90 },
    { x: 150, y: g - 92 },
    { x: 360, y: g - 92 },
  ], [
    [0, 2], [1, 3], [2, 3], [4, 2], [3, 5], [0, 3], [1, 2],
  ]);
  addBody(game.world, trestle);
  // Seesaw: a little A-frame truss with a plank pivoting on its pinned apex.
  const frame = trussBody([
    { x: 545, y: g, pinned: true },
    { x: 575, y: g, pinned: true },
    { x: 560, y: g - 62 },
  ], [[0, 2], [1, 2], [0, 1]]);
  addBody(game.world, frame);
  addBody(game.world, seesawBody(470, g - 62, 650));
  addBody(game.world, ballBody(600, g - 110, 18));
  addBody(game.world, boxBody(760, g - 24, 46));
}

/** Step the game one fixed step: physics, challenge, and particles. */
export function stepGame(game, dt) {
  if (!game.paused) {
    stepWorld(game.world, dt);
    // Best height counts only settled parts that have been around a while:
    // a ball flying past the star mid-fall, or one just spawned high up,
    // is not a tower.
    let highest = FIELD.groundY;
    for (const p of game.world.particles) {
      const speed = Math.hypot(p.x - p.px, p.y - p.py) / dt;
      const settled = speed < 80 && (game.world.stepCount - (p.bornStep ?? 0)) > 60;
      if (settled && p.y - p.radius < highest) highest = p.y - p.radius;
    }
    const height = FIELD.groundY - highest;
    if (height > game.bestHeight) game.bestHeight = height;
    // The star counts only when a slow-moving part rests against it for a
    // full second: debris flying past does not win the game. A beam
    // counts as touching when the star's centre comes within its radius
    // of the beam's line.
    const star = STAR;
    let touching = false;
    for (const p of game.world.particles) {
      const speed = Math.hypot(p.x - p.px, p.y - p.py) / dt;
      if (speed < 60 && Math.hypot(p.x - star.x, p.y - star.y) < star.radius + p.radius) touching = true;
    }
    if (!touching) {
      for (const c of game.world.constraints) {
        if (c.broken) continue;
        const speedA = Math.hypot(c.a.x - c.a.px, c.a.y - c.a.py) / dt;
        const speedB = Math.hypot(c.b.x - c.b.px, c.b.y - c.b.py) / dt;
        if (Math.max(speedA, speedB) < 60
          && segmentDistance(c.a.x, c.a.y, c.b.x, c.b.y, star.x, star.y) < star.radius + 8) {
          touching = true;
          break;
        }
      }
    }
    if (touching) {
      game.starContact = (game.starContact ?? 0) + dt;
    } else {
      game.starContact = 0;
    }
    if (game.starContact >= 1.0 && !game.starReached) {
      game.starReached = true;
      game.starTimer = 0;
      burstConfetti(game, star.x, star.y);
      setMessage(game, 'STAR REACHED! Your tower touched the star!');
    }
    if (game.starReached) game.starTimer += dt;
    if (game.world.lastImpact && game.world.lastImpact.strength > 12) {
      burstDust(game, game.world.lastImpact.x, game.world.lastImpact.y, Math.floor(game.world.lastImpact.strength / 6));
      game.world.lastImpact = null;
    } else {
      game.world.lastImpact = null;
    }
  }
  if (game.messageTimer > 0) game.messageTimer -= dt;
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 30);
  updateParticles(game.dust, dt, 0.94, 220);
  updateParticles(game.confetti, dt, 0.985, 160);
  updateParticles(game.sparks, dt, 0.96, 420);
}

function segmentDistance(x1, y1, x2, y2, px, py) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy || 0.0001;
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

export function setMessage(game, text) {
  game.message = text;
  game.messageTimer = 3.5;
}

function updateParticles(list, dt, drag, gravity) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.vy += gravity * dt;
    p.vx *= drag;
    p.vy *= drag;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    p.spin += p.spinSpeed * dt;
    if (p.life <= 0 || p.y > FIELD.groundY + 30) list.splice(i, 1);
  }
}

export function burstDust(game, x, y, count) {
  const rng = makeRng((Date.now() % 100000) + count);
  for (let i = 0; i < count; i++) {
    game.dust.push({
      x, y: y - 4,
      vx: range(rng, -70, 70), vy: range(rng, -120, -10),
      radius: range(rng, 3, 8), life: range(rng, 0.8, 1.6), spin: 0, spinSpeed: 0,
    });
  }
}

export function burstConfetti(game, x, y) {
  const rng = makeRng(20261129);
  const colors = ['#ffd94d', '#e84c6f', '#4f9cf7', '#58c472', '#e07840', '#9b7ede'];
  for (let i = 0; i < 90; i++) {
    game.confetti.push({
      x, y,
      vx: range(rng, -260, 260), vy: range(rng, -380, -40),
      radius: range(rng, 4, 8), life: range(rng, 1.6, 3.2),
      spin: range(rng, 0, 6), spinSpeed: range(rng, -9, 9),
      color: colors[i % colors.length],
    });
  }
}

export function burstSparks(game, x, y, count) {
  const rng = makeRng((Date.now() % 100000) + 7);
  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    const speed = range(rng, 120, 420);
    game.sparks.push({
      x, y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      radius: range(rng, 2, 4), life: range(rng, 0.3, 0.7), spin: 0, spinSpeed: 0,
    });
  }
}
