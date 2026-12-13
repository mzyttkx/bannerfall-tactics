// Bannerfall — entry program (Node 22, standard library only).
// Hands the static game in game/ and its screenshots to the grader:
// copies both beside this file into /output (MAKEFUN_OUTPUT_DIR stands in
// locally) and writes /output/dossier.json with the vendored make.fun
// library, after checking the entry against the scorer's caps so a local
// run fails loudly instead of a submitted one failing silently.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function guardrails(): string[] {
  const problems: string[] = [];
  const gameDir = join(here, 'game');
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(join(gameDir, 'index.html'))) problems.push('game/index.html is missing');
  if (!existsSync(join(here, 'vendor', 'makefun-game.ts'))) problems.push('vendor/makefun-game.ts is missing');

  let files = 0, bytes = 0;
  const walk = (dir: string, rel: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = rel ? `${rel}/${entry.name}` : entry.name;
      files++;
      if (Buffer.byteLength(path) > CAPS.game_path_max_bytes) problems.push(`game/${path} path too long`);
      if (entry.isDirectory()) walk(join(dir, entry.name), path);
      else bytes += statSync(join(dir, entry.name)).size;
    }
  };
  if (existsSync(gameDir)) walk(gameDir, '');
  if (files > CAPS.game_max_files) problems.push(`game/ has ${files} entries (max ${CAPS.game_max_files})`);
  if (bytes > CAPS.game_max_bytes) problems.push(`game/ is ${bytes} bytes (max ${CAPS.game_max_bytes})`);

  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter(n => /\.(png|jpe?g)$/i.test(n)).sort()
    : [];
  if (shots.length < 3 || shots.length > CAPS.screenshots.max) {
    problems.push(`screenshots/ holds ${shots.length} images (want 3–${CAPS.screenshots.max})`);
  }
  for (const shot of shots) {
    const size = statSync(join(shotsDir, shot)).size;
    if (size > CAPS.screenshots.max_bytes) problems.push(`screenshots/${shot} is ${size} bytes (max ${CAPS.screenshots.max_bytes})`);
  }
  return problems;
}

const problems = guardrails();
if (problems.length) {
  console.error(`Bannerfall entry refused:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

try {
  const dossier = buildDossier(out, CAPS);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shotCount = readdirSync(join(here, 'screenshots')).filter(n => /\.(png|jpe?g)$/i.test(n)).length;
  console.log(`Bannerfall dossier written (${dossier.length} bytes, ${shotCount} screenshots): 3 missions, 5 banners, one vale.`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`buildDossier refused the entry: ${err.message}`);
    process.exit(1);
  }
  throw err;
}
