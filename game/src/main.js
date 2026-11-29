// Tumbleworks boot: fixed-step loop, canvas scaling, and the ?shot= scenes
// the screenshots are taken from.
import { BEST_KEY, FIELD, STEP } from './config.js';
import { drawGame } from './render.js';
import { makeGame, setMessage, stepGame } from './world.js';
import { attachInput } from './input.js';
import { makeAudio, playChime, playThud } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? 1);

const game = makeGame();
const audio = makeAudio();
let best = 0;
try {
  best = Number(window.localStorage.getItem(BEST_KEY) ?? 0) || 0;
} catch {
  best = 0;
}

let screen = 'play';
let started = false;

if (shotName) {
  const staged = stageShot(shotName, game);
  screen = staged.screen;
  best = Math.max(best, staged.best);
  drawFrame();
  window.__shotReady = true;
} else {
  screen = 'title';
  attachInput(canvas, game, audio, () => {
    if (!started) {
      started = true;
      screen = 'play';
      setMessage(game, 'Build a tower to the star — drag beams with tool 2!');
    }
  });
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    const elapsed = Math.min((now - last) / 1000, 0.1);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      const wasReached = game.starReached;
      const impact = game.world.lastImpact;
      stepGame(game, STEP);
      if (game.starReached && !wasReached) playChime(audio);
      if (impact && impact.strength > 14) playThud(audio, impact.strength);
      accumulator -= STEP;
    }
    drawFrame();
    if (game.bestHeight > best) {
      best = game.bestHeight;
      try {
        window.localStorage.setItem(BEST_KEY, String(Math.round(best)));
      } catch {
        // Storage unavailable (private mode): best height just is not kept.
      }
    }
    requestAnimationFrame(frame);
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  requestAnimationFrame(frame);
}

function resizeCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
}

function drawFrame() {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  drawGame(ctx, game, screen, best);
  status.textContent = `Tumbleworks. Height ${Math.round(game.bestHeight)} pixels. Parts ${game.partsUsed}. ${game.starReached ? 'Star reached!' : 'Reach the star.'}`;
}

// Keep the seed visible for the shot runner (deterministic scenes).
void seed;
