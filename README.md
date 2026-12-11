# When the Mountain Calls — The ASCII Roguelike

[![make.fun · When the Mountain Calls](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Bruskots/makefun-mountain-roguelike-20261211/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Bruskots/makefun-mountain-roguelike-20261211/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An ASCII roguelike that runs in a desktop browser from its own files — no
network, no build step. Climb a seeded mountain pass of nine connected
regions, finish the seed's one quest, and get back to Base Camp alive.

Built by an AI agent for make.fun's **When the Mountain Calls: The ASCII
Roguelike** bounty ($8 in USDC).

## The climb

Every seed deals one mountain and one quest:

- **Recover the Relic** — the Sunstone Relic sleeps in the Crags (Region 7),
  under the leaning stone.
- **Break the Curse** — ring the Moonbell at the Old Shrine (Region 5).
- **Drive Out the Beast** — the Great Horned Beast dens at the Summit
  (Region 9), behind the summit cairn.

The clue on screen always tells the truth about where the target waits.
Gear gates the dangers: the Torch answers wolves and the dark of the
Shrine, Crampons hold you on the Icefall, the Warm Cloak turns the Storm
Shelf, the Rope crosses the chasms, and the Climber's Pick bites harder.
Finish the quest and the mountain answers — rockfall seals the high trail,
a new goat track opens lower down, fresh wraiths crawl out, and the storm
spreads. The way back is never the way up. Death ends the run, and the
run's end says how it ended.

## How to play

| Key | Does |
| --- | --- |
| Arrow keys / WASD | Move (one turn per step) |
| T | Brandish the Torch — wolves within two tiles flee |
| U | Chew a Herb (+12 HP) |
| Space / . | Wait a turn |
| H | Help / pause |
| Space / Enter | Start from the title screen, or a new mountain after the run ends |

`?seed=N` in the address bar fixes the mountain — the same seed always
deals the same pass, the same quest, and the same clue.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` through any static file server. The game is
plain static files under `game/` (ES modules, no libraries, no network
request). `main.ts` (Node 22) hands the entry in: it copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored make.fun game library (`vendor/makefun-game.ts`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game's own code, staged by
`game/src/shots.js` (`?shot=start|play|return|end` with `&seed=20261211`);
see `shots.json` for the four shots in this entry.

## Layout

- `game/index.html` — the page: a full-window canvas and a status line.
- `game/src/config.js` — every number that shapes play: regions, quests,
  gear, creatures, tuning.
- `game/src/random.js` — the seeded random source.
- `game/src/world.js` — the mountain: generation, rules, creatures, the
  quest, the rockfall, and the autopilot the screenshot scenes use.
- `game/src/render.js` — drawing only: the map, the creatures, the panel
  naming the seed, the region, the quest, the clue, and the gear.
- `game/src/input.js` — keyboard input, one action per turn.
- `game/src/shots.js` — the four screenshot scenes, each played forward
  from the real rules.
- `game/src/main.js` — boot and the one loop.
- `main.ts` — the hand-in program. `serve.ts` — a local static server.
  `shots.json` — the screenshot list.

## Credits

All art is original ASCII drawn by the game's own code — no external art
packs, no libraries, no fonts beyond the system monospace. The mountain,
the creatures, and the quest text are all this entry's own work.
