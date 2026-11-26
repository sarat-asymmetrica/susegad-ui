// Tests for the pure core. `SG_HTMX_CORE` points the suite at another file, so htmx.fixtures.test.js
// can run it against a deliberately broken copy and watch it go red.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const core = await import(process.env.SG_HTMX_CORE ? pathToFileURL(path.resolve(process.env.SG_HTMX_CORE)).href : './htmx.core.js');
const { isSgTag, treatmentTable, treatmentFor, shapeKey, diffEntries, attrVerdict, hostOverride, planHost, pendingState, indicatorKind } = core;

const cem = JSON.parse(readFileSync(path.join(here, '../../custom-elements.json'), 'utf8'));
const registry = JSON.parse(readFileSync(path.join(here, '../../registry/registry.json'), 'utf8'));

const el = (tag, depth, attrs = {}) => ({ kind: 'el', tag, depth, attrs });
const tx = (depth, text) => ({ kind: 'text', depth, text });
const tabs = (label = 'Overview', body = 'Updated 1 time.') => [
  el('sg-tabs', 0, { id: 'tabs' }), el('nav', 1, { 'aria-label': 'Views' }), el('a', 2, { href: '#overview' }), tx(3, label),
  el('section', 1, { id: 'overview' }), el('p', 2), tx(3, body),
];

test('isSgTag accepts Susegad names and nothing else', () => {
  for (const t of ['sg-tabs', 'sg-data-table', 'sg-field-note', 'sg-a1']) assert.ok(isSgTag(t), t);
  for (const t of ['tabs', 'sg-', 'sg-Tabs', 'SG-TABS', 'x-sg-tabs', 'sg--x', 'sg-x-', '', null, undefined, 'sg-<img>']) assert.ok(!isSgTag(t), String(t));
});

test('treatmentTable reads the real manifest: every sg-* piece is listed, with its observed attributes', () => {
  const table = treatmentTable(cem);
  const declared = cem.modules.flatMap(m => m.declarations ?? []).filter(d => d.customElement).map(d => d.tagName).sort();
  assert.deepEqual(Object.keys(table).sort(), declared);
  assert.ok(Object.keys(table).length >= 60, 'the manifest lists the whole library');
  assert.deepEqual(table['sg-progress'].observed, ['register', 'label']);
  assert.ok(table['sg-tabs'].events.includes('sg-tab-change'));
});

test('treatmentTable: the shadow-DOM piece is native, every light-DOM piece is patch', () => {
  const table = treatmentTable(cem);
  const shadow = Object.values(table).filter(t => t.shadow).map(t => t.tag);
  assert.deepEqual(shadow, ['sg-scene'], 'only sg-scene has slots or parts in the manifest today');
  assert.equal(table['sg-scene'].mode, 'native');
  for (const tag of ['sg-tabs', 'sg-dialog', 'sg-field', 'sg-progress', 'sg-data-table']) assert.equal(table[tag].mode, 'patch', tag);
});

test('every piece in the manifest is defined by a file some registry item ships', () => {
  const defines = new Map(); // tag -> the registry items whose files define it
  for (const item of registry.items) for (const f of item.files) {
    if (!/\.m?js$/.test(f.path) || /\.(test|check)\./.test(f.path)) continue;
    const src = readFileSync(path.join(here, '../..', f.path), 'utf8');
    for (const m of src.matchAll(/(?:defineComponent|customElements\.define)\(\s*['"](sg-[a-z0-9-]+)['"]/g)) defines.set(m[1], [...(defines.get(m[1]) ?? []), item.name]);
  }
  const orphans = Object.keys(treatmentTable(cem)).filter(tag => !defines.has(tag));
  assert.deepEqual(orphans, [], 'a tag the manifest lists but no shipped file defines');
});

test('treatmentFor: unknown Susegad tags get the safe default, other tags get null', () => {
  const table = treatmentTable(cem);
  assert.equal(treatmentFor(table, 'sg-tabs').mode, 'patch');
  assert.deepEqual(treatmentFor(table, 'sg-brand-new'), { tag: 'sg-brand-new', observed: [], events: [], shadow: false, mode: 'patch', unlisted: true });
  assert.equal(treatmentFor(table, 'div'), null);
  assert.equal(treatmentFor(table, 'my-sg-tabs'), null);
  assert.equal(treatmentFor(undefined, 'sg-x').mode, 'patch');
});

test('shapeKey ignores values and words, not structure', () => {
  assert.equal(shapeKey(tabs()), shapeKey(tabs('Other label', 'Other words')));
  assert.notEqual(shapeKey(tabs()), shapeKey([...tabs(), el('section', 1)]));
  assert.notEqual(shapeKey([el('div', 0), el('p', 1)]), shapeKey([el('div', 0), el('p', 2)]), 'depth is part of the shape');
  assert.notEqual(shapeKey([el('p', 1), tx(2, 'a')]), shapeKey([el('p', 1)]));
});

test('shapeKey counts depth from the first entry, so a piece keys the same alone or inside another', () => {
  const nested = tabs().map(e => ({ ...e, depth: e.depth + 3 }));
  assert.equal(shapeKey(nested), shapeKey(tabs()));
  assert.deepEqual(diffEntries(nested, tabs()), { same: true, shape: false, ops: [] });
});

test('diffEntries: identical markup is `same`', () => {
  assert.deepEqual(diffEntries(tabs(), tabs()), { same: true, shape: false, ops: [] });
});

test('diffEntries: changed words and attributes come back as ops at the right index', () => {
  const next = tabs('Overview', 'Updated 7 times.');
  next[2].attrs.href = '#summary';
  next[5].attrs['data-n'] = '7';
  const d = diffEntries(tabs(), next);
  assert.equal(d.same, false);
  assert.equal(d.shape, false);
  assert.deepEqual(d.ops, [
    { i: 2, set: { href: '#summary' }, remove: [] },
    { i: 5, set: { 'data-n': '7' }, remove: [] },
    { i: 6, text: 'Updated 7 times.' },
  ]);
});

test('diffEntries: an attribute the server dropped is a remove', () => {
  const base = tabs(); base[0].attrs.hidden = '';
  assert.deepEqual(diffEntries(base, tabs()).ops, [{ i: 0, set: {}, remove: ['hidden'] }]);
});

test('diffEntries: a different skeleton is `shape`, with no ops to trust', () => {
  const longer = [...tabs(), el('section', 1, { id: 'notes' })];
  assert.deepEqual(diffEntries(tabs(), longer), { same: false, shape: true, ops: [] });
  assert.equal(diffEntries(tabs(), undefined).shape, true);
  assert.equal(diffEntries(undefined, tabs()).shape, true);
  const retagged = tabs(); retagged[2] = el('button', 2);
  assert.equal(diffEntries(tabs(), retagged).shape, true);
});

test('attrVerdict: an unchanged server value keeps what the page holds, a changed one wins', () => {
  assert.equal(attrVerdict('0.4', '0.4'), 'keep');
  assert.equal(attrVerdict('0.4', '0.9'), 'set');
  assert.equal(attrVerdict(undefined, 'x'), 'set', 'a new attribute from the server');
  assert.equal(attrVerdict('x', null), 'remove', 'the server stopped sending it');
  assert.equal(attrVerdict(undefined, null), 'keep', 'the piece added it for itself (role, aria-selected, class): not the morph\'s to strip');
  assert.equal(attrVerdict('', ''), 'keep', 'an empty value is still a value');
  assert.equal(attrVerdict('', null), 'remove');
});

test('hostOverride reads only the three words it knows', () => {
  assert.equal(hostOverride({ 'data-sg-morph': 'keep' }), 'keep');
  assert.equal(hostOverride({ 'data-sg-morph': 'renew' }), 'renew');
  assert.equal(hostOverride({ 'data-sg-morph': 'reset' }), 'reset');
  for (const v of ['', 'patch', 'KEEP', 'RESET', 'true']) assert.equal(hostOverride({ 'data-sg-morph': v }), null, v);
  assert.equal(hostOverride({}), null);
  assert.equal(hostOverride(undefined), null);
});

test('planHost: unchanged markup is skipped', () => {
  assert.equal(planHost({ treatment: treatmentFor({}, 'sg-tabs'), baseline: tabs(), next: tabs() }).action, 'skip');
});

test('planHost: same shape, new words is a patch that carries the ops', () => {
  const p = planHost({ treatment: treatmentFor({}, 'sg-tabs'), baseline: tabs(), next: tabs('Overview', 'Updated 2 times.') });
  assert.equal(p.action, 'patch');
  assert.deepEqual(p.ops, [{ i: 6, text: 'Updated 2 times.' }]);
});

test('planHost: a changed structure renews the piece', () => {
  const p = planHost({ treatment: treatmentFor({}, 'sg-tabs'), baseline: tabs(), next: [...tabs(), el('section', 1)] });
  assert.equal(p.action, 'renew');
  assert.match(p.reason, /structure/);
});

test('planHost: with no baseline the piece is renewed, and the reason says why', () => {
  const p = planHost({ treatment: treatmentFor({}, 'sg-tabs'), baseline: undefined, next: tabs() });
  assert.equal(p.action, 'renew');
  assert.match(p.reason, /baseline/);
});

test('planHost: a shadow-DOM piece goes to htmx\'s own morph', () => {
  const table = treatmentTable(cem);
  const next = [el('sg-scene', 0, { name: 'kolam' }), el('h2', 1), tx(2, 'Ledger')];
  assert.equal(planHost({ treatment: treatmentFor(table, 'sg-scene'), baseline: undefined, next }).action, 'native');
  assert.equal(planHost({ treatment: treatmentFor(table, 'sg-scene'), baseline: next, next }).action, 'native');
});

test('planHost: the server\'s data-sg-morph word beats the plan', () => {
  const kept = tabs('Changed'); kept[0].attrs['data-sg-morph'] = 'keep';
  assert.equal(planHost({ treatment: treatmentFor({}, 'sg-tabs'), baseline: tabs(), next: kept }).action, 'skip');
  const renewed = tabs(); renewed[0].attrs['data-sg-morph'] = 'renew';
  assert.equal(planHost({ treatment: treatmentFor({}, 'sg-tabs'), baseline: tabs(), next: renewed }).action, 'renew');
});

test('planHost: reset renews like renew but says to carry nothing over; renew does not', () => {
  const same = tabs();
  const reset = tabs(); reset[0].attrs['data-sg-morph'] = 'reset';
  const p = planHost({ treatment: treatmentFor({}, 'sg-tabs'), baseline: same, next: reset });
  assert.equal(p.action, 'renew', 'rebuilt even though nothing else changed');
  assert.equal(p.reset, true);
  assert.match(p.reason, /reset/);
  const renew = tabs(); renew[0].attrs['data-sg-morph'] = 'renew';
  assert.equal(planHost({ treatment: treatmentFor({}, 'sg-tabs'), baseline: same, next: renew }).reset, undefined);
  assert.equal(planHost({ treatment: treatmentFor({}, 'sg-tabs'), baseline: same, next: tabs('Changed') }).reset, undefined, 'a plain structural change keeps the place');
  assert.equal(planHost({ treatment: treatmentFor({}, 'sg-scene'.replace('scene','tabs')), baseline: undefined, next: reset }).reset, true, 'with no baseline too');
});

test('pendingState marks the target busy and the source pending while a request is in flight, and clears both after', () => {
  assert.deepEqual(pendingState('start'), { target: { 'aria-busy': 'true' }, marked: { 'data-sg-pending': '' } });
  assert.deepEqual(pendingState('end'), { target: { 'aria-busy': null }, marked: { 'data-sg-pending': null } });
});

test('indicatorKind: only a determinate sg-progress is a measured thing', () => {
  assert.equal(indicatorKind({ tag: 'sg-progress', determinate: true }), 'measured');
  assert.equal(indicatorKind({ tag: 'sg-progress', determinate: false }), 'waiting');
  assert.equal(indicatorKind({ tag: 'sg-loader', determinate: false }), 'waiting');
  assert.equal(indicatorKind({ tag: 'div', determinate: true }), 'waiting');
});
