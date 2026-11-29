// Tumbleworks renderer: everything is drawn on one canvas, toolbar and HUD
// included, so every screenshot shows the game exactly as the player sees it.
import { FIELD, FLAG, FONT, PALETTE, STAR, STATUSBAR, TOOLBAR } from './config.js';
import { TOOLS } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const TOOL_COLORS = {
  grab: '#e8dcc0', beam: '#c98f4a', box: '#e07840', ball: '#4f9cf7',
  wheel: '#3d4451', rope: '#e8dcc0', spring: '#e84c6f', pin: '#ffd94d',
  bomb: '#2b2f36', erase: '#e5534b',
};

/** Layout of the toolbar buttons, in logical pixels. */
export function toolbarButtons() {
  const buttons = [];
  const width = 112;
  const gap = 8;
  let x = 12;
  for (const tool of TOOLS) {
    buttons.push({ ...tool, x, y: 8, width, height: 48 });
    x += width + gap;
  }
  return buttons;
}

export function drawGame(ctx, game, screen, best) {
  ctx.save();
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  }
  drawSky(ctx);
  drawFlag(ctx);
  drawGround(ctx);
  drawBodies(ctx, game);
  drawParticles(ctx, game);
  drawStar(ctx, game);
  drawGhost(ctx, game);
  ctx.restore();
  drawToolbar(ctx, game);
  drawStatusBar(ctx, game, best);
  if (screen === SCREEN_TITLE) drawTitleCard(ctx);
  if (game.starReached) drawStarBanner(ctx, game);
  if (game.messageTimer > 0) drawMessage(ctx, game);
}

function drawSky(ctx) {
  const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  gradient.addColorStop(0, PALETTE.skyTop);
  gradient.addColorStop(0.55, PALETTE.skyMid);
  gradient.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Sun with a soft halo, tucked in the corner clear of the star.
  ctx.fillStyle = 'rgba(255, 217, 77, 0.35)';
  ctx.beginPath();
  ctx.arc(1196, 62, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(1196, 62, 33, 0, Math.PI * 2);
  ctx.fill();
  // Drifting clouds.
  ctx.fillStyle = PALETTE.cloud;
  drawCloud(ctx, 210, 110, 1);
  drawCloud(ctx, 640, 70, 0.7);
  drawCloud(ctx, 930, 190, 0.85);
}

function drawCloud(ctx, x, y, scale) {
  ctx.beginPath();
  ctx.arc(x, y, 26 * scale, 0, Math.PI * 2);
  ctx.arc(x + 28 * scale, y + 4 * scale, 20 * scale, 0, Math.PI * 2);
  ctx.arc(x - 28 * scale, y + 6 * scale, 18 * scale, 0, Math.PI * 2);
  ctx.fill();
}

function drawFlag(ctx) {
  ctx.strokeStyle = '#5d554b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(FLAG.x, FLAG.y);
  ctx.lineTo(FLAG.x, FLAG.y - FLAG.height);
  ctx.stroke();
  ctx.fillStyle = '#e84c6f';
  ctx.beginPath();
  ctx.moveTo(FLAG.x, FLAG.y - FLAG.height);
  ctx.lineTo(FLAG.x + 64, FLAG.y - FLAG.height + 16);
  ctx.lineTo(FLAG.x, FLAG.y - FLAG.height + 32);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2b2f36';
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('START', FLAG.x + 8, FLAG.y - FLAG.height - 12);
}

function drawStar(ctx, game) {
  const pulse = game.starReached ? 1 + Math.sin(game.starTimer * 6) * 0.12 : 1 + Math.sin(Date.now() / 500) * 0.05;
  const radius = STAR.radius * pulse;
  ctx.save();
  ctx.translate(STAR.x, STAR.y);
  ctx.fillStyle = 'rgba(255, 217, 77, 0.3)';
  ctx.beginPath();
  ctx.arc(0, 0, radius + 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.sun;
  ctx.strokeStyle = '#c79a1d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#2b2f36';
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('REACH THE STAR', STAR.x, STAR.y - STAR.radius - 14);
}

function drawGround(ctx) {
  ctx.fillStyle = PALETTE.ground;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  ctx.fillStyle = PALETTE.groundTop;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, 10);
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, 6);
  // A stone platform on the right for launching balls.
  ctx.fillStyle = PALETTE.platform;
  ctx.fillRect(880, FIELD.groundY - 58, 200, 58);
  ctx.fillStyle = PALETTE.platformEdge;
  ctx.fillRect(880, FIELD.groundY - 58, 200, 8);
}

function drawBodies(ctx, game) {
  for (const body of game.world.bodies) {
    if (body.kind === 'beam') drawBeam(ctx, body);
    else if (body.kind === 'box') drawBox(ctx, body);
    else if (body.kind === 'ball') drawBall(ctx, body);
    else if (body.kind === 'wheel') drawWheel(ctx, body);
    else if (body.kind === 'rope') drawRope(ctx, body);
    else if (body.kind === 'spring') drawSpring(ctx, body);
    else if (body.kind === 'truss') drawTruss(ctx, body);
  }
}

/** A truss draws each of its unbroken sticks as a wooden beam segment. */
function drawTruss(ctx, body) {
  for (const stick of body.constraints) {
    if (stick.broken) continue;
    const { a, b } = stick;
    ctx.save();
    ctx.strokeStyle = PALETTE.beamEdge;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.beam;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.fillStyle = PALETTE.beamEdge;
    ctx.beginPath();
    ctx.arc(a.x, a.y, 3, 0, Math.PI * 2);
    ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawBeam(ctx, body) {
  const [a, b] = body.particles;
  ctx.save();
  ctx.strokeStyle = body.broken ? '#a34d24' : PALETTE.beamEdge;
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.strokeStyle = body.broken ? '#c98f4a' : PALETTE.beam;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  // Wood grain dots at the ends.
  ctx.fillStyle = PALETTE.beamEdge;
  ctx.beginPath();
  ctx.arc(a.x, a.y, 3, 0, Math.PI * 2);
  ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBox(ctx, body) {
  const pts = body.particles;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = PALETTE.box;
  ctx.fill();
  ctx.strokeStyle = PALETTE.boxEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Cross planks so the crate reads as built, not flat.
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  ctx.lineTo(pts[2].x, pts[2].y);
  ctx.moveTo(pts[1].x, pts[1].y);
  ctx.lineTo(pts[3].x, pts[3].y);
  ctx.stroke();
  ctx.restore();
}

function drawBall(ctx, body) {
  const p = body.particles[0];
  ctx.save();
  ctx.fillStyle = PALETTE.ballEdge;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius + 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ball;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.arc(p.x - p.radius * 0.35, p.y - p.radius * 0.4, p.radius * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWheel(ctx, body) {
  const hub = body.particles[0];
  const rim = body.particles.slice(1);
  ctx.save();
  ctx.strokeStyle = PALETTE.wheelEdge;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(hub.x, hub.y, body.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.wheel;
  ctx.beginPath();
  ctx.arc(hub.x, hub.y, body.radius - 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c9ced6';
  ctx.lineWidth = 3;
  for (const p of rim) {
    ctx.beginPath();
    ctx.moveTo(hub.x, hub.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.accent;
  ctx.beginPath();
  ctx.arc(hub.x, hub.y, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRope(ctx, body) {
  ctx.save();
  ctx.strokeStyle = PALETTE.rope;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const pts = body.particles;
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
  ctx.fillStyle = '#8f6230';
  for (const p of pts) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSpring(ctx, body) {
  const c = body.constraints[0];
  if (!c || c.broken) return;
  const { a, b } = c;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  ctx.save();
  ctx.strokeStyle = PALETTE.spring;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  const coils = 7;
  for (let i = 1; i < coils; i++) {
    const t = i / coils;
    const side = i % 2 === 0 ? 1 : -1;
    ctx.lineTo(a.x + dx * t + nx * side * 10, a.y + dy * t + ny * side * 10);
  }
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.restore();
}

function drawParticles(ctx, game) {
  for (const p of game.dust) {
    ctx.fillStyle = 'rgba(160, 140, 110, 0.7)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of game.sparks) {
    ctx.fillStyle = '#ffb03a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of game.confetti) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.spin);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.radius, -p.radius / 2, p.radius * 2, p.radius);
    ctx.restore();
  }
}

function drawGhost(ctx, game) {
  const ghost = game.ghost;
  if (!ghost) return;
  ctx.save();
  ctx.strokeStyle = PALETTE.ghost;
  ctx.fillStyle = PALETTE.ghost;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ghost.x1, ghost.y1);
  ctx.lineTo(ghost.x2, ghost.y2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(ghost.x2, ghost.y2, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawToolbar(ctx, game) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, FIELD.width, TOOLBAR.height);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, TOOLBAR.height - 2, FIELD.width, 2);
  for (const button of toolbarButtons()) {
    const active = game.tool === button.id;
    ctx.fillStyle = active ? PALETTE.accent : '#2c3648';
    roundRect(ctx, button.x, button.y, button.width, button.height, 8);
    ctx.fill();
    if (active) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      roundRect(ctx, button.x, button.y, button.width, button.height, 8);
      ctx.stroke();
    }
    drawToolIcon(ctx, button);
    ctx.fillStyle = active ? '#2b2f36' : PALETTE.text;
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(button.label, button.x + button.width / 2, button.y + 40);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.fillText(button.key, button.x + button.width - 12, button.y + 15);
  }
}

function drawToolIcon(ctx, button) {
  const cx = button.x + button.width / 2;
  const cy = button.y + 20;
  ctx.save();
  ctx.strokeStyle = TOOL_COLORS[button.id] ?? '#fff';
  ctx.fillStyle = TOOL_COLORS[button.id] ?? '#fff';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  if (button.id === 'grab') {
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 6, cy + 6);
    ctx.lineTo(cx + 13, cy + 13);
    ctx.stroke();
  } else if (button.id === 'beam') {
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy + 6);
    ctx.lineTo(cx + 14, cy - 6);
    ctx.stroke();
  } else if (button.id === 'box') {
    ctx.strokeRect(cx - 9, cy - 9, 18, 18);
  } else if (button.id === 'ball') {
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (button.id === 'wheel') {
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (button.id === 'rope') {
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 10);
    ctx.quadraticCurveTo(cx, cy + 14, cx + 12, cy - 10);
    ctx.stroke();
  } else if (button.id === 'spring') {
    ctx.beginPath();
    ctx.moveTo(cx - 13, cy);
    for (let i = 1; i < 6; i++) {
      ctx.lineTo(cx - 13 + i * 5, cy + (i % 2 === 0 ? -6 : 6));
    }
    ctx.lineTo(cx + 13, cy);
    ctx.stroke();
  } else if (button.id === 'pin') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 10);
    ctx.lineTo(cx + 7, cy + 4);
    ctx.lineTo(cx - 7, cy + 4);
    ctx.closePath();
    ctx.fill();
  } else if (button.id === 'bomb') {
    ctx.beginPath();
    ctx.arc(cx, cy + 2, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 5, cy - 6);
    ctx.lineTo(cx + 11, cy - 12);
    ctx.stroke();
  } else if (button.id === 'erase') {
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy - 8);
    ctx.lineTo(cx + 8, cy + 8);
    ctx.moveTo(cx + 8, cy - 8);
    ctx.lineTo(cx - 8, cy + 8);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStatusBar(ctx, game, best) {
  const y = FIELD.height - STATUSBAR.height;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, y, FIELD.width, STATUSBAR.height);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'left';
  const height = Math.round(game.bestHeight);
  const starHeight = Math.round(FIELD.groundY - STAR.y);
  ctx.fillText(`HEIGHT ${height}px  /  STAR ${starHeight}px`, 14, y + 22);
  ctx.fillText(`PARTS ${game.partsUsed}`, 330, y + 22);
  ctx.fillText(`BEST ${Math.round(best)}px`, 470, y + 22);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `14px ${FONT}`;
  ctx.textAlign = 'right';
  const tool = TOOLS.find((t) => t.id === game.tool);
  ctx.fillText(`${tool.label}: ${tool.hint}   •   SPACE pause   •   R reset   •   C clear`, FIELD.width - 14, y + 22);
}

function drawTitleCard(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(20, 28, 40, 0.55)';
  ctx.fillRect(0, TOOLBAR.height, FIELD.width, FIELD.height - TOOLBAR.height - STATUSBAR.height);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 72px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('TUMBLEWORKS', FIELD.width / 2, 250);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('A physics sandbox — build it, break it, reach the star', FIELD.width / 2, 296);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `20px ${FONT}`;
  ctx.fillText('Pick a tool above, drag beams, stack crates, roll wheels —', FIELD.width / 2, 348);
  ctx.fillText('then build a tower tall enough to touch the golden star.', FIELD.width / 2, 376);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('Click anywhere to start building', FIELD.width / 2, 440);
  ctx.restore();
}

function drawStarBanner(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(20, 28, 40, 0.8)';
  roundRect(ctx, FIELD.width / 2 - 300, 92, 600, 64, 12);
  ctx.fill();
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `bold 30px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('★ STAR REACHED! ★', FIELD.width / 2, 133);
  ctx.restore();
}

function drawMessage(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(20, 28, 40, 0.85)';
  roundRect(ctx, FIELD.width / 2 - 260, FIELD.height - 96, 520, 40, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 18px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(game.message, FIELD.width / 2, FIELD.height - 70);
  ctx.restore();
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}
