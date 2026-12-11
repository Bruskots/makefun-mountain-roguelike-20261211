// Boot and the one loop. The game is turn-based: a key press is one turn,
// the world answers, and the renderer paints what is there. Screens:
// title, play, paused, game over.
//
// ?seed=N fixes the mountain. ?shot=start|play|return|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY } from './config.js';
import { createWorld } from './world.js';
import { ACT_CONFIRM, ACT_HELP, ACT_HERB, ACT_TORCH, ACT_WAIT, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts one visit.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  let screen = SCREEN_TITLE;
  let best = readBest();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    screen = SCREEN_PLAY;
    announce(`Playing. ${world.state.quest.verb}. ${world.state.quest.clue}`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.player.turns > best) {
      best = world.state.player.turns;
      saveBest(best);
    }
    announce(world.state.won ? 'You made it home.' : `You died — ${world.state.deathCause}.`);
  }

  // One key press may be a move, an action, or a screen change.
  function handleInput() {
    const move = input.takeMove();
    const actions = input.takeActions();
    if (screen === SCREEN_TITLE) {
      if (actions & (ACT_CONFIRM | ACT_WAIT) || move) startGame();
      return;
    }
    if (screen === SCREEN_OVER) {
      if (actions & (ACT_CONFIRM | ACT_WAIT)) {
        window.location.search = `?seed=${Math.floor(Math.random() * 4294967296)}`;
      }
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & (ACT_CONFIRM | ACT_WAIT | ACT_HELP)) screen = SCREEN_PLAY;
      return;
    }
    if (actions & ACT_HELP) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (move) {
      world.tryMove(move[0], move[1]);
    } else if (actions & ACT_TORCH) {
      world.brandishTorch();
    } else if (actions & ACT_HERB) {
      world.useHerb();
    } else if (actions & ACT_WAIT) {
      world.wait();
    } else {
      return;
    }
    if (world.state.over) endGame();
  }

  function frame() {
    requestAnimationFrame(frame);
    handleInput();
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('When the Mountain Calls. Press Space or Enter to climb.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
