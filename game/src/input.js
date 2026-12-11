// Keyboard input for a turn-based game. Movement keys are held state read
// once per turn; action keys (wait, torch, herb, confirm) are queued as
// one-shot flags and taken once, so a press between two turns is never
// lost and never counted twice.

export const ACT_WAIT = 1;
export const ACT_TORCH = 2;
export const ACT_HERB = 4;
export const ACT_CONFIRM = 8;
export const ACT_HELP = 16;

const MOVE = {
  ArrowUp: [0, -1], KeyW: [0, -1], KeyK: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1], KeyJ: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], KeyH: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0], KeyL: [1, 0],
  KeyQ: [-1, -1], KeyE: [1, -1], KeyZ: [-1, 1], KeyC: [1, 1],
  Numpad7: [-1, -1], Numpad9: [1, -1], Numpad1: [-1, 1], Numpad3: [1, 1],
  Numpad8: [0, -1], Numpad2: [0, 1], Numpad4: [-1, 0], Numpad6: [1, 0],
};

export function createInput() {
  let queuedMove = null;
  let actions = 0;

  function onKey(event) {
    if (event.repeat) return;
    const move = MOVE[event.code];
    if (move) {
      queuedMove = move;
      event.preventDefault();
      return;
    }
    if (event.code === 'Period' || event.code === 'Numpad5' || event.code === 'Space') {
      actions |= ACT_WAIT;
      event.preventDefault();
    } else if (event.code === 'KeyT') {
      actions |= ACT_TORCH;
      event.preventDefault();
    } else if (event.code === 'KeyU') {
      actions |= ACT_HERB;
      event.preventDefault();
    } else if (event.code === 'Enter') {
      actions |= ACT_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'Slash' || event.code === 'KeyH') {
      // '?' (Shift+/) opens help; H doubles as west in roguelike keys, so
      // only Shift+/ opens help from the play screen. P and Escape pause.
      if (event.code === 'Slash') actions |= ACT_HELP;
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      actions |= ACT_HELP;
      event.preventDefault();
    }
  }

  window.addEventListener('keydown', onKey);

  return {
    /** The next queued step [dx, dy], or null when the player has not moved. */
    takeMove() {
      const move = queuedMove;
      queuedMove = null;
      return move;
    },
    /** The one-shot actions since the last call, as ACT_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
