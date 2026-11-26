import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createBriefHandler, memoryStore, initialBrief, figures, rupees, markHandled, applyCheck, renderCard, renderBrief } from './handler.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const call = (handler, method, p, init = {}) => handler(new Request(`http://brief.test${p}`, { method, ...init }));
const make = () => {
  const store = memoryStore(initialBrief());
  const delays = [];
  const handler = createBriefHandler({ store, delay: async ms => { delays.push(ms); }, stepMs: 7 });
  return { store, handler, delays };
};
/** The parts of a body: every <hx-partial>'s target, swap and the text inside it. */
const partials = body => [...body.matchAll(/<hx-partial hx-target="([^"]*)" hx-swap="([^"]*)">([\s\S]*?)<\/hx-partial>/g)].map(m => ({ target: m[1], swap: m[2], inner: m[3] }));
/** The frames of an event stream, each as its data lines joined. */
const frames = text => text.split('\n\n').filter(Boolean).map(f => f.split('\n').map(l => { assert.match(l, /^data: ?/, `a frame line: ${l}`); return l.slice(6); }).join('\n'));

test('figures: open, handled (with the earlier ones), money to pay and to receive kept apart, in lakh grouping, the earliest deadline', () => {
  const f = figures(initialBrief());
  assert.deepEqual(f, { open: 4, handled: 3, toPay: 15400, toReceive: 3500, next: 'Fri 13 Nov' });
  assert.equal(rupees(0), '₹0');
  assert.equal(rupees(950), '₹950');
  assert.equal(rupees(18900), '₹18,900');
  assert.equal(rupees(123456), '₹1,23,456');
  assert.equal(rupees(12345678), '₹1,23,45,678');
  const none = { ...initialBrief(), items: [] };
  assert.equal(figures(none).next, 'Nothing due');
});

test('figures never add money going out to money coming in: each item has a direction and the strip keeps the two apart', () => {
  const s = initialBrief();
  assert.deepEqual(s.items.filter(i => i.amount).map(i => [i.id, i.kind]), [['cloth', 'pay'], ['bridal', 'receive'], ['licence', 'pay']]);
  const paid = figures(markHandled(s, 'cloth').state);
  assert.deepEqual([paid.toPay, paid.toReceive], [1200, 3500], 'paying Rodrigues lowers only To pay');
  const got = figures(applyCheck(s).state);
  assert.deepEqual([got.toPay, got.toReceive], [15400, 4100], 'a new order to receive raises only To receive');
  assert.match(String(renderBrief(s)), /<dt>To pay<\/dt><dd>₹15,400<\/dd>[\s\S]*<dt>To receive<\/dt><dd>₹3,500<\/dd>/);
  assert.doesNotMatch(String(renderBrief(s)), /Money waiting|₹18,900/);
});

test('the Check for updates button holds the line while a check runs: hx-sync="this:drop", and no disabled (focus stays)', () => {
  const body = String(renderBrief(initialBrief()));
  const button = body.match(/<button[^>]*id="check"[^>]*>/)[0];
  assert.match(button, /hx-sync="this:drop"/);
  assert.doesNotMatch(button, /disabled/);
});

test('markHandled and applyCheck return a new state and never change the one passed in', () => {
  const s = initialBrief(), before = JSON.stringify(s);
  const a = markHandled(s, 'cloth');
  assert.equal(a.found, true); assert.equal(a.already, false);
  assert.equal(a.state.items.find(i => i.id === 'cloth').status, 'handled');
  assert.equal(JSON.stringify(s), before);
  assert.deepEqual(markHandled(a.state, 'cloth').already, true);
  assert.equal(markHandled(s, 'nope').found, false);
  const c = applyCheck(s);
  assert.equal(c.added.id, 'dsouza'); assert.equal(c.state.items.length, s.items.length + 1);
  assert.equal(JSON.stringify(s), before);
  assert.equal(applyCheck(c.state).added, null, 'a second check finds nothing new');
});

test('GET /brief answers the whole region: heading, strip, check button, every card', async () => {
  const { handler } = make();
  const res = await call(handler, 'GET', '/brief');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /^text\/html/);
  const body = await res.text();
  for (const needle of ['<h2 id="brief-h">Fátima Tailoring, Panjim</h2>', 'id="stats"', 'hx-post="/brief/check"', 'id="check-status" class="brief-check__line" role="status"', 'id="item-cloth"', 'id="item-lobo"', 'hx-post="/brief/items/bridal/handled"']) assert.ok(body.includes(needle), needle);
  assert.equal(partials(body).length, 0, 'the page itself holds no partials');
});

test('Mark done: one response holds three partials, in order, with these targets and swaps', async () => {
  const { handler, store } = make();
  const res = await call(handler, 'POST', '/brief/items/bridal/handled');
  assert.equal(res.status, 200);
  const p = partials(await res.text());
  assert.deepEqual(p.map(x => [x.target, x.swap]), [['#item-bridal', 'outerMorph'], ['#stats', 'outerMorph'], ['sg-toast-region', 'beforeend']]);
  assert.match(p[0].inner, /data-state="handled"/);
  assert.match(p[0].inner, /<h3 id="item-bridal-h" class="brief-card__title" tabindex="-1" autofocus>/, 'focus lands on the heading');
  assert.doesNotMatch(p[0].inner, /<button/, 'a done card has no Mark done button');
  assert.match(p[1].inner, /<dt>Open<\/dt><dd>3<\/dd>/);
  assert.match(p[1].inner, /<dt>Done this week<\/dt><dd>4<\/dd>/);
  assert.match(p[1].inner, /<dt>To pay<\/dt><dd>₹15,400<\/dd>/);
  assert.match(p[1].inner, /<dt>To receive<\/dt><dd>₹0<\/dd>/);
  assert.match(p[2].inner, /<sg-toast tone="success"><strong class="sg-toast-title">Marked done<\/strong> Collect payment for the Fernandes bridal order<\/sg-toast>/);
  assert.equal(store.get().items.find(i => i.id === 'bridal').status, 'handled', 'the store holds the new state');
});

test('Mark done twice: the second answer says so and changes no figure', async () => {
  const { handler } = make();
  await call(handler, 'POST', '/brief/items/cloth/handled');
  const again = partials(await (await call(handler, 'POST', '/brief/items/cloth/handled')).text());
  assert.match(again[2].inner, /tone="info"[^>]*><strong class="sg-toast-title">Already done/);
  assert.match(again[1].inner, /<dt>Done this week<\/dt><dd>4<\/dd>/);
});

test('an item that is not there: 404 with an error toast (htmx 4 swaps a 404 body); a wrong method is a 405 with Allow', async () => {
  const { handler } = make();
  const missing = await call(handler, 'POST', '/brief/items/nope/handled');
  assert.equal(missing.status, 404);
  const p = partials(await missing.text());
  assert.equal(p.length, 1);
  assert.match(p[0].inner, /tone="error"/);
  assert.equal((await call(handler, 'POST', '/brief/items/%E0%A4%A/handled')).status, 404, 'a malformed escape is just an item that is not there');
  const wrong = await call(handler, 'GET', '/brief/items/cloth/handled');
  assert.equal(wrong.status, 405); assert.equal(wrong.headers.get('allow'), 'POST');
  assert.equal((await call(handler, 'POST', '/brief')).headers.get('allow'), 'GET');
  assert.equal((await call(handler, 'GET', '/brief/check')).status, 405);
  assert.equal((await call(handler, 'GET', '/elsewhere')).status, 404);
  assert.equal((await call(handler, 'GET', '/brief/unknown')).status, 404);
});

test('a path with a trailing slash works, and a different base moves every route and every hx-post', async () => {
  const { store } = make();
  const handler = createBriefHandler({ store, base: '/api/brief', delay: async () => {} });
  const page = await (await call(handler, 'GET', '/api/brief/')).text();
  assert.ok(page.includes('hx-post="/api/brief/check"') && page.includes('hx-post="/api/brief/items/cloth/handled"'));
  assert.equal((await call(handler, 'GET', '/brief')).status, 404);
});

test('POST /brief/check streams: event-stream headers, four frames in order, the bar and the line each time', async () => {
  const { handler, delays } = make();
  const res = await call(handler, 'POST', '/brief/check');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /^text\/event-stream/);
  assert.match(res.headers.get('cache-control'), /no-cache/);
  const text = await res.text();
  assert.ok(text.endsWith('\n\n'), 'the last frame is closed');
  const f = frames(text);
  assert.equal(f.length, 4);
  const bars = f.map(x => x.match(/<progress value="([^"]+)" max="1">/)[1]);
  assert.deepEqual(bars, ['0.25', '0.6', '0.85', '1']);
  assert.deepEqual(f.map(x => partials(x).map(p => p.target)), [
    ['#check-progress', '#check-status'], ['#check-progress', '#check-status'], ['#check-progress', '#check-status', '#cards', '#stats'], ['#check-progress', '#check-status'],
  ]);
  assert.match(partials(f[3])[1].inner, /^Checked just now\. 1 new item\.$/);
  assert.deepEqual(delays, [7, 7, 7], 'it waits between events with the delay it was given, and not after the last');
});

test('the stream is lazy and ordered: a frame arrives only when the delay lets the next one go', async () => {
  const store = memoryStore(initialBrief());
  const gates = [];
  const handler = createBriefHandler({ store, delay: () => new Promise(r => gates.push(r)) });
  const res = await call(handler, 'POST', '/brief/check');
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  const next = async () => dec.decode((await reader.read()).value);
  assert.match(await next(), /value="0.25"/);
  assert.equal(gates.length, 0, 'nothing is waiting until the first frame has been read');
  let second = null;
  const pending = next().then(v => { second = v; });
  await new Promise(r => setTimeout(r, 30));
  assert.equal(second, null, 'no second frame while the delay is closed (so a bar never moves by itself)');
  gates.shift()();
  await pending;
  assert.match(second, /value="0.6"/);
  const cancelled = reader.cancel();
  for (let i = 0; i < 20; i++) { await new Promise(r => setTimeout(r, 5)); while (gates.length) gates.shift()(); } // a cancel waits behind the delay the stream is in, as it would behind a timer
  await cancelled;
});

test('the list in the third event is the whole list with the new card at the end; a second check adds nothing', async () => {
  const { handler, store } = make();
  const first = frames(await (await call(handler, 'POST', '/brief/check')).text());
  const cards = partials(first[2]).find(p => p.target === '#cards');
  assert.equal(cards.swap, 'innerMorph');
  const ids = [...cards.inner.matchAll(/<article id="(item-[a-z]+)"/g)].map(m => m[1]);
  assert.deepEqual(ids, ['item-cloth', 'item-bridal', 'item-chai', 'item-licence', 'item-lobo', 'item-dsouza']);
  assert.match(cards.inner, /<sg-badge tone="info">New<\/sg-badge>/);
  assert.equal(store.get().items.length, 6);
  const second = frames(await (await call(handler, 'POST', '/brief/check')).text());
  assert.equal(partials(second[2]).length, 2, 'no list and no strip: nothing changed');
  assert.match(partials(second[3])[1].inner, /No updates since the last check/);
  assert.equal(store.get().items.length, 6);
});

test('typed characters come out escaped in every place the data is used: text, an attribute, a toast, a stream line, a detail', async () => {
  const { handler } = make();
  const page = await (await call(handler, 'GET', '/brief')).text();
  assert.ok(page.includes('Café &lt;Ponda&gt; &quot;Chai Stop&quot; wants 20 aprons'), 'the heading');
  assert.ok(page.includes('aria-label="Mark done: Café &lt;Ponda&gt; &quot;Chai Stop&quot; wants 20 aprons"'), 'the attribute stays inside its quotes');
  assert.ok(page.includes('Their note: rush order &amp; &quot;no hurry on the colour&quot;.'), 'the note');
  assert.ok(page.includes('Sizes &lt;S&gt; and &lt;L&gt; only'), 'the detail');
  for (const bad of ['<S>', '<L>', '<Ponda>']) assert.ok(!page.includes(bad), `no raw ${bad} in the page`);
  const toast = await (await call(handler, 'POST', '/brief/items/chai/handled')).text();
  assert.ok(toast.includes(`<strong class="sg-toast-title">Marked done</strong> Café &lt;Ponda&gt;`));
  assert.ok(!toast.includes('<Ponda>'));
  // a stream line made from data (the new item's title holds apostrophes)
  const line = frames(await (await call(handler, 'POST', '/brief/check')).text())[2];
  assert.ok(line.includes('Found a new order: Alter Mrs. D&#39;Souza&#39;s sari blouse.'));
});

test('attack payloads are escaped in every place too: an image with onerror, a script, a stray </details>', async () => {
  const attack = initialBrief();
  const chai = attack.items.find(i => i.id === 'chai');
  chai.title = '<script>alert(0)</script>Chai "Stop"';
  chai.body = 'Their note: <img src=x onerror=alert(1)> rush order';
  chai.more.text = '</details><script>alert(2)</script> 12 small, <b>8</b> large.';
  const handler = createBriefHandler({ store: memoryStore(attack), delay: async () => {} });
  const page = await (await call(handler, 'GET', '/brief')).text();
  assert.ok(page.includes('&lt;img src=x onerror=alert(1)&gt;'), 'the note');
  assert.ok(page.includes('&lt;/details&gt;&lt;script&gt;alert(2)&lt;/script&gt;'), 'the detail');
  assert.ok(page.includes('&lt;script&gt;alert(0)&lt;/script&gt;Chai &quot;Stop&quot;'), 'the heading');
  for (const bad of ['<img', '<script', '<b>', 'onerror=alert(1)>']) assert.ok(!page.includes(bad), `no raw ${bad} in the page`);
  assert.equal((page.match(/<\/details>/g) ?? []).length, page.match(/<details/g).length, 'every details closes once, where the card closes it');
  assert.ok(!/\sonerror=/.test(page.replace(/&lt;[^]*?&gt;/g, '')), 'no attribute named onerror');
  const toast = await (await call(handler, 'POST', '/brief/items/chai/handled')).text();
  assert.ok(!toast.includes('<script'), 'the toast');
  const check = await (await call(handler, 'POST', '/brief/check')).text();
  assert.ok(!check.includes('<img') && !check.includes('<script'), 'the stream, whose third event sends every card again');
});

test('an item id that could break a selector or an attribute is refused when drawn', () => {
  assert.throws(() => renderCard({ id: 'a"><img>', status: 'open', title: 't', body: 'b', dueLabel: 'x' }), TypeError);
  assert.throws(() => renderCard({ id: 'Upper', status: 'open', title: 't', body: 'b', dueLabel: 'x' }), TypeError);
  assert.doesNotThrow(() => renderBrief(initialBrief()));
});

test('createBriefHandler needs a store', () => {
  assert.throws(() => createBriefHandler({}), /store/);
  assert.throws(() => createBriefHandler({ store: { get() {} } }), /store/);
});

test('an async store works the same as a sync one (a D1 or KV store is async)', async () => {
  let held = initialBrief();
  const store = { get: async () => structuredClone(held), set: async s => { held = structuredClone(s); } };
  const handler = createBriefHandler({ store, delay: async () => {} });
  await call(handler, 'POST', '/brief/items/licence/handled');
  assert.equal(held.items.find(i => i.id === 'licence').status, 'handled');
  const f = frames(await (await call(handler, 'POST', '/brief/check')).text());
  assert.equal(f.length, 4);
  assert.equal(held.checked, true);
});

// ── import purity ───────────────────────────────────────────────────────────────

test('import purity: handler.js imports only relative paths and htmx.server.js, and has no node: import', () => {
  const src = fs.readFileSync(path.join(HERE, 'handler.js'), 'utf8');
  const specs = [...src.matchAll(/^\s*import\s[^'"]*['"]([^'"]+)['"]/gm)].map(m => m[1]);
  const dynamic = [...src.matchAll(/\bimport\s*\(\s*['"]([^'"]+)['"]/g)].map(m => m[1]);
  assert.deepEqual(specs, ['../../htmx/htmx.server.js']);
  assert.deepEqual(dynamic, []);
  assert.ok(!/\brequire\s*\(/.test(src) && !/node:/.test(src.replace(/\/\/.*$/gm, '')), 'no node: import, no require');
  const server = fs.readFileSync(path.join(HERE, '../../htmx/htmx.server.js'), 'utf8');
  assert.ok(!/^\s*import\s/m.test(server), 'and htmx.server.js itself imports nothing');
});

test('import purity: importing the module reads no clock, draws no random number and makes no id, and touches no network or storage', async () => {
  const calls = [];
  const saved = new Map();
  const spy = (obj, name, label) => {
    const orig = obj[name];
    saved.set(`${label}`, [obj, name, orig]);
    obj[name] = new Proxy(orig, { apply() { calls.push(label); throw new Error(`${label} called at import`); }, construct() { calls.push(label); throw new Error(`${label} constructed at import`); } });
  };
  spy(Math, 'random', 'Math.random');
  spy(Date, 'now', 'Date.now');
  spy(globalThis, 'Date', 'new Date');
  spy(globalThis, 'fetch', 'fetch');
  spy(globalThis, 'setTimeout', 'setTimeout');
  spy(globalThis, 'setInterval', 'setInterval');
  if (globalThis.crypto) { spy(globalThis.crypto, 'randomUUID', 'crypto.randomUUID'); spy(globalThis.crypto, 'getRandomValues', 'crypto.getRandomValues'); }
  if (globalThis.performance) spy(globalThis.performance, 'now', 'performance.now');
  try {
    await import(`${pathToFileURL(path.join(HERE, 'handler.js')).href}?pure=${saved.size}`); // a URL the test runner has not loaded yet
  } finally {
    for (const [obj, name, orig] of saved.values()) obj[name] = orig;
  }
  assert.deepEqual(calls, [], 'nothing at module scope');
});

test('the purity spy can fail: a module that calls Math.random at load is caught', async () => {
  const dir = fs.mkdtempSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '.purity-'));
  const bad = path.join(dir, 'bad.js');
  fs.writeFileSync(bad, 'export const id = Math.random();\n');
  const orig = Math.random;
  let threw = false;
  Math.random = new Proxy(orig, { apply() { threw = true; throw new Error('Math.random called at import'); } });
  try { await import(pathToFileURL(bad).href); } catch { /* the spy threw */ } finally { Math.random = orig; fs.rmSync(dir, { recursive: true, force: true }); }
  assert.equal(threw, true);
});
