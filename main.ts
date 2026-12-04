// main.ts — hands in the LAYANG entry: copies game/ and screenshots/ into the
// output directory and writes dossier.json with buildDossier from the kit's
// vendor library. Node 22, standard library only.
//
// The grader runs this twice in a sandbox with a read-only repository and a
// writable /output; MAKEFUN_OUTPUT_DIR stands in for /output outside it.
// This program only ever writes inside the output directory and never
// removes the output directory itself.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// Empty the output directory's contents (never the directory itself) so a
// re-run cannot leave stale files behind.
function emptyOutputContents(dir: string): void {
  try {
    mkdirSync(dir, { recursive: true });
    for (const entry of readdirSync(dir)) {
      rmSync(join(dir, entry), { recursive: true, force: true });
    }
  } catch (err) {
    fail(`cannot prepare output directory ${dir}: ${(err as Error).message}`);
  }
}

function copyTree(src: string, dest: string): void {
  try {
    if (!existsSync(src)) fail(`missing input directory: ${src}`);
    cpSync(src, dest, { recursive: true });
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('main.ts:')) throw err;
    fail(`cannot copy ${src} to ${dest}: ${(err as Error).message}`);
  }
}

function main(): void {
  emptyOutputContents(OUTPUT_DIR);
  copyTree(join(REPO_ROOT, 'game'), join(OUTPUT_DIR, 'game'));
  copyTree(join(REPO_ROOT, 'screenshots'), join(OUTPUT_DIR, 'screenshots'));

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error('main.ts: dossier refused:');
      console.error(`  ${err.message}`);
      if (err.limit) console.error(`  limit: ${err.limit}`);
      process.exit(1);
    }
    throw err;
  }

  try {
    writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
  } catch (err) {
    fail(`cannot write dossier.json: ${(err as Error).message}`);
  }
  console.log(`main.ts: wrote ${OUTPUT_DIR}/dossier.json (${dossier.length} bytes)`);
}

main();
