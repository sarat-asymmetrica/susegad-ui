import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseKnownFlakes } from './lib/flakes.core.js';

const tools = path.dirname(fileURLToPath(import.meta.url));
const checks = path.join(tools, 'checks.mjs');
const run = (args, { before = [] } = {}) => spawnSync(process.execPath, [...before, checks, ...args], { encoding: 'utf8', timeout: 20000 });

test('a file name is a usage error that says how to run one check, and starts nothing', () => {
  const r = run(['packages/components/menu/menu.check.mjs']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /unknown argument: packages\/components\/menu\/menu\.check\.mjs/);
  assert.match(r.stderr, /run its file directly/);
  assert.doesNotMatch(r.stdout, /Running \d+ checks/);
});

test('--help prints usage and exits 0 without running anything', () => {
  const r = run(['--help']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /^usage: node tools\/checks\.mjs/);
  assert.doesNotMatch(r.stdout, /Running \d+ checks/);
});

// The runner prints one `expired flake row: …` line per expired row of the engine before anything else, so
// what the table says today (the calendar) decides how many lines lead the output. The test must not depend on that.
test('the real flags still work (--dry lists, runs nothing)', () => {
  const r = run(['--engine=webkit', '--dry']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /^(expired flake row: .*\n)*Would run \d+ checks/);
  assert.doesNotMatch(r.stdout, /Running \d+ checks/);
  assert.doesNotMatch(r.stdout, /^(pass|FAIL)\s/m); // no check ran
});

// Pin the clock to a far-off day so every row of the table is expired whatever today is, then require one warning per
// row of the engine. If the warning were dropped the calendar could hide an expired row again.
const clockAt2099 = 'data:text/javascript,' + encodeURIComponent(
  'const R=Date;globalThis.Date=class extends R{constructor(...a){super(...(a.length?a:["2099-01-01T00:00:00Z"]))}static now(){return new R("2099-01-01T00:00:00Z").getTime()}};');

test('an expired known-flake row still prints its warning, ahead of the listing', () => {
  const table = parseKnownFlakes(fs.readFileSync(path.join(tools, '..', 'docs', 'BROWSERS.md'), 'utf8'));
  const rows = table.filter(f => f.engine === 'webkit' || f.engine === 'all');
  const r = run(['--engine=webkit', '--dry'], { before: ['--import', clockAt2099] });
  assert.equal(r.status, 0);
  const lines = r.stdout.split('\n').filter(l => l.startsWith('expired flake row: '));
  assert.equal(lines.length, rows.length, `one warning per webkit row (${rows.length}), got:\n${r.stdout.slice(0, 600)}`);
  for (const f of rows) assert.ok(lines.some(l => l.includes(f.check) && l.includes(`"${f.clause}"`)), `a warning for ${f.check} "${f.clause}"`);
  assert.match(r.stdout, /^(expired flake row: .*\n)+Would run \d+ checks/);
});
