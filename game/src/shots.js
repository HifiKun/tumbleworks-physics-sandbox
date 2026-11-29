// The screenshot scenes behind ?shot=start|build|collapse|win. Each one plays
// the real rules forward from a fresh world for a fixed number of steps with a
// fixed seed, so the frame is what a real game looks like and the same seed
// always gives the same frame.
import { FIELD, STAR, STEP } from './config.js';
import { explode } from './physics.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { burstConfetti, makeGame, raiseTowerTruss, spawnToolBody, stepGame } from './world.js';
import { makeRng, range } from './rng.js';

const BUILD_SECONDS = 14;
const COLLAPSE_SECONDS = 0.7;

function scatterBalls(game, rng, count, xMin, xMax) {
  for (let i = 0; i < count; i++) {
    spawnToolBody(game, 'ball', range(rng, xMin, xMax), range(rng, 120, 300), 0, 0);
  }
}

/**
 * Set `game` to the named scene (start, build, collapse or win; any other
 * name is start) and return the screen to draw over it.
 */
export function stageShot(name, game) {
  const rng = makeRng(20261129);
  if (name === 'build') {
    const tower = raiseTowerTruss(game, rng, 6);
    spawnToolBody(game, 'box', 1040, tower.topY - 30, 0, 0);
    spawnToolBody(game, 'wheel', 700, 200, 0, 0);
    scatterBalls(game, rng, 3, 420, 560);
    game.tool = 'beam';
    game.ghost = { x1: tower.left, y1: tower.topY, x2: tower.right, y2: tower.topY };
    for (let i = 0; i < BUILD_SECONDS / STEP; i++) stepGame(game, STEP);
    game.ghost = { x1: tower.left, y1: tower.topY, x2: tower.right, y2: tower.topY };
    return { screen: SCREEN_PLAY, best: game.bestHeight };
  }
  if (name === 'collapse') {
    const tower = raiseTowerTruss(game, rng, 7);
    spawnToolBody(game, 'ball', 700, 140, 0, 0);
    spawnToolBody(game, 'ball', 820, 90, 0, 0);
    for (let i = 0; i < 4 / STEP; i++) stepGame(game, STEP);
    // A bomb blows the tower's middle out: the frame folds mid-collapse.
    explode(game.world, 1040, 430, 170, 12);
    for (let i = 0; i < COLLAPSE_SECONDS / STEP; i++) stepGame(game, STEP);
    game.tool = 'bomb';
    return { screen: SCREEN_PLAY, best: game.bestHeight };
  }
  if (name === 'win') {
    const tower = raiseTowerTruss(game, rng, 8);
    spawnToolBody(game, 'box', 1040, tower.topY - 30, 0, 0);
    spawnToolBody(game, 'wheel', 700, 200, 0, 0);
    scatterBalls(game, rng, 2, 420, 560);
    for (let i = 0; i < BUILD_SECONDS / STEP; i++) stepGame(game, STEP);
    // The tower stands against the star by now; refresh the confetti so
    // the celebration is still in the air for the screenshot.
    burstConfetti(game, STAR.x, STAR.y);
    for (let i = 0; i < 0.4 / STEP; i++) stepGame(game, STEP);
    return { screen: SCREEN_OVER, best: game.bestHeight };
  }
  // start: the title card over the starter scene, a few seconds in.
  scatterBalls(game, rng, 2, 700, 900);
  for (let i = 0; i < 5 / STEP; i++) stepGame(game, STEP);
  return { screen: SCREEN_TITLE, best: 0 };
}
