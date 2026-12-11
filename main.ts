// When the Mountain Calls — the hand-in program (Node 22, standard
// library only). It copies this repo's game/ and screenshots/ into the
// output directory and writes dossier.json there with the vendored
// make.fun game library. Run it locally with:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// In the grader's container MAKEFUN_OUTPUT_DIR is unset and the output
// directory is /output. Nothing here needs the network.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, INDEX_HTML_MAX_BYTES, GAME_PATH_MAX_BYTES } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps for this competition: the source text of the game
// is capped at 160 KiB, at most 4 screenshots of 256 KiB each, the game
// tree at 993 entries / 48 MiB, and no path under game/ over 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).length;
  console.log(`dossier.json written to ${join(out, 'dossier.json')} (${dossier.length.toLocaleString('en-US')} bytes, ${shots} screenshots)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written — buildDossier refused this entry:`);
  for (const line of listProblems(out, caps)) console.error(`  ${line}`);
  console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  process.exitCode = 1;
}

// ---- what is wrong with this entry, in plain lines ----------------------
// A small, independent walk over the output directory that names every
// cap the entry breaks, so a failed run says what to fix instead of
// stopping at the library's first refusal. It reads only directory
// listings, file sizes, and each screenshot's first bytes.

function listProblems(dir: string, caps: DossierCaps): string[] {
  const problems: string[] = [];
  const pretty = (n: number): string => n.toLocaleString('en-US');

  // The game tree: plain files and directories only, within the caps.
  const gameDir = join(dir, 'game');
  let gameEntries = 0;
  let gameBytes = 0;
  let indexBytes = -1;
  const walk = (path: string, rel: string): void => {
    let entries;
    try {
      entries = readdirSync(path, { withFileTypes: true });
    } catch {
      problems.push(`game/${rel} cannot be read`);
      return;
    }
    for (const entry of entries) {
      const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
      gameEntries += 1;
      if (Buffer.byteLength(childRel) > GAME_PATH_MAX_BYTES) {
        problems.push(`game/${childRel} is a path of ${pretty(Buffer.byteLength(childRel))} bytes (max ${pretty(GAME_PATH_MAX_BYTES)})`);
      }
      const child = join(path, entry.name);
      if (entry.isDirectory()) {
        walk(child, childRel);
      } else if (entry.isFile()) {
        const size = lstatSync(child).size;
        gameBytes += size;
        if (childRel === 'index.html') indexBytes = size;
      } else {
        problems.push(`game/${childRel} is a link or special file (game/ holds plain files only)`);
      }
    }
  };
  if (!existsSync(gameDir)) {
    problems.push('game/ is missing (it holds the game as static files)');
  } else {
    walk(gameDir, '');
    if (gameEntries > (caps.game_max_files ?? Infinity)) {
      problems.push(`game/ has ${pretty(gameEntries)} files and directories (max ${pretty(caps.game_max_files ?? 0)})`);
    }
    if (gameBytes > (caps.game_max_bytes ?? Infinity)) {
      problems.push(`game/'s files come to ${pretty(gameBytes)} bytes (max ${pretty(caps.game_max_bytes ?? 0)})`);
    }
    if (indexBytes === -1) problems.push('game/index.html is missing (the page a browser opens)');
    else if (indexBytes > INDEX_HTML_MAX_BYTES) {
      problems.push(`game/index.html is ${pretty(indexBytes)} bytes (max ${pretty(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  // The screenshots: 3 or 4 real PNG/JPEG files, each within its cap.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing (it holds 3 or 4 screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('screenshots/ holds no image');
    if (shots.length > maxShots) {
      problems.push(`screenshots/ has ${shots.length} files (max ${maxShots}): ${shots.join(', ')}`);
    }
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const shotPath = join(shotsDir, name);
      const size = lstatSync(shotPath).size;
      if (size > maxShotBytes) {
        problems.push(`screenshots/${name} is ${pretty(size)} bytes (max ${pretty(maxShotBytes)})`);
      }
      const head = readFileSync(shotPath).subarray(0, 8);
      const isPng = head.equals(pngMagic);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) {
        problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }

  if (problems.length === 0) problems.push('nothing this check can see is wrong — see the library refusal above');
  return problems;
}
