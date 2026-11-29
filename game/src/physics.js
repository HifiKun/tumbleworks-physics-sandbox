// Tumbleworks physics: a small Verlet engine. Every solid is a set of
// particles joined by distance constraints (sticks) or elastic constraints
// (springs). Structures hold together because the solver relaxes every
// constraint several times a step; they collapse because a stick snaps when
// it is stretched past its breaking strain, and a joint breaks when its
// particles are pulled too far apart.
//
// Fixed step, substeps and a speed cap keep fast bodies from tunnelling
// through the ground or each other (physics-tuning: speed / tick rate must
// stay below the thinnest wall the body can hit).
import { BOUNCE, DRAG, FIELD, GRAVITY, MAX_SPEED, SOLVER_PASSES, STEP, STICK_RADIUS } from './config.js';

let nextParticleId = 1;
let nextBodyId = 1;
let nextConstraintId = 1;

export function makeParticle(x, y, radius, mass, pinned = false) {
  return {
    id: nextParticleId++,
    x, y, px: x, py: y,
    radius, mass: Math.max(mass, 0.01),
    invMass: pinned ? 0 : 1 / Math.max(mass, 0.01),
    pinned,
  };
}

export function makeStick(a, b, breakStrain = 0.45) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return {
    id: nextConstraintId++,
    kind: 'stick',
    a, b,
    rest: Math.hypot(dx, dy),
    breakStrain,
    broken: false,
  };
}

export function makeSpring(a, b, stiffness = 0.35, breakStrain = 0.9) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return {
    id: nextConstraintId++,
    kind: 'spring',
    a, b,
    rest: Math.hypot(dx, dy),
    stiffness,
    breakStrain,
    broken: false,
  };
}

/** A body is one thing the player built or spawned: its particles, its
 *  constraints, how it looks, and whether it is still in one piece. */
export function makeBody(kind, particles, constraints, extra = {}) {
  return {
    id: nextBodyId++,
    kind,
    particles,
    constraints,
    broken: false,
    sleeping: false,
    ...extra,
  };
}

export function makeWorld() {
  return {
    particles: [],
    constraints: [],
    bodies: [],
    gravity: GRAVITY,
    wind: 0,
    time: 0,
    stepCount: 0,
    /** Latest hard impact, for sound and dust: {x, y, strength}. */
    lastImpact: null,
  };
}

export function addBody(world, body) {
  world.bodies.push(body);
  for (const p of body.particles) {
    p.bornStep = world.stepCount;
    world.particles.push(p);
  }
  for (const c of body.constraints) world.constraints.push(c);
  return body;
}

export function removeBody(world, body) {
  world.bodies = world.bodies.filter((b) => b !== body);
  const keep = new Set();
  for (const b of world.bodies) {
    for (const p of b.particles) keep.add(p.id);
    for (const c of b.constraints) keep.add(c.id);
  }
  world.particles = world.particles.filter((p) => keep.has(p.id));
  world.constraints = world.constraints.filter((c) => keep.has(c.id));
}

/** One fixed step of the simulation. */
export function stepWorld(world, dt = STEP) {
  const substeps = 2;
  const sub = dt / substeps;
  for (let s = 0; s < substeps; s++) {
    integrate(world, sub);
    for (let pass = 0; pass < SOLVER_PASSES; pass++) {
      solveConstraints(world);
    }
    collideParticles(world);
    collideSticks(world);
    collideGround(world);
  }
  world.time += dt;
  world.stepCount += 1;
}

function integrate(world, dt) {
  const gravityStep = world.gravity * dt * dt;
  for (const p of world.particles) {
    if (p.pinned) {
      p.px = p.x;
      p.py = p.y;
      continue;
    }
    const vx = (p.x - p.px) * DRAG + world.wind * dt * dt;
    const vy = (p.y - p.py) * DRAG;
    // Cap the per-step displacement so nothing tunnels through thin walls.
    const cappedVx = clampSpeed(vx, dt);
    const cappedVy = clampSpeed(vy + gravityStep, dt);
    p.px = p.x;
    p.py = p.y;
    p.x += cappedVx;
    p.y += cappedVy;
  }
}

function clampSpeed(v, dt) {
  const limit = MAX_SPEED * dt;
  if (v > limit) return limit;
  if (v < -limit) return -limit;
  return v;
}

function solveConstraints(world) {
  for (const c of world.constraints) {
    if (c.broken) continue;
    const { a, b } = c;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const strain = (dist - c.rest) / c.rest;
    if (strain > c.breakStrain) {
      c.broken = true;
      const body = world.bodies.find((bd) => bd.constraints.includes(c));
      if (body) body.broken = true;
      continue;
    }
    const pull = c.kind === 'spring'
      ? (dist - c.rest) * c.stiffness * 0.5
      : (dist - c.rest) * 0.5;
    const offsetX = (dx / dist) * pull;
    const offsetY = (dy / dist) * pull;
    const totalInv = a.invMass + b.invMass;
    if (totalInv === 0) continue;
    const aShare = a.invMass / totalInv;
    const bShare = b.invMass / totalInv;
    a.x += offsetX * aShare * 2;
    a.y += offsetY * aShare * 2;
    b.x -= offsetX * bShare * 2;
    b.y -= offsetY * bShare * 2;
  }
}

/** Push overlapping particles apart (circle vs circle). */
function collideParticles(world) {
  const list = world.particles;
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minDist = a.radius + b.radius;
      const distSq = dx * dx + dy * dy;
      if (distSq >= minDist * minDist || distSq === 0) continue;
      const dist = Math.sqrt(distSq);
      const overlap = (minDist - dist) / dist;
      const totalInv = a.invMass + b.invMass;
      if (totalInv === 0) continue;
      const pushX = dx * overlap * 0.5;
      const pushY = dy * overlap * 0.5;
      a.x -= pushX * (a.invMass / totalInv) * 2;
      a.y -= pushY * (a.invMass / totalInv) * 2;
      b.x += pushX * (b.invMass / totalInv) * 2;
      b.y += pushY * (b.invMass / totalInv) * 2;
      const impact = Math.abs((a.x - a.px) - (b.x - b.px)) + Math.abs((a.y - a.py) - (b.y - b.py));
      if (impact > 6) {
        world.lastImpact = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: Math.min(impact, 30) };
      }
    }
  }
}

/** Push particles out of sticks (treated as capsules), so boxes and balls
 *  rest on beams instead of falling through them. A particle never collides
 *  with its own body's sticks. The particle takes most of the push and the
 *  stick's ends take the rest, so a heavy load still sags the beam. */
function collideSticks(world) {
  for (const c of world.constraints) {
    if (c.broken) continue;
    const { a, b } = c;
    const owner = world.bodies.find((bd) => bd.constraints.includes(c));
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const lenSq = abx * abx + aby * aby || 0.0001;
    for (const p of world.particles) {
      if (owner && owner.particles.includes(p)) continue;
      if (p === a || p === b) continue;
      let t = ((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const cx = a.x + abx * t;
      const cy = a.y + aby * t;
      const dx = p.x - cx;
      const dy = p.y - cy;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const minDist = p.radius + STICK_RADIUS;
      if (dist >= minDist) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = minDist - dist;
      p.x += nx * overlap * 0.7;
      p.y += ny * overlap * 0.7;
      const pushA = overlap * 0.3 * (1 - t);
      const pushB = overlap * 0.3 * t;
      a.x -= nx * pushA * (a.invMass > 0 ? 1 : 0);
      a.y -= ny * pushA * (a.invMass > 0 ? 1 : 0);
      b.x -= nx * pushB * (b.invMass > 0 ? 1 : 0);
      b.y -= ny * pushB * (b.invMass > 0 ? 1 : 0);
    }
  }
}

function collideGround(world) {
  for (const p of world.particles) {
    if (p.pinned) continue;
    if (p.y + p.radius > FIELD.groundY) {
      const vy = p.y - p.py;
      p.y = FIELD.groundY - p.radius;
      // Bounce back a fraction of the incoming speed, and bleed off slide.
      p.py = p.y + vy * BOUNCE;
      p.px = p.x - (p.x - p.px) * 0.86;
      if (Math.abs(vy) > 9) {
        world.lastImpact = { x: p.x, y: FIELD.groundY, strength: Math.min(Math.abs(vy), 30) };
      }
    }
    if (p.x - p.radius < 0) {
      p.x = p.radius;
    } else if (p.x + p.radius > FIELD.width) {
      p.x = FIELD.width - p.radius;
    }
    if (p.y - p.radius < 0) {
      p.y = p.radius;
    }
  }
}

/** The highest point any particle of the world reaches, in pixels above ground. */
export function worldHeight(world) {
  let top = FIELD.groundY;
  for (const p of world.particles) {
    if (p.y - p.radius < top) top = p.y - p.radius;
  }
  return FIELD.groundY - top;
}

/** Apply an explosion: a radial impulse that also snaps nearby sticks. */
export function explode(world, x, y, radius, power) {
  for (const p of world.particles) {
    if (p.pinned) continue;
    const dx = p.x - x;
    const dy = p.y - y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist > radius) continue;
    const falloff = 1 - dist / radius;
    const push = power * falloff;
    p.px -= (dx / dist) * push;
    p.py -= (dy / dist) * push;
  }
  for (const c of world.constraints) {
    const mx = (c.a.x + c.b.x) / 2;
    const my = (c.a.y + c.b.y) / 2;
    if (Math.hypot(mx - x, my - y) < radius * 0.6) c.broken = true;
  }
  world.lastImpact = { x, y, strength: 30 };
}
