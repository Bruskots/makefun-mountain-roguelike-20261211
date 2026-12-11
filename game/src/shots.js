// The screenshot scenes behind ?shot=start|play|return|end. Each one plays
// the real rules forward from a fresh world with the autopilot, so the frame
// is what a real game looks like and the same seed always gives the same
// frame. No scene is posed by hand: the pilot walks, fights, scares wolves
// with the torch, and chews herbs, exactly as a player would.
//
//   start  — the title screen over a fresh mountain.
//   play   — an ordinary encounter: a wolf bars the trail, torch in hand.
//   return — the quest is done and the pass has changed on the way back.
//   end    — the run's end, win or death, with its outcome reported.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PLAY_LIMIT = 800;
const RETURN_LIMIT = 4000;
const END_LIMIT = 6000;

function hasWolfNextDoor(world) {
  const p = world.state.player;
  for (const e of world.state.enemies) {
    if (!e.alive || e.kind !== 'wolf') continue;
    if (Math.abs(e.x - p.x) + Math.abs(e.y - p.y) === 1) return true;
  }
  return false;
}

export function stageShot(name, world) {
  if (name === 'start' || (name !== 'play' && name !== 'return' && name !== 'end')) {
    return { screen: SCREEN_TITLE, best: 0 };
  }

  if (name === 'play') {
    // Walk until a wolf stands next to the adventurer (torch already in
    // hand), or the limit runs out — then take the frame as it stands.
    for (let i = 0; i < PLAY_LIMIT; i += 1) {
      if (world.state.over) break;
      if (hasWolfNextDoor(world) && world.hasGear('torch')) break;
      world.autopilotStep(false);
    }
    return { screen: SCREEN_PLAY, best: world.state.player.turns };
  }

  if (name === 'return') {
    // Play until the quest is done — the rockfall fires at that moment —
    // then walk twenty turns down the changed pass.
    for (let i = 0; i < RETURN_LIMIT; i += 1) {
      if (world.state.over || world.state.questDone) break;
      world.autopilotStep(false);
    }
    for (let i = 0; i < 20 && !world.state.over; i += 1) world.autopilotStep(false);
    return { screen: SCREEN_PLAY, best: world.state.player.turns };
  }

  // end: a hurried player — no herbs, no torch scare — until the mountain
  // keeps them or, rarely, lets them home. Either outcome is the shot.
  for (let i = 0; i < END_LIMIT; i += 1) {
    if (world.state.over) break;
    world.autopilotStep(true);
  }
  return { screen: SCREEN_OVER, best: world.state.player.turns };
}
