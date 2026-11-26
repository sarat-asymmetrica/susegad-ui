// The demo's handler is the worked example of the server helpers: plain data in, safe Susegad markup out.

import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState, renderApp, handle } from './demo.handler.js';

test('the page renders every piece the demo shows, from plain data', () => {
  const out = String(renderApp(initialState()));
  for (const id of ['sync', 'tabs', 'ask', 'who-field', 'ledger', 'sc']) assert.match(out, new RegExp(`id="${id}"`), id);
  for (const tag of ['sg-progress', 'sg-tabs', 'sg-dialog', 'sg-field', 'sg-data-table', 'sg-scene']) assert.ok(out.includes(`<${tag}`), tag);
});

test('hostile data in an invoice becomes text: no tag, no attribute, no entity left half-open', () => {
  const state = initialState();
  state.invoices.push({ buyer: '<img src=x onerror=alert(1)>', due: 1 }, { buyer: '"><script>x()</script>', due: 2 });
  state.who = '"><img src=x onerror=alert(1)>';
  const out = String(renderApp(state));
  assert.ok(!/<img/.test(out) && !/<script/.test(out), 'no injected tag');
  assert.ok(out.includes('&lt;img src=x onerror=alert(1)&gt;'), 'shown as text');
  assert.ok(out.includes('Café &lt;Ponda&gt; &quot;Chai Stop&quot;'), 'the built-in hostile buyer is escaped');
  assert.ok(out.includes('value="&quot;&gt;&lt;img src=x onerror=alert(1)&gt;"'), 'and inside an attribute');
});

test('a refresh changes the neighbours and the value, and asks for nothing else to change', () => {
  const state = initialState();
  const reply = handle({ method: 'GET', path: '/demo/refresh', state });
  assert.equal(reply.status, 200);
  assert.match(reply.headers['content-type'], /text\/html/);
  assert.equal(state.changes, 1);
  assert.match(reply.body, /1 change today/);
  assert.match(reply.body, /value="0\.5"/);
});

test('the counts read as English at 0, 1 and many', () => {
  const at = changes => String(renderApp({ ...initialState(), changes }));
  assert.match(at(0), /0 changes today/);
  assert.match(at(0), /Not updated yet\./);
  assert.match(at(1), /1 change today/);
  assert.match(at(1), /Updated once\./);
  assert.match(at(2), /2 changes today/);
  assert.match(at(2), /Updated 2 times\./);
  assert.ok(!/1 changes|1 times/.test(at(1)));
});

test('adding an invoice adds a table row', () => {
  const state = initialState();
  const before = String(renderApp(state)).split('<tr>').length;
  const reply = handle({ method: 'POST', path: '/demo/invoice', state });
  assert.equal(reply.body.split('<tr>').length, before + 1);
});

test('the sync route streams three events, each a pair of partials, and ends', async () => {
  const state = initialState();
  const reply = handle({ method: 'POST', path: '/demo/sync', state });
  assert.match(reply.headers['content-type'], /^text\/event-stream/);
  const text = await new Response(reply.body).text();
  const events = text.split('\n\n').filter(Boolean);
  assert.equal(events.length, 3);
  for (const e of events) {
    assert.ok(e.split('\n').every(l => l.startsWith('data: ')), 'only data lines');
    assert.match(e, /<hx-partial hx-target="#sync progress" hx-swap="outerMorph">/);
    assert.match(e, /<hx-partial hx-target="#count" hx-swap="innerHTML">/);
  }
  assert.match(events.at(-1), /value="1"/);
  assert.equal(state.progress, 1);
});

test('an unknown path answers 404 and does not echo the path as markup', () => {
  const reply = handle({ method: 'GET', path: '/demo/<script>', state: initialState() });
  assert.equal(reply.status, 404);
  assert.ok(!reply.body.includes('<script>'));
});
