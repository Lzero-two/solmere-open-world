// Deterministic dossier builder for Solmere: Horizon of Five Realms.
// Runs on Node 22+ with standard library only; copies game/ and screenshots/
// into MAKEFUN_OUTPUT_DIR (or /output) and writes dossier.json via vendor/makefun-game.ts.

import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const REPO_ROOT = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT_ROOT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const GATE_LIMITS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function syncDirectory(sourceDir: string, targetDir: string): void {
  if (existsSync(targetDir)) {
    rmSync(targetDir, { recursive: true, force: true });
  }
  mkdirSync(targetDir, { recursive: true });
  cpSync(sourceDir, targetDir, { recursive: true });
}

function summarizeTree(rootDir: string): { entries: number; bytes: number } {
  let entries = 0;
  let bytes = 0;
  const pending = [rootDir];
  while (pending.length > 0) {
    const current = pending.pop()!;
    for (const item of readdirSync(current, { withFileTypes: true })) {
      const fullPath = join(current, item.name);
      const stat = lstatSync(fullPath);
      entries += 1;
      if (stat.isDirectory()) {
        pending.push(fullPath);
      } else if (stat.isFile()) {
        bytes += stat.size;
      }
    }
  }
  return { entries, bytes };
}

function packageEntry(): void {
  const gameSource = join(REPO_ROOT, 'game');
  const shotsSource = join(REPO_ROOT, 'screenshots');

  mkdirSync(OUTPUT_ROOT, { recursive: true });
  syncDirectory(gameSource, join(OUTPUT_ROOT, 'game'));
  if (existsSync(shotsSource)) {
    syncDirectory(shotsSource, join(OUTPUT_ROOT, 'screenshots'));
  } else {
    mkdirSync(join(OUTPUT_ROOT, 'screenshots'), { recursive: true });
  }

  try {
    const dossierBytes = buildDossier(OUTPUT_ROOT, GATE_LIMITS);
    writeFileSync(join(OUTPUT_ROOT, 'dossier.json'), dossierBytes);
    const stats = summarizeTree(join(OUTPUT_ROOT, 'game'));
    if (stats.entries > GATE_LIMITS.game_max_files! || stats.bytes > GATE_LIMITS.game_max_bytes!) {
      console.error(`Solmere package exceeded caps: entries=${stats.entries}, bytes=${stats.bytes}`);
      process.exitCode = 1;
    }
  } catch (error) {
    if (error instanceof DossierError) {
      const stats = existsSync(join(OUTPUT_ROOT, 'game'))
        ? summarizeTree(join(OUTPUT_ROOT, 'game'))
        : { entries: 0, bytes: 0 };
      console.error(
        `Solmere dossier validation failed: ${error.message} ` +
        `(game entries=${stats.entries}, bytes=${stats.bytes})`,
      );
      process.exitCode = 1;
      return;
    }
    throw error;
  }
}

packageEntry();
