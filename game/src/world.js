// The mountain: a seeded pass of nine connected regions, one @ adventurer,
// one quest, gear that gates danger, and a pass that changes behind you.
// No drawing and no browser in here: the world is pure state and rules, so
// it can be played, staged and tested from plain Node as well as the page.
//
// Tiles: '#' rock wall, ' ' open void (outside the map), 'X' chasm,
// and each region's floor glyph. Rubble from the rockfall is '#' too, but
// remembered in `changed` so the renderer can paint it red.
import {
  COLS, ROWS, PLAYER, HERB_HEAL, TORCH_SCARE_TURNS,
  STORM_EVERY_TURNS, STORM_DAMAGE, SLIP_CHANCE, SLIP_DAMAGE,
  REGIONS, QUESTS, GEAR, GEAR_PLACEMENT, ENEMIES, SPAWNS,
} from './config.js';
import { createRandom, rollInt, pick, shuffle } from './random.js';

export const EV_PICKUP = 1;
export const EV_HIT = 2;
export const EV_QUEST = 4;
export const EV_DEAD = 8;
export const EV_WIN = 16;
export const EV_CHANGED = 32;

// Region rectangles: 3 across, 3 down. Region r sits at grid (col, row).
export function regionRect(id) {
  const col = (id - 1) % 3;
  const row = Math.floor((id - 1) / 3);
  const w = Math.floor(COLS / 3);
  const h = Math.floor(ROWS / 3);
  return { x0: col * w + 1, y0: row * h + 1, x1: (col + 1) * w - 1, y1: (row + 1) * h - 1 };
}

export function regionAt(x, y) {
  const col = Math.min(2, Math.floor(x / (COLS / 3)));
  const row = Math.min(2, Math.floor(y / (ROWS / 3)));
  return row * 3 + col + 1;
}

export function createWorld(seed) {
  const random = createRandom(seed);
  const quest = QUESTS[seed % QUESTS.length];
  // The grid of glyphs, the per-tile region, and the tiles the rockfall changed.
  const tiles = [];
  const tileRegion = [];
  const changed = [];
  for (let y = 0; y < ROWS; y += 1) {
    tiles.push(new Array(COLS).fill('#'));
    tileRegion.push(new Array(COLS).fill(0));
    changed.push(new Array(COLS).fill(false));
  }

  // Corridors, kept so the rockfall can seal named ones later.
  // key "a-b" (a<b) -> list of [x, y] tiles.
  const corridors = new Map();
  function corridorKey(a, b) {
    return a < b ? `${a}-${b}` : `${b}-${a}`;
  }

  function carveCorridor(a, b, tilesList) {
    corridors.set(corridorKey(a, b), tilesList);
    for (const [x, y] of tilesList) {
      if (x > 0 && y > 0 && x < COLS - 1 && y < ROWS - 1) {
        tiles[y][x] = '.';
        tileRegion[y][x] = 0;
      }
    }
  }

  function carveHorizontal(y, x0, x1) {
    const list = [];
    const step = x0 <= x1 ? 1 : -1;
    for (let x = x0; x !== x1 + step; x += step) list.push([x, y]);
    return list;
  }

  function carveVertical(x, y0, y1) {
    const list = [];
    const step = y0 <= y1 ? 1 : -1;
    for (let y = y0; y !== y1 + step; y += step) list.push([x, y]);
    return list;
  }

  // Carve the nine regions, then join neighbours with passes.
  for (const region of REGIONS) {
    const r = regionRect(region.id);
    for (let y = r.y0; y <= r.y1; y += 1) {
      for (let x = r.x0; x <= r.x1; x += 1) {
        tiles[y][x] = region.floor;
        tileRegion[y][x] = region.id;
      }
    }
  }
  // Passes between neighbours, each at a seeded height/column. On the bottom
  // row the two passes are set deliberately: 7-8 crosses above Storm Shelf's
  // chasm, 8-9 below it, so any road east through the shelf must cross ice
  // water — the chasm — and only a rope gets you over.
  const passRows = [4, 15, 26];
  const passCols = [13, 38, 63];
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      const a = row * 3 + col + 1;
      const b = a + 1;
      const ra = regionRect(a);
      const rb = regionRect(b);
      let y = passRows[row] + rollInt(random, 3) - 1;
      if (row === 2 && col === 0) y = regionRect(7).y0 + 1;
      if (row === 2 && col === 1) y = regionRect(8).y0 + 7;
      carveCorridor(a, b, carveHorizontal(y, ra.x1, rb.x0));
    }
  }
  for (let col = 0; col < 3; col += 1) {
    for (let row = 0; row < 2; row += 1) {
      const a = row * 3 + col + 1;
      const b = a + 3;
      const ra = regionRect(a);
      const rb = regionRect(b);
      const x = passCols[col] + rollInt(random, 3) - 1;
      carveCorridor(a, b, carveVertical(x, ra.y1, rb.y0));
    }
  }

  // Scatter the flavour of each region: pines, boulders, water, snow.
  function scatter(regionId, glyph, count) {
    const r = regionRect(regionId);
    for (let n = 0; n < count; n += 1) {
      const x = r.x0 + rollInt(random, r.x1 - r.x0 + 1);
      const y = r.y0 + rollInt(random, r.y1 - r.y0 + 1);
      tiles[y][x] = glyph;
    }
  }
  scatter(2, 'T', 14);
  scatter(2, 'o', 4);
  scatter(3, 'o', 6);
  scatter(4, '~', 5);
  scatter(4, 'o', 3);
  scatter(5, 'o', 5);
  scatter(6, 'o', 4);
  scatter(7, '^', 5);
  scatter(7, 'o', 5);
  scatter(8, '*', 10);
  scatter(9, '^', 6);

  // The chasm: a band across Storm Shelf (region 8) that only a rope crosses.
  // It sits between the shelf's north pass and its south one, so the Summit
  // road runs through it.
  {
    const r = regionRect(8);
    const chasmY = r.y0 + 4;
    for (let x = r.x0; x <= r.x1; x += 1) tiles[chasmY][x] = 'X';
    // Leave the corridor tiles through it alone: the chasm is the band
    // itself, crossed tile by tile with a rope.
  }
  // A second chasm guards the Summit itself (region 9): the beast dens
  // south of it, so both roads to the Summit — from the Icefall and from
  // the Storm Shelf — must cross on a rope.
  {
    const r = regionRect(9);
    const chasmY = r.y0 + 3;
    for (let x = r.x0; x <= r.x1; x += 1) tiles[chasmY][x] = 'X';
  }

  // The quest's target tile, placed by hand so the clue can name it truly.
  let questTile = null;
  if (quest.key === 'relic') {
    const r = regionRect(7);
    questTile = { x: r.x0 + 4, y: r.y0 + 2 };
    tiles[questTile.y][questTile.x] = '*'; // the relic glints under the stone
  } else if (quest.key === 'curse') {
    const r = regionRect(5);
    questTile = { x: Math.floor((r.x0 + r.x1) / 2), y: Math.floor((r.y0 + r.y1) / 2) };
    tiles[questTile.y][questTile.x] = 'A'; // the altar
  } else {
    const r = regionRect(9);
    questTile = { x: r.x1 - 3, y: r.y0 + 6 };
    // Clear ground for the cairn: a scattered peak ('^') here would leave
    // the beast standing on an unwalkable tile no road can ever reach,
    // and the climb would stall waiting for a fight that cannot happen.
    tiles[questTile.y][questTile.x] = ':';
  }

  // The start: Base Camp's fire pit, bottom-left of region 1.
  const startRect = regionRect(1);
  const start = { x: startRect.x0 + 2, y: startRect.y1 - 1 };

  function randomFloorTile(regionId) {
    const r = regionRect(regionId);
    for (let tries = 0; tries < 200; tries += 1) {
      const x = r.x0 + rollInt(random, r.x1 - r.x0 + 1);
      const y = r.y0 + rollInt(random, r.y1 - r.y0 + 1);
      const glyph = tiles[y][x];
      if (glyph !== '#' && glyph !== 'X' && glyph !== '~' && glyph !== 'T' && glyph !== '^') {
        return { x, y };
      }
    }
    return { x: (r.x0 + r.x1) >> 1, y: (r.y0 + r.y1) >> 1 };
  }

  // Gear, one tile each, in its fixed region.
  const items = [];
  for (const placement of GEAR_PLACEMENT) {
    const at = randomFloorTile(placement.region);
    if (at.x === start.x && at.y === start.y) continue;
    items.push({ kind: placement.gear, x: at.x, y: at.y, taken: false });
  }

  // Creatures, seeded counts per region, never on the start tile.
  const enemies = [];
  function spawnEnemy(kind, x, y) {
    const base = ENEMIES[kind];
    enemies.push({
      kind, glyph: base.glyph, name: base.name,
      x, y, hp: base.hp, maxHp: base.hp, atk: base.atk,
      sight: base.sight, scared: 0, alive: true,
    });
  }
  for (const region of REGIONS) {
    for (const [kind, count] of SPAWNS[region.id] ?? []) {
      const n = count + (random() < 0.35 ? 1 : 0);
      for (let i = 0; i < n; i += 1) {
        const at = randomFloorTile(region.id);
        if (at.x === start.x && at.y === start.y) continue;
        spawnEnemy(kind, at.x, at.y);
      }
    }
  }
  // The beast, when it is the quest, waits at the summit cairn.
  if (quest.key === 'beast') {
    spawnEnemy('beast', questTile.x, questTile.y);
  }

  const player = {
    x: start.x, y: start.y, hp: PLAYER.hp, maxHp: PLAYER.hp,
    gear: [], herbs: 0, kills: 0, turns: 0,
  };
  const state = {
    seed, quest, questTile, tiles, tileRegion, changed, corridors,
    items, enemies, player, start,
    phase: 'out', // 'out' to the quest, 'return' back to Base Camp
    questDone: false,
    over: false, won: false, deathCause: '',
    visited: new Set([1]),
    stormRegions: new Set([8]),
    log: [],
  };

  function log(message) {
    state.log.push(message);
    if (state.log.length > 6) state.log.shift();
  }

  function hasGear(name) {
    return player.gear.includes(name);
  }

  function tileAt(x, y) {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return '#';
    return tiles[y][x];
  }

  function enemyAt(x, y) {
    for (const e of enemies) if (e.alive && e.x === x && e.y === y) return e;
    return null;
  }

  function itemAt(x, y) {
    for (const item of items) if (!item.taken && item.x === x && item.y === y) return item;
    return null;
  }

  // Walkable for the player. Chasm needs a rope; water, pines and peaks
  // block everyone; enemies never cross a chasm at all.
  function walkable(x, y, forPlayer) {
    const t = tileAt(x, y);
    if (t === '#' || t === '~' || t === 'T' || t === '^') return false;
    if (t === 'X') return forPlayer && hasGear('rope');
    return true;
  }

  function regionDanger(id) {
    if (state.stormRegions.has(id)) return 'storm';
    return REGIONS[id - 1].danger;
  }

  function playerRegion() {
    return regionAt(player.x, player.y);
  }

  function attackBonus() {
    return hasGear('pick') ? 2 : 0;
  }

  function damagePlayer(amount, cause) {
    player.hp -= amount;
    state.deathCause = cause;
    if (player.hp <= 0) {
      player.hp = 0;
      state.over = true;
      state.won = false;
      log(`You die — ${cause}. The mountain keeps its silence.`);
    }
  }

  function killEnemy(e) {
    e.alive = false;
    player.kills += 1;
    log(`You slay the ${e.name}. (${player.kills} slain)`);
    if (e.kind === 'beast' && state.quest.key === 'beast' && !state.questDone) {
      completeQuest();
    }
  }

  function attackEnemy(e) {
    const dmg = PLAYER.atk + attackBonus() + rollInt(random, 3);
    e.hp -= dmg;
    log(`You strike the ${e.name} for ${dmg}. (HP ${Math.max(0, e.hp)})`);
    if (e.hp <= 0) killEnemy(e);
  }

  function pickUp(item) {
    item.taken = true;
    if (item.kind === 'herb') {
      player.herbs += 1;
      log(`You gather mountain herb. (Herbs: ${player.herbs} — press U to chew one)`);
    } else {
      player.gear.push(item.kind);
      log(`You take the ${GEAR[item.kind].name}. ${GEAR[item.kind].blurb}`);
    }
  }

  function checkQuestTile() {
    if (state.questDone || state.phase !== 'out') return;
    if (player.x !== questTile.x || player.y !== questTile.y) return;
    if (state.quest.key === 'relic') {
      completeQuest();
    } else if (state.quest.key === 'curse') {
      if (hasGear('moonbell')) completeQuest();
      else log('The altar is cold and silent. It wants the Moonbell (Region 3).');
    }
  }

  function completeQuest() {
    state.questDone = true;
    state.phase = 'return';
    log(state.quest.done);
    log('Now get back to Base Camp (Region 1) alive.');
    changePass();
  }

  // The mountain answers the quest: rockfall seals the high trail, a new
  // goat track opens lower down, fresh wraiths crawl out, and the storm
  // spreads to the Icefall. The way back is never the way up.
  function changePass() {
    for (const key of ['3-6', '6-9']) {
      const list = corridors.get(key) ?? [];
      for (const [x, y] of list) {
        tiles[y][x] = '#';
        changed[y][x] = true;
      }
      // A plug of rubble around the corridor's middle, so the seal reads
      // on the map instead of hiding in a one-tile wall.
      const mid = list[Math.floor(list.length / 2)];
      if (mid) {
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            const x = mid[0] + dx;
            const y = mid[1] + dy;
            if (x <= 0 || y <= 0 || x >= COLS - 1 || y >= ROWS - 1) continue;
            if ((x === questTile.x && y === questTile.y) || (x === start.x && y === start.y)) continue;
            if (tiles[y][x] !== '#') {
              tiles[y][x] = '#';
              changed[y][x] = true;
            }
          }
        }
      }
    }
    const r5 = regionRect(5);
    const r6 = regionRect(6);
    const newPassY = r5.y1 - 1;
    for (let x = r5.x1 - 2; x <= r6.x0 + 2; x += 1) {
      tiles[newPassY][x] = '.';
      changed[newPassY][x] = true;
    }
    corridors.set('5-6-new', [[r5.x1, newPassY], [r6.x0, newPassY]]);
    for (let i = 0; i < 3; i += 1) {
      const at = randomFloorTile(playerRegion());
      spawnEnemy('wraith', at.x, at.y);
    }
    state.stormRegions.add(6);
    log('ROCKFALL! The high trail is sealed. A goat track opens lower down.');
    log('The pass has changed — find another way down.');
  }

  function stormTick() {
    const danger = regionDanger(playerRegion());
    if (danger === 'storm' && !hasGear('cloak') && player.turns > 0 && player.turns % STORM_EVERY_TURNS === 0) {
      log(`The storm bites through your clothes. (-${STORM_DAMAGE} HP)`);
      damagePlayer(STORM_DAMAGE, 'frozen by the storm');
    }
  }

  function iceStep() {
    if (tileAt(player.x, player.y) !== '=') return;
    if (hasGear('crampons')) return;
    if (random() < SLIP_CHANCE) {
      const options = [];
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (dx === 0 && dy === 0) continue;
          if (walkable(player.x + dx, player.y + dy, true) && !enemyAt(player.x + dx, player.y + dy)) {
            options.push([dx, dy]);
          }
        }
      }
      if (options.length > 0) {
        const [dx, dy] = pick(random, options);
        player.x += dx;
        player.y += dy;
      }
      log(`You slip on the ice! (-${SLIP_DAMAGE} HP — Crampons would hold you)`);
      damagePlayer(SLIP_DAMAGE, 'a slip on the ice');
    }
  }

  function enemyTurn() {
    for (const e of enemies) {
      if (!e.alive || state.over) continue;
      if (e.scared > 0) {
        e.scared -= 1;
        const dx = Math.sign(e.x - player.x);
        const dy = Math.sign(e.y - player.y);
        const nx = e.x + dx;
        const ny = e.y + dy;
        if (walkable(nx, ny, false) && !enemyAt(nx, ny) && !(nx === player.x && ny === player.y)) {
          e.x = nx;
          e.y = ny;
        }
        continue;
      }
      const dist = Math.abs(e.x - player.x) + Math.abs(e.y - player.y);
      // The beast guards its den: once a climber sets foot on the Summit
      // it hunts them down, sight or no sight. Otherwise it would wander
      // off its cairn and a careful climber could wait there forever.
      const beastHunt = e.kind === 'beast' && playerRegion() === 9;
      if (dist > e.sight && !beastHunt) {
        // Wander: a step in a random direction, staying on walkable ground.
        if (random() < 0.5) {
          const dx = rollInt(random, 3) - 1;
          const dy = rollInt(random, 3) - 1;
          const nx = e.x + dx;
          const ny = e.y + dy;
          if (walkable(nx, ny, false) && !enemyAt(nx, ny) && !(nx === player.x && ny === player.y)) {
            e.x = nx;
            e.y = ny;
          }
        }
        continue;
      }
      // Step toward the player, preferring the axis with the bigger gap.
      const steps = [];
      const dx = Math.sign(player.x - e.x);
      const dy = Math.sign(player.y - e.y);
      if (dx !== 0) steps.push([dx, 0]);
      if (dy !== 0) steps.push([0, dy]);
      shuffle(random, steps);
      let moved = false;
      for (const [sx, sy] of steps) {
        const nx = e.x + sx;
        const ny = e.y + sy;
        if (nx === player.x && ny === player.y) {
          moved = false;
          break;
        }
        if (walkable(nx, ny, false) && !enemyAt(nx, ny)) {
          e.x = nx;
          e.y = ny;
          moved = true;
          break;
        }
      }
      if (!moved && Math.abs(e.x - player.x) + Math.abs(e.y - player.y) === 1) {
        const dmg = e.atk + rollInt(random, 2);
        log(`The ${e.name} bites you for ${dmg}.`);
        damagePlayer(dmg, `slain by a ${e.name}`);
      }
    }
  }

  function endTurn() {
    player.turns += 1;
    if (!state.over) {
      stormTick();
      if (!state.over) enemyTurn();
    }
  }

  // One player move. Bumping an enemy attacks it; anything else steps.
  function tryMove(dx, dy) {
    if (state.over) return 0;
    const nx = player.x + dx;
    const ny = player.y + dy;
    const foe = enemyAt(nx, ny);
    if (foe) {
      attackEnemy(foe);
      endTurn();
      return EV_HIT;
    }
    if (!walkable(nx, ny, true)) {
      if (tileAt(nx, ny) === 'X') log('A chasm yawns below. You need a Rope to cross.');
      else if (tileAt(nx, ny) === '~') log('The spring is too deep to wade.');
      else if (tileAt(nx, ny) === 'T' || tileAt(nx, ny) === '^') log('No way through there.');
      return 0;
    }
    player.x = nx;
    player.y = ny;
    state.visited.add(regionAt(nx, ny));
    const found = itemAt(nx, ny);
    if (found) pickUp(found);
    iceStep();
    checkQuestTile();
    if (!state.over && state.phase === 'return' && player.x === start.x && player.y === start.y) {
      state.over = true;
      state.won = true;
      log('You stagger into Base Camp alive. The mountain lets you go.');
      return EV_WIN;
    }
    endTurn();
    return 0;
  }

  function wait() {
    if (state.over) return;
    log('You wait, listening to the mountain.');
    endTurn();
  }

  // The tactical choice of an ordinary encounter: a lit torch sends wolves
  // (and only wolves) fleeing for a few turns, at the cost of the turn.
  function brandishTorch() {
    if (state.over) return;
    if (!hasGear('torch')) {
      log('You have no torch to brandish.');
      return;
    }
    let scared = 0;
    for (const e of enemies) {
      if (!e.alive || e.kind !== 'wolf') continue;
      const dist = Math.abs(e.x - player.x) + Math.abs(e.y - player.y);
      if (dist <= 2) {
        e.scared = TORCH_SCARE_TURNS;
        scared += 1;
      }
    }
    if (scared > 0) log(`You thrust the torch forward — ${scared} ${scared === 1 ? 'wolf flees' : 'wolves flee'} from the flame!`);
    else log('You raise the torch. Nothing near enough to scare.');
    endTurn();
  }

  function useHerb() {
    if (state.over) return;
    if (player.herbs <= 0) {
      log('No herbs left. Gather them where they grow (+).');
      return;
    }
    if (player.hp >= player.maxHp) {
      log('You are already hale. Save the herb.');
      return;
    }
    player.herbs -= 1;
    player.hp = Math.min(player.maxHp, player.hp + HERB_HEAL);
    log(`You chew a bitter herb. (+${HERB_HEAL} HP, ${player.hp}/${player.maxHp})`);
    endTurn();
  }

  // Cheapest-path search, honouring the rope rule. Stepping next to a live
  // creature costs extra, so the road bends around trouble instead of
  // through it — the way a careful climber walks. Returns the list of
  // steps from (sx, sy) to (tx, ty), or null when no road exists.
  function findPath(sx, sy, tx, ty) {
    if (sx === tx && sy === ty) return [];
    const key = (x, y) => y * COLS + x;
    const cost = new Map([[key(sx, sy), 0]]);
    const prev = new Map([[key(sx, sy), null]]);
    const open = [[0, sx, sy]];
    function stepCost(x, y) {
      let extra = 0;
      // Stepping onto a creature is a fight, not a stroll: price it high
      // enough that the road bends around trouble when it can — but a foe
      // sitting on the only tile through a pass must not seal the pass.
      // (Blocking enemy tiles outright stalled runs: the pilot waited
      // forever while a troll held the one corridor.)
      if (enemyAt(x, y)) extra += 20;
      for (const e of enemies) {
        if (!e.alive) continue;
        if (Math.abs(e.x - x) + Math.abs(e.y - y) === 1) extra += 4;
      }
      return 1 + extra;
    }
    while (open.length > 0) {
      let bestIdx = 0;
      for (let i = 1; i < open.length; i += 1) {
        if (open[i][0] < open[bestIdx][0]) bestIdx = i;
      }
      const [c, x, y] = open.splice(bestIdx, 1)[0];
      if (c > (cost.get(key(x, y)) ?? Infinity)) continue;
      if (x === tx && y === ty) {
        const path = [];
        let at = [x, y];
        while (at) {
          path.unshift(at);
          at = prev.get(key(at[0], at[1]));
        }
        return path.slice(1);
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
        if (!walkable(nx, ny, true)) continue;
        const nc = c + stepCost(nx, ny);
        if (nc < (cost.get(key(nx, ny)) ?? Infinity)) {
          cost.set(key(nx, ny), nc);
          prev.set(key(nx, ny), [x, y]);
          open.push([nc, nx, ny]);
        }
      }
    }
    return null;
  }

  // The autopilot's committed road: once it picks a target it keeps the
  // path it found, instead of re-choosing every turn. Re-choosing every
  // turn flip-flops when a creature moves — the road bends, the climber
  // steps sideways, the road bends back — and nobody ever gets anywhere.
  let autoKey = '';
  let autoPath = [];

  // The autopilot the screenshot scenes and the play-test use: walk to the
  // nearest gear, then the quest, then home; fight what blocks the road,
  // scare wolves with the torch, chew a herb when hurt. `reckless` skips
  // the herb and the torch — how a hurried player dies.
  function autopilotStep(reckless) {
    if (state.over) return;
    const adjacent = [];
    for (const e of enemies) {
      if (!e.alive) continue;
      if (Math.abs(e.x - player.x) + Math.abs(e.y - player.y) === 1) adjacent.push(e);
    }
    if (adjacent.length > 0) {
      // Hurt? Heal first — before the torch, before the retreat, before
      // the fight. A herb spent early is a run saved.
      if (!reckless && player.hp <= 16 && player.herbs > 0) {
        useHerb();
        return;
      }
      const wolf = adjacent.find((e) => e.kind === 'wolf');
      // The torch is crowd control: when two or more foes press in, the
      // flame buys room. A lone wolf at any health is a fight, not a
      // scare — brandishing at one wolf every turn is how climbers die
      // standing still while something else bites them.
      if (wolf && hasGear('torch') && !reckless && adjacent.length >= 2) {
        brandishTorch();
        return;
      }
      // Hurt and crowded: step away to the safest neighbouring tile
      // instead of trading blows — unless there is nowhere safer to go.
      // With no herb to chew, step away sooner: a hurt climber with an
      // empty pouch who stands and fights a pack does not get back up.
      if (!reckless && (player.hp <= 12 || (player.hp <= 20 && player.herbs === 0))) {
        let bestStep = null;
        let bestScore = -1;
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            if (dx === 0 && dy === 0) continue;
            const nx = player.x + dx;
            const ny = player.y + dy;
            if (!walkable(nx, ny, true) || enemyAt(nx, ny)) continue;
            let nearest = 99;
            for (const e of enemies) {
              if (!e.alive) continue;
              nearest = Math.min(nearest, Math.abs(e.x - nx) + Math.abs(e.y - ny));
            }
            if (nearest > bestScore) {
              bestScore = nearest;
              bestStep = [dx, dy];
            }
          }
        }
        const nowNearest = Math.min(...adjacent.map((e) => Math.abs(e.x - player.x) + Math.abs(e.y - player.y)));
        if (bestStep && bestScore > nowNearest) {
          tryMove(bestStep[0], bestStep[1]);
          return;
        }
      }
      // A troll or the beast is a real fight: chew a herb first if hurt.
      const big = adjacent.find((e) => e.kind === 'troll' || e.kind === 'beast');
      if (big && !reckless && player.hp <= 24 && player.herbs > 0) {
        useHerb();
        return;
      }
      const foe = adjacent[0];
      attackEnemy(foe);
      endTurn();
      return;
    }
    if (!reckless && player.hp <= 16 && player.herbs > 0) {
      useHerb();
      return;
    }
    // Fetch in order, the way a careful climber would: the torch first
    // (it answers wolves), then crampons before the ice, the cloak before
    // the storm, the Moonbell when the curse needs it, the rope before
    // any chasm — then whatever is nearest. One exception: hurt and out
    // of herbs, a herb is worth a detour before anything else — walking
    // past them is how climbers bleed out on the trail.
    const needBell = state.quest.key === 'curse' && !hasGear('moonbell');
    const order = ['torch', 'crampons', 'cloak'];
    if (needBell) order.push('moonbell');
    order.push('rope');
    let priority = null;
    for (const g of order) {
      if (!hasGear(g)) {
        priority = g;
        break;
      }
    }
    if (player.hp <= 24 && player.herbs === 0) priority = 'herb';
    function nearestItem(onlyKind) {
      let best = null;
      let bestPath = null;
      for (const item of items) {
        if (item.taken) continue;
        if (onlyKind && item.kind !== onlyKind) continue;
        const path = findPath(player.x, player.y, item.x, item.y);
        if (path && path.length > 0 && (bestPath === null || path.length < bestPath.length)) {
          best = item;
          bestPath = path;
        }
      }
      return best;
    }
    // One objective, one road, committed until it changes: home, the next
    // piece of gear, or the quest itself.
    let key = '';
    let tx = 0;
    let ty = 0;
    if (state.phase === 'return') {
      key = 'home';
      tx = start.x;
      ty = start.y;
    } else {
      const item = nearestItem(priority) ?? nearestItem(null);
      if (item) {
        key = `item:${item.kind}@${item.x},${item.y}`;
        tx = item.x;
        ty = item.y;
      } else {
        // The cairn is the goal: the beast hunts any climber on the
        // Summit, so waiting there brings the fight to you, fresh.
        key = 'quest';
        tx = questTile.x;
        ty = questTile.y;
      }
    }
    if (key !== autoKey) {
      autoKey = key;
      autoPath = findPath(player.x, player.y, tx, ty) ?? [];
    }
    const step = autoPath[0];
    if (!step) {
      // Arrived, or no road at all. A foe may be sitting on the only road
      // through: shove toward the goal and fight what blocks it instead
      // of waiting on the spot forever.
      if (player.x !== tx || player.y !== ty) {
        let bestStep = null;
        let bestDist = Math.abs(player.x - tx) + Math.abs(player.y - ty);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = player.x + dx;
          const ny = player.y + dy;
          if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
          const foe = enemyAt(nx, ny);
          if (!foe && !walkable(nx, ny, true)) continue;
          const d = Math.abs(nx - tx) + Math.abs(ny - ty);
          if (d < bestDist) {
            bestDist = d;
            bestStep = [dx, dy];
          }
        }
        if (bestStep) {
          const foe = enemyAt(player.x + bestStep[0], player.y + bestStep[1]);
          if (foe) {
            attackEnemy(foe);
            endTurn();
          } else {
            tryMove(bestStep[0], bestStep[1]);
          }
          autoKey = '';
          return;
        }
      }
      autoKey = '';
      wait();
      return;
    }
    const foe = enemyAt(step[0], step[1]);
    if (foe) {
      attackEnemy(foe);
      endTurn();
      autoKey = '';
      return;
    }
    if (!walkable(step[0], step[1], true)) {
      // The road changed underfoot (the rockfall, most likely): find a new one.
      autoKey = '';
      return;
    }
    tryMove(Math.sign(step[0] - player.x), Math.sign(step[1] - player.y));
    autoPath.shift();
  }

  log(`Seed ${seed} — ${quest.verb}.`);
  log(`Clue: ${quest.clue}`);
  log('Reach the quest, then return to Base Camp (Region 1).');

  return {
    state, log, random,
    tryMove, wait, brandishTorch, useHerb,
    findPath, autopilotStep, hasGear, regionAt, playerRegion, regionDanger,
  };
}

