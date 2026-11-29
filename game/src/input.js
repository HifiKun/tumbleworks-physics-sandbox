// Tumbleworks input: mouse and keyboard, mapped into the 1280x720 logical
// field the renderer uses, so clicks land where the player sees them.
import { FIELD, TOOLBAR } from './config.js';
import { toolbarButtons } from './render.js';
import {
  bodyAt, bombAt, clearPlayerBodies, eraseAt, linkSpring, particleAt,
  pinParticle, setMessage, spawnToolBody, toolById,
} from './world.js';
import { playBoom, playPop, playSnap } from './audio.js';

export function attachInput(canvas, game, audio, onFirstClick) {
  const state = { mouseDown: false, startX: 0, startY: 0, grabbed: null, moved: false };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  function toolbarHit(x, y) {
    if (y > TOOLBAR.height) return null;
    for (const button of toolbarButtons()) {
      if (x >= button.x && x <= button.x + button.width && y >= button.y && y <= button.y + button.height) {
        return button;
      }
    }
    return null;
  }

  canvas.addEventListener('pointerdown', (event) => {
    const { x, y } = toLogical(event);
    onFirstClick();
    const button = toolbarHit(x, y);
    if (button) {
      game.tool = button.id;
      game.springFrom = null;
      game.ghost = null;
      return;
    }
    state.mouseDown = true;
    state.moved = false;
    state.startX = x;
    state.startY = y;
    if (game.tool === 'grab') {
      state.grabbed = particleAt(game, x, y);
    } else if (game.tool === 'spring') {
      const p = particleAt(game, x, y);
      if (p && game.springFrom && game.springFrom !== p) {
        linkSpring(game, game.springFrom, p);
        game.springFrom = null;
        playSnap(audio);
      } else if (p) {
        game.springFrom = p;
      }
    } else if (game.tool === 'pin') {
      if (pinParticle(game, particleAt(game, x, y))) playSnap(audio);
    } else if (game.tool === 'bomb') {
      bombAt(game, x, y);
      playBoom(audio);
    } else if (game.tool === 'erase') {
      eraseAt(game, x, y);
    } else if (game.tool === 'box' || game.tool === 'ball' || game.tool === 'wheel') {
      if (spawnToolBody(game, game.tool, x, y, x, y)) playPop(audio);
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    const { x, y } = toLogical(event);
    if (!state.mouseDown) return;
    if (Math.hypot(x - state.startX, y - state.startY) > 6) state.moved = true;
    if (game.tool === 'grab' && state.grabbed) {
      state.grabbed.x = x;
      state.grabbed.y = y;
      state.grabbed.px = x;
      state.grabbed.py = y;
    } else if (game.tool === 'beam' || game.tool === 'rope') {
      game.ghost = { x1: state.startX, y1: state.startY, x2: x, y2: y };
    }
  });

  canvas.addEventListener('pointerup', (event) => {
    const { x, y } = toLogical(event);
    if (state.mouseDown && (game.tool === 'beam' || game.tool === 'rope')) {
      if (state.moved && spawnToolBody(game, game.tool, state.startX, state.startY, x, y)) {
        playPop(audio);
      }
      game.ghost = null;
    }
    state.mouseDown = false;
    state.grabbed = null;
  });

  canvas.addEventListener('pointerleave', () => {
    state.mouseDown = false;
    state.grabbed = null;
    game.ghost = null;
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === ' ') {
      event.preventDefault();
      game.paused = !game.paused;
      setMessage(game, game.paused ? 'Paused — press SPACE to resume' : 'Resumed');
    } else if (event.key === 'r' || event.key === 'R') {
      clearPlayerBodies(game);
      setMessage(game, 'Fresh scene — build something tall!');
    } else if (event.key === 'c' || event.key === 'C') {
      clearPlayerBodies(game);
    } else if (event.key === 'm' || event.key === 'M') {
      audio.enabled = !audio.enabled;
    } else {
      const match = { id: null };
      for (const t of ['grab', 'beam', 'box', 'ball', 'wheel', 'rope', 'spring', 'pin', 'bomb', 'erase']) {
        const def = toolById(t);
        if (event.key === def.key) match.id = t;
      }
      if (match.id) {
        game.tool = match.id;
        game.springFrom = null;
        game.ghost = null;
      }
    }
  });

  return state;
}

/** Used by the screenshot scenes: find the body nearest a point. */
export function pickBody(game, x, y) {
  return bodyAt(game, x, y);
}
