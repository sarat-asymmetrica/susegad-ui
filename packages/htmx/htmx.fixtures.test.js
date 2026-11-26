// The pure tests must be able to fail. Run each suite against its deliberately broken copy
// (fixtures/) and check that the faults it plants are the ones that go red.

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

// the parent test runner's marker would make the child report to it instead of running on its own
function cleanEnv() { const e = { ...process.env }; delete e.NODE_TEST_CONTEXT; return e; }

function redAgainst(testFile, env) {
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', path.join(here, testFile)], { encoding: 'utf8', env: { ...cleanEnv(), ...env } });
  const red = [...r.stdout.matchAll(/^not ok \d+ - (.+)$/gm)].map(m => m[1]);
  return { status: r.status, red, out: r.stdout };
}

test('the core tests go red against fixtures/broken-core.js, on exactly the planted faults', () => {
  const r = redAgainst('htmx.core.test.js', { SG_HTMX_CORE: path.join(here, 'fixtures/broken-core.js') });
  assert.notEqual(r.status, 0, 'a broken core must fail the suite');
  const wanted = [
    /attrVerdict: an unchanged server value keeps/,          // fault 1
    /diffEntries: a different skeleton is `shape`/,            // fault 2
    /planHost: a changed structure renews/,                    // fault 2, one level up
    /treatmentTable: the shadow-DOM piece is native/,          // fault 3
    /planHost: a shadow-DOM piece goes to htmx/,               // fault 3, one level up
    /planHost: with no baseline the piece is renewed/,         // fault 4
    /hostOverride reads only the three words it knows/,        // fault 5
    /planHost: reset renews like renew/,                       // fault 4, one level up (and 5)
  ];
  for (const w of wanted) assert.ok(r.red.some(n => w.test(n)), `expected a red matching ${w}; reds were:\n${r.red.join('\n')}`);
});

test('the server tests go red against fixtures/broken-server.js, on exactly the planted faults', () => {
  const r = redAgainst('htmx.server.test.js', { SG_HTMX_SERVER: path.join(here, 'fixtures/broken-server.js') });
  assert.notEqual(r.status, 0, 'a broken server must fail the suite');
  const wanted = [
    /escapeText leaves no markup in text/,                                   // fault 1
    /hostile text becomes text/,                                             // fault 1
    /escapeAttr keeps a value inside its quotes/,                            // fault 2
    /a hostile label cannot leave its attribute/,                            // fault 2
    /attrs refuses event-handler attributes/,                                // fault 3
    /partial: a hostile target stays inside its attribute, and a bad swap/,  // fault 4
    /sseEvent: one data line per line of markup/,                            // fault 5
    /sseEvent: a line break in the data can never end the event/,            // fault 5
    /sseEvent: event and id refuse line breaks/,                             // fault 6
    /importing the module does nothing/,                                     // fault 7
    /an array in an attribute or in text escapes every plain leaf/,          // fault 8
    /false, null and undefined print nothing/,                               // fault 9
    /attrs refuses hx-on in every htmx 4 spelling/,                          // fault 10
    /attrs refuses a value htmx would run as script/,                        // faults 11, 12
    /attrs refuses a script URL in href, action and formaction/,             // fault 14
    /Safe is recognised by its brand/,                                        // fault 13
  ];
  for (const w of wanted) assert.ok(r.red.some(n => w.test(n)), `expected a red matching ${w}; reds were:\n${r.red.join('\n')}`);
});

test('and both suites are green against the real files', () => {
  assert.equal(redAgainst('htmx.core.test.js', {}).status, 0);
  assert.equal(redAgainst('htmx.server.test.js', {}).status, 0);
});
