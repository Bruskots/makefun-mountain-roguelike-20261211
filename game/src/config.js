// When the Mountain Calls — tuning, colours, regions and quests.
// Every number that shapes play lives here so the rest of the game reads
// like rules, not arithmetic.

export const COLS = 76;
export const ROWS = 34;

// The canvas is a fixed 1280x720 logical field, scaled to the window.
export const FIELD = { width: 1280, height: 720 };

// One map cell, in logical pixels. Monospace 16px glyphs sit in a 10x19 cell.
export const CELL = { w: 10, h: 19 };
export const MAP_X = 10;
export const MAP_Y = 30;
export const PANEL_X = 786;
export const PANEL_W = 484;

export const FONT = '16px "DejaVu Sans Mono", "Courier New", monospace';
export const FONT_SMALL = '14px "DejaVu Sans Mono", "Courier New", monospace';
export const FONT_BIG = '30px "DejaVu Sans Mono", "Courier New", monospace';

export const PLAYER = { hp: 40, atk: 6, sight: 9 };

export const HERB_HEAL = 12;
export const TORCH_SCARE_TURNS = 5;

// Cold: how often the storm bites, and how hard, without the Warm Cloak.
export const STORM_EVERY_TURNS = 8;
export const STORM_DAMAGE = 2;
// Ice without Crampons: a step onto '=' has this chance to slip, for 1 damage.
export const SLIP_CHANCE = 0.25;
export const SLIP_DAMAGE = 1;

export const PALETTE = {
  backdrop: '#0d0f14',
  mapBg: '#10131a',
  panelBg: '#171a21',
  panelEdge: '#3a4152',
  text: '#d8d3c3',
  bright: '#f5edd0',
  muted: '#8b8fa3',
  gold: '#e8b64c',
  red: '#e5534b',
  green: '#7dc383',
  cyan: '#6fc3d8',
  blue: '#5b8dd9',
  magenta: '#c678dd',
  orange: '#e08a4c',
  brown: '#9a6b4f',
  rubble: '#b0483e',
  floor: '#6e6a5e',
  floorDim: '#4a473e',
  wall: '#a9a294',
  snow: '#cfd6dd',
  pine: '#5d9a5f',
  rock: '#8d8578',
};

// Nine regions, laid out 3 across by 3 down. The number is the region shown
// in the HUD; the theme sets its floor glyph and its danger.
export const REGIONS = [
  { id: 1, name: 'Base Camp', floor: ',', danger: 'none', blurb: 'Tents, a cold fire pit, the smell of pine.' },
  { id: 2, name: 'Pinewood', floor: '.', danger: 'none', blurb: 'Tall pines. Something rustles in the needles.' },
  { id: 3, name: 'Goat Trail', floor: '.', danger: 'wolves', blurb: 'Narrow ledges. Wolf tracks in the dust.' },
  { id: 4, name: 'Cold Spring', floor: '.', danger: 'none', blurb: 'A spring sings under the stones.' },
  { id: 5, name: 'Old Shrine', floor: ':', danger: 'dark', blurb: 'A roofless shrine. The dark here is thick.' },
  { id: 6, name: 'Icefall', floor: '=', danger: 'ice', blurb: 'Blue ice underfoot. One wrong step slides.' },
  { id: 7, name: 'The Crags', floor: ':', danger: 'troll', blurb: 'Leaning stones. A troll dens below.' },
  { id: 8, name: 'Storm Shelf', floor: '*', danger: 'storm', blurb: 'Wind that cuts. Snow sideways.' },
  { id: 9, name: 'The Summit', floor: ':', danger: 'beast', blurb: 'The top of the world. Something waits.' },
];

// The three quests. One is picked by the seed; the clue always tells the
// truth about where its target waits.
export const QUESTS = [
  {
    key: 'relic',
    verb: 'Recover the Relic',
    targetRegion: 7,
    targetName: 'the Sunstone Relic',
    landmark: 'the leaning stone',
    clue: 'The relic sleeps in the Crags (Region 7), under the leaning stone.',
    done: 'You lift the Sunstone Relic. It is warm as a held coal.',
  },
  {
    key: 'curse',
    verb: 'Break the Curse',
    targetRegion: 5,
    targetName: 'the Shrine Altar',
    landmark: 'the roofless shrine',
    clue: 'The curse breaks at the Old Shrine (Region 5) — ring the Moonbell there.',
    done: 'The Moonbell rings. The curse lifts like morning fog.',
  },
  {
    key: 'beast',
    verb: 'Drive Out the Beast',
    targetRegion: 9,
    targetName: 'the Great Horned Beast',
    landmark: 'the summit cairn',
    clue: 'The beast dens at the Summit (Region 9), behind the summit cairn.',
    done: 'The beast is driven off the Summit, bellowing into the clouds.',
  },
];

// Gear. `gate` names the danger it answers; without it the danger bites.
export const GEAR = {
  torch: { name: 'Torch', glyph: '!', blurb: 'Light for dark places. Wolves hate it.' },
  cloak: { name: 'Warm Cloak', glyph: 'C', blurb: 'Wool and waxed cloth. The storm cannot bite through it.' },
  crampons: { name: 'Crampons', glyph: 'Y', blurb: 'Iron teeth for the ice. No more slipping.' },
  rope: { name: 'Rope', glyph: '~', blurb: 'Sixty feet of hemp. Crosses the chasm.' },
  moonbell: { name: 'Moonbell', glyph: 'o', blurb: 'A small silver bell. It rings once, for curses.' },
  pick: { name: "Climber's Pick", glyph: '/', blurb: '+2 attack. It bites stone — and worse.' },
  herb: { name: 'Herb', glyph: '+', blurb: 'Bitter mountain herb. Press U to chew one (+8 HP).' },
};

// Where each piece of gear waits. Fixed regions keep the gating honest:
// the rope is always found before the chasm, the crampons before the ice.
export const GEAR_PLACEMENT = [
  { gear: 'torch', region: 2 },
  { gear: 'cloak', region: 3 },
  { gear: 'moonbell', region: 3 },
  { gear: 'crampons', region: 4 },
  { gear: 'pick', region: 7 },
  { gear: 'rope', region: 6 },
  { gear: 'herb', region: 2 },
  { gear: 'herb', region: 4 },
  { gear: 'herb', region: 5 },
  { gear: 'herb', region: 6 },
  { gear: 'herb', region: 7 },
];

export const ENEMIES = {
  goat: { glyph: 'g', name: 'mountain goat', hp: 6, atk: 2, sight: 5, xp: 1 },
  crow: { glyph: 'c', name: 'ash crow', hp: 4, atk: 2, sight: 6, xp: 1 },
  wolf: { glyph: 'w', name: 'grey wolf', hp: 8, atk: 3, sight: 6, xp: 2 },
  wraith: { glyph: 'W', name: 'rock wraith', hp: 10, atk: 3, sight: 5, xp: 2 },
  troll: { glyph: 'T', name: 'stone troll', hp: 18, atk: 4, sight: 5, xp: 4 },
  beast: { glyph: 'B', name: 'Great Horned Beast', hp: 30, atk: 5, sight: 7, xp: 10 },
};

// How many of each creature each region holds, before the seed jitters it.
export const SPAWNS = {
  1: [['goat', 1]],
  2: [['goat', 2], ['crow', 1]],
  3: [['wolf', 2], ['goat', 1]],
  4: [['crow', 2], ['goat', 1]],
  5: [['wraith', 1], ['crow', 1]],
  6: [['wraith', 1]],
  7: [['troll', 1], ['wolf', 1]],
  8: [['wraith', 1], ['wolf', 1]],
  9: [['troll', 1]],
};

export const BEST_KEY = 'mountain-calls.best';
