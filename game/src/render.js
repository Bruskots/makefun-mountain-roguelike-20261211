// Drawing only: the world's state and the current screen in, pixels out.
// The map is drawn glyph by glyph in a monospace font, so the game reads
// as ASCII at a glance; the panel at the right names the seed, the region,
// the quest, the clue and the gear — everything the player needs to decide.
import { COLS, ROWS, CELL, MAP_X, MAP_Y, PANEL_X, PANEL_W, FIELD, FONT, FONT_SMALL, FONT_BIG, PALETTE, REGIONS, GEAR } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const DARK_RADIUS = 4;

function tileColor(glyph) {
  switch (glyph) {
    case '#': return PALETTE.wall;
    case '.': return PALETTE.floor;
    case ',': return PALETTE.green;
    case ':': return PALETTE.floorDim;
    case '=': return PALETTE.cyan;
    case '*': return PALETTE.snow;
    case '~': return PALETTE.blue;
    case 'T': return PALETTE.pine;
    case 'o': return PALETTE.rock;
    case '^': return PALETTE.rock;
    case 'X': return PALETTE.brown;
    case 'A': return PALETTE.magenta;
    default: return PALETTE.floor;
  }
}

function enemyColor(kind) {
  switch (kind) {
    case 'goat': return PALETTE.green;
    case 'crow': return PALETTE.muted;
    case 'wolf': return PALETTE.orange;
    case 'wraith': return PALETTE.cyan;
    case 'troll': return PALETTE.brown;
    case 'beast': return PALETTE.red;
    default: return PALETTE.red;
  }
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, font) {
    context.font = font ?? (size <= 14 ? FONT_SMALL : FONT);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  // Word-wrap `value` to lines of at most `width` characters.
  function wrap(value, width) {
    const words = String(value).split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      if ((line + ' ' + word).trim().length > width && line !== '') {
        lines.push(line);
        line = word;
      } else {
        line = line === '' ? word : `${line} ${word}`;
      }
    }
    if (line !== '') lines.push(line);
    return lines;
  }

  function drawMap(state) {
    const player = state.player;
    const dark = state.tileRegion[player.y][player.x] === 5 && !player.gear.includes('torch');
    context.fillStyle = PALETTE.mapBg;
    context.fillRect(MAP_X - 4, MAP_Y - 18, COLS * CELL.w + 8, ROWS * CELL.h + 22);
    context.font = FONT;
    context.textAlign = 'left';
    context.textBaseline = 'top';
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        const px = MAP_X + x * CELL.w;
        const py = MAP_Y + y * CELL.h;
        if (dark) {
          const dist = Math.abs(x - player.x) + Math.abs(y - player.y);
          if (dist > DARK_RADIUS) continue;
        }
        let glyph = state.tiles[y][x];
        let color = tileColor(glyph);
        if (state.changed[y][x]) {
          // Rubble and new track from the rockfall read as changed ground.
          color = glyph === '#' ? PALETTE.rubble : PALETTE.gold;
        }
        context.fillStyle = color;
        context.fillText(glyph, px, py);
      }
    }
    // Items, then creatures, then the adventurer on top.
    for (const item of state.items) {
      if (item.taken) continue;
      if (dark && Math.abs(item.x - player.x) + Math.abs(item.y - player.y) > DARK_RADIUS) continue;
      context.fillStyle = PALETTE.gold;
      context.fillText(GEAR[item.kind].glyph, MAP_X + item.x * CELL.w, MAP_Y + item.y * CELL.h);
    }
    if (!state.questDone && state.phase === 'out') {
      const q = state.questTile;
      if (!dark || Math.abs(q.x - player.x) + Math.abs(q.y - player.y) <= DARK_RADIUS) {
        context.fillStyle = PALETTE.magenta;
        context.fillText(state.quest.key === 'curse' ? 'A' : '*', MAP_X + q.x * CELL.w, MAP_Y + q.y * CELL.h);
      }
    }
    for (const e of state.enemies) {
      if (!e.alive) continue;
      if (dark && Math.abs(e.x - player.x) + Math.abs(e.y - player.y) > DARK_RADIUS) continue;
      context.fillStyle = enemyColor(e.kind);
      context.fillText(e.glyph, MAP_X + e.x * CELL.w, MAP_Y + e.y * CELL.h);
    }
    context.fillStyle = PALETTE.bright;
    context.fillText('@', MAP_X + player.x * CELL.w, MAP_Y + player.y * CELL.h);
  }

  function adjacentWolf(state) {
    for (const e of state.enemies) {
      if (!e.alive || e.kind !== 'wolf') continue;
      if (Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y) === 1) return e;
    }
    return null;
  }

  function adjacentFoe(state) {
    for (const e of state.enemies) {
      if (!e.alive) continue;
      if (Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y) === 1) return e;
    }
    return null;
  }

  function drawPanel(state, best) {
    const x = PANEL_X;
    const w = PANEL_W;
    context.fillStyle = PALETTE.panelBg;
    context.fillRect(x, 8, w, FIELD.height - 16);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(x, 8, w, FIELD.height - 16);
    let y = 34;
    text('WHEN THE MOUNTAIN CALLS', x + 14, y, 15, PALETTE.gold, 'left', FONT_SMALL);
    y += 26;
    const player = state.player;
    const regionId = state.tileRegion[player.y][player.x] || 1;
    const region = REGIONS[regionId - 1];
    text(`Seed ${state.seed}   Region ${regionId}/9 — ${region.name}`, x + 14, y, 14, PALETTE.text);
    y += 22;
    text(`Phase: ${state.phase === 'out' ? 'CLIMB — reach the quest' : 'RETURN — get home alive'}`, x + 14, y, 14, state.phase === 'out' ? PALETTE.text : PALETTE.red);
    y += 26;
    text(`Quest: ${state.quest.verb}`, x + 14, y, 14, PALETTE.bright);
    y += 20;
    for (const line of wrap(`Clue: ${state.quest.clue}`, 52)) {
      text(line, x + 14, y, 14, PALETTE.muted);
      y += 18;
    }
    y += 6;
    if (state.phase === 'return') {
      text('!! THE PASS HAS CHANGED !!', x + 14, y, 14, PALETTE.red);
      y += 20;
      text('Rockfall sealed the high trail.', x + 14, y, 14, PALETTE.red);
      y += 18;
      text('A goat track opened lower down.', x + 14, y, 14, PALETTE.red);
      y += 24;
    }
    // Health bar, drawn as ASCII blocks.
    const filled = Math.round((player.hp / player.maxHp) * 20);
    text(`HP ${player.hp}/${player.maxHp} [${'#'.repeat(filled)}${'-'.repeat(20 - filled)}]`, x + 14, y, 14, player.hp <= 8 ? PALETTE.red : PALETTE.green);
    y += 22;
    const gearNames = player.gear.map((g) => GEAR[g].name);
    for (const line of wrap(`Gear: ${gearNames.length > 0 ? gearNames.join(', ') : 'none yet'}`, 52)) {
      text(line, x + 14, y, 14, PALETTE.text);
      y += 18;
    }
    y += 2;
    text(`Herbs: ${player.herbs} (U)   Turns: ${player.turns}   Slain: ${player.kills}`, x + 14, y, 14, PALETTE.text);
    y += 20;
    text(`Regions visited: ${[...state.visited].sort((a, b) => a - b).join(', ')}`, x + 14, y, 14, PALETTE.muted);
    y += 26;
    // The ordinary encounter's real choice, spelled out on screen.
    const wolf = adjacentWolf(state);
    const foe = adjacentFoe(state);
    if (wolf) {
      text('A WOLF BARS THE TRAIL!', x + 14, y, 14, PALETTE.orange);
      y += 20;
      if (player.gear.includes('torch')) {
        for (const line of wrap('[T] brandish torch — it flees  ·  bump to fight  ·  [.] wait  ·  step back to the narrows', 52)) {
          text(line, x + 14, y, 14, PALETTE.bright);
          y += 18;
        }
      } else {
        for (const line of wrap('No torch. Bump to fight, [.] wait, or step back to the narrows where only one can reach you.', 52)) {
          text(line, x + 14, y, 14, PALETTE.bright);
          y += 18;
        }
      }
      y += 6;
    } else if (foe) {
      text(`A ${foe.name} is upon you!`, x + 14, y, 14, PALETTE.orange);
      y += 20;
      text('Bump to attack  ·  [.] wait  ·  step back', x + 14, y, 14, PALETTE.bright);
      y += 24;
    }
    text('— Log —', x + 14, y, 14, PALETTE.muted);
    y += 20;
    for (const line of state.log) {
      for (const part of wrap(line, 52)) {
        text(part, x + 14, y, 14, PALETTE.text);
        y += 17;
      }
    }
    y = FIELD.height - 56;
    text('Move: arrows / WASD / HJKL · . wait · T torch · U herb', x + 14, y, 13, PALETTE.muted, 'left', FONT_SMALL);
    text('Art: original ASCII drawn in code — no external assets.', x + 14, y + 18, 13, PALETTE.muted, 'left', FONT_SMALL);
    text(`Best run: ${best} turns survived`, x + 14, y + 36, 13, PALETTE.muted, 'left', FONT_SMALL);
  }

  function drawCenterPanel(title, lines, prompt, titleColor) {
    const width = 640;
    const height = 120 + lines.length * 26;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panelBg;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(x, y, width, height);
    text(title, FIELD.width / 2, y + 52, 30, titleColor ?? PALETTE.bright, 'center', FONT_BIG);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 96 + i * 26, 15, PALETTE.text, 'center', FONT_SMALL);
    }
    text(prompt, FIELD.width / 2, y + height - 30, 15, PALETTE.gold, 'center', FONT_SMALL);
  }

  const TITLE_ART = [
    '              /\\',
    '             /  \\        /\\',
    '            /    \\      /  \\',
    '           /  /\\  \\    /    \\',
    '          /  /  \\  \\  /  /\\  \\',
    '         /  /    \\  \\/  /  \\  \\',
    '        /__/      \\__/  /    \\__\\',
    '  ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~',
  ];

  function drawTitle(state, best) {
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    let y = 130;
    for (const line of TITLE_ART) {
      text(line, FIELD.width / 2, y, 16, PALETTE.snow, 'center');
      y += 22;
    }
    y += 16;
    text('WHEN THE MOUNTAIN CALLS', FIELD.width / 2, y, 30, PALETTE.bright, 'center', FONT_BIG);
    y += 44;
    text('An original ASCII roguelike of nine seeded regions', FIELD.width / 2, y, 15, PALETTE.text, 'center', FONT_SMALL);
    y += 26;
    text(`${state.quest.verb} — ${state.quest.clue}`, FIELD.width / 2, y, 15, PALETTE.gold, 'center', FONT_SMALL);
    y += 40;
    text('Move: arrows / WASD / HJKL (QEZC diagonals)  ·  . wait  ·  T torch  ·  U herb', FIELD.width / 2, y, 15, PALETTE.muted, 'center', FONT_SMALL);
    y += 26;
    text('One @ adventurer. One quest. Gear gates danger. The pass changes behind you.', FIELD.width / 2, y, 15, PALETTE.muted, 'center', FONT_SMALL);
    y += 26;
    text('Death ends the run — and the mountain reports how it ended.', FIELD.width / 2, y, 15, PALETTE.muted, 'center', FONT_SMALL);
    y += 52;
    text('Press SPACE or ENTER to climb', FIELD.width / 2, y, 15, PALETTE.gold, 'center', FONT_SMALL);
    y += 30;
    text('Art: original ASCII drawn in code · No external assets · Best run: ' + best + ' turns', FIELD.width / 2, y, 13, PALETTE.muted, 'center', FONT_SMALL);
  }

  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    drawMap(state);
    drawPanel(state, best);
    if (screen === SCREEN_PAUSED) {
      drawCenterPanel('Paused', ['The mountain waits.'], 'Press P or Space to go on');
    } else if (screen === SCREEN_OVER) {
      const p = state.player;
      const lines = state.won ? [
        `Quest done: ${state.quest.verb} — and you made it home.`,
        `Turns ${p.turns} · Slain ${p.kills} · Regions ${[...state.visited].sort((a, b) => a - b).join(', ')}`,
        `Seed ${state.seed} · HP ${p.hp}/${p.maxHp} · Gear: ${p.gear.map((g) => GEAR[g].name).join(', ') || 'none'}`,
        'Art: original ASCII drawn in code — no external assets.',
      ] : [
        `You died — ${state.deathCause}.`,
        `Turns ${p.turns} · Slain ${p.kills} · Regions ${[...state.visited].sort((a, b) => a - b).join(', ')}`,
        `Seed ${state.seed} · Quest: ${state.quest.verb} (${state.questDone ? 'done, but the way home killed you' : 'unfinished'})`,
        'Art: original ASCII drawn in code — no external assets.',
      ];
      drawCenterPanel(
        state.won ? 'YOU MADE IT HOME' : 'THE MOUNTAIN KEEPS YOU',
        lines,
        'Press ENTER for a new mountain',
        state.won ? PALETTE.gold : PALETTE.red,
      );
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
