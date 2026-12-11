// Tokenless Ledger — a token launch radar over the sealed DefiLlama snapshot.
//
// Reads /input/snapshot.json (or --input <file|dir>), fits the value and odds
// models in lib/model.ts from the snapshot itself, writes the ranked board to
// /output/board.json and the dashboard's data to /output/data.js, copies
// dashboard/ and screenshots/ across, and writes /output/dossier.json last
// with the vendored make.fun library. Node standard library only, no network,
// byte-identical across runs: every fit is deterministic and the bootstrap
// is seeded.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json
//
// The printed summary line is the audit trail: lane counts, watchlist
// coverage, top pick, Farm count and the board checksum the dashboard
// re-verifies in the browser.

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const TEXT_MAX_BYTES = 65_536;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** --name <value> out of the arguments, or the fallback. */
function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const withEquals = process.argv.find((a) => a.startsWith(`--${name}=`));
  return withEquals === undefined ? fallback : withEquals.slice(name.length + 3);
}

const inputArg = arg('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) {
  process.stderr.write(`tokenless ledger: no snapshot at ${inputFile}\n`);
  process.exit(2);
}
const out = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
const { board, radar } = buildRadar(snapshot);
const issue = boardIssue(board, snapshot);
if (issue !== null) {
  process.stderr.write(`tokenless ledger: the model wrote a board the gate refuses: ${issue}\n`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
writeFileSync(join(out, 'data.js'), dataScript(radar));

/** Copy one directory's regular files into `to`, skipping dotfiles. */
function copyFiles(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const copied: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    copyFileSync(path, join(to, name));
    copied.push(name);
  }
  return copied;
}

const dashboardFiles = copyFiles(join(here, 'dashboard'), join(out, 'dashboard'));
const shots = copyFiles(join(here, 'screenshots'), join(out, 'screenshots'));
if (shots.length < 3) {
  process.stderr.write(`tokenless ledger: screenshots/ holds ${shots.length} images: hand in 3 or 4\n`);
  process.exit(1);
}
for (const name of shots) {
  if (!IMAGE_NAME.test(name)) {
    process.stderr.write(`tokenless ledger: screenshots/${name}: a name is letters, digits and . _ -\n`);
    process.exit(1);
  }
}

// The dossier is written last: the scorer rebuilds it from this /output.
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, { text_max_bytes: TEXT_MAX_BYTES, screenshots: SCREENSHOT_CAPS, dashboard: { max_files: 400, max_bytes: 4_194_304 } }),
);

const farm = radar.rows.filter((r) => r.farm.verdict === 'Farm').length;
process.stdout.write(
  `tokenless ledger: ${radar.ledger.total} protocols = ${radar.ledger.ranked} ranked + ${radar.ledger.traded} traded + ${radar.ledger.setAside} set aside; watchlist ${radar.ledger.watchlistCovered}/${radar.ledger.watchlistTotal}\n` +
    `tokenless ledger: top pick ${radar.rows[0]!.name} implied $${Math.round(radar.rows[0]!.impliedUsd).toLocaleString('en-US')}; ${farm} Farm verdicts; checksum ${radar.checksum}; dashboard ${dashboardFiles.length} files, ${shots.length} screenshots\n`,
);
