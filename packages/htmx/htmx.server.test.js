// Tests for the server helpers: escaping first, with hostile strings, then the envelopes and the event frame.
// `SG_HTMX_SERVER` points the suite at another file, so htmx.fixtures.test.js can run it against a broken copy.

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const file = process.env.SG_HTMX_SERVER ? path.resolve(process.env.SG_HTMX_SERVER) : path.join(here, 'htmx.server.js');
const server = await import(pathToFileURL(file).href);
const { Safe, raw, escapeText, escapeAttr, attrs, content, sg, html, partial, fragments, sseEvent, sseKeepAlive, sseHeaders, sseStream } = server;

// Strings an attacker or an unlucky user could put in a name, a label or a number field.
const HOSTILE = [
  '<script>alert(1)</script>',
  '"><img src=x onerror=alert(1)>',
  "' onmouseover='alert(1)",
  '`; alert(1); `',
  '</sg-progress><script>x()</script><sg-progress>',
  'a & b < c > d',
  '&lt;already&gt;',
  '\u2028\u2029',
  'line one\nline two\r\nline three',
  '\0',
];

/** The attribute names a browser would read from the first opening tag: quoted, single-quoted or bare values. */
const attrNamesOf = markup => {
  const open = /^<[a-zA-Z][\w:-]*((?:\s+[^\s"'<>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*\/?>/.exec(markup);
  assert.ok(open, 'the opening tag is well formed: ' + markup.slice(0, 80));
  const names = [];
  for (const m of open[1].matchAll(/\s+([^\s"'<>/=]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?/g)) names.push(m[1]);
  return names;
};

/** What a browser's parser would find: tags other than the ones we wrote, and attributes other than ours. */
const tagsIn = s => [...s.matchAll(/<\/?([a-zA-Z][\w:-]*)/g)].map(m => m[1].toLowerCase());

test('escapeText leaves no markup in text', () => {
  for (const h of HOSTILE) {
    const out = escapeText(h);
    assert.ok(!/[<>]/.test(out), `${JSON.stringify(h)} -> ${out}`);
    assert.ok(!/&(?!amp;|lt;|gt;)/.test(out), 'every & is escaped');
  }
  assert.equal(escapeText('a & b < c'), 'a &amp; b &lt; c');
  assert.equal(escapeText(null), '');
  assert.equal(escapeText(0), '0');
});

test('escapeAttr keeps a value inside its quotes, double or single, and out of backtick-quoted hands', () => {
  for (const h of HOSTILE) {
    const out = escapeAttr(h);
    assert.ok(!/["'`<>]/.test(out), `${JSON.stringify(h)} -> ${out}`);
  }
  assert.equal(escapeAttr(`"x" 'y'`), '&quot;x&quot; &#39;y&#39;');
});

test('a hostile label cannot leave its attribute', () => {
  for (const h of HOSTILE) {
    const out = sg('sg-progress', { label: h }).toString();
    assert.deepEqual(tagsIn(out), ['sg-progress', 'sg-progress'], `${JSON.stringify(h)} -> ${out}`);
    assert.deepEqual(attrNamesOf(out), ['label'], 'no attribute was injected');
  }
});

test('hostile text becomes text, whatever tag it sits in', () => {
  for (const h of HOSTILE) {
    const out = sg('sg-badge', {}, h).toString();
    assert.deepEqual(tagsIn(out), ['sg-badge', 'sg-badge'], `${JSON.stringify(h)} -> ${out}`);
  }
});

test('attrs: true is bare, false and null are left out, numbers are written, names are checked', () => {
  assert.equal(attrs({ hidden: true, disabled: false, title: null, alt: undefined, value: 0.4, max: 1 }), ' hidden value="0.4" max="1"');
  for (const bad of ['x onload', 'a"b', 'a b', '<x', 'a>b', '', '1a', 'a=b', "a'b", 'a/b']) {
    assert.throws(() => attrs({ [bad]: 'v' }), TypeError, JSON.stringify(bad));
  }
  assert.doesNotThrow(() => attrs({ 'data-sg-morph': 'keep', 'aria-label': 'x', 'hx-on:click': undefined }));
});

test('attrs refuses event-handler attributes, in any case', () => {
  for (const name of ['onclick', 'onerror', 'ONLOAD', 'onfocusin']) assert.throws(() => attrs({ [name]: 'alert(1)' }), /event-handler/, name);
  assert.throws(() => attrs({ one: '1' }), /event-handler/, 'any name that starts with on is refused: the list of handlers is not ours to keep');
});

// htmx 4.0.1 runs script from these places (read in node_modules/htmx.org/dist/htmx.js): an hx-on attribute
// in any spelling (#handleHxOnAttributes, including the data-hx- prefix and a metaCharacter other than ':'),
// a `js:` or `javascript:` value of hx-get/post/put/patch/delete/action (request action), hx-confirm,
// hx-vals and hx-headers (#getAttributeObject), a bracketed filter in hx-trigger (#executeJavaScript), and,
// on a boosted element, the href, action or formaction value (#determineMethodAndAction, htmx.js:347, becomes
// ctx.request.action, and the request code at htmx.js:518 runs it if it starts js: or javascript:).
// Every one of those goes through #executeJavaScript, the only `new Function` in htmx.js (hx-sse.js has none).
// A swapped <script> is a further site (#processScripts, htmx.js:1232) that attrs() cannot see: see the docs.
test('attrs refuses hx-on in every htmx 4 spelling', () => {
  for (const name of ['hx-on', 'hx-on:click', 'hx-on::after-request', 'hx-on-click', 'hx-on--after-request', 'hx-on_click', 'data-hx-on', 'data-hx-on:click', 'data-hx-on-click', 'DATA-HX-ON:CLICK', 'Hx-On:Click', 'hx-on.click']) {
    assert.throws(() => attrs({ [name]: 'alert(1)' }), /script|event-handler|not allowed/, name);
    assert.throws(() => sg('sg-x', { [name]: 'alert(1)' }), TypeError, name);
  }
  assert.doesNotThrow(() => attrs({ 'hx-get': '/x', 'hx-target': '#a', 'hx-swap': 'outerMorph', 'hx-post': '/y', 'data-hx-get': '/z', 'hx-disable': true }), 'ordinary hx attributes stay');
});

test('attrs refuses a value htmx would run as script, on the attributes where it does', () => {
  for (const name of ['hx-get', 'hx-post', 'hx-put', 'hx-patch', 'hx-delete', 'hx-action', 'hx-confirm', 'hx-vals', 'hx-headers', 'data-hx-vals', 'hx-vals:inherited', 'hx-headers:inherited', 'hx-status:422', 'hx-whatever']) {
    for (const value of ['js:alert(1)', 'javascript:alert(1)', 'JS:alert(1)', 'Javascript:alert(1)', '  js:alert(1)', '\n\tjs:alert(1)']) {
      assert.throws(() => attrs({ [name]: value }), /script|js:/, `${name}=${JSON.stringify(value)}`);
    }
  }
  for (const name of ['hx-trigger', 'data-hx-trigger', 'hx-trigger:inherited']) {
    assert.throws(() => attrs({ [name]: 'click[window.x=1]' }), /script|filter/, name);
    assert.throws(() => attrs({ [name]: "keyup[key=='Enter'] delay:200ms" }), /script|filter/, name);
  }
  assert.equal(attrs({ 'hx-trigger': 'click delay:200ms' }), ' hx-trigger="click delay:200ms"');
  assert.equal(attrs({ 'hx-vals': '{"id": 4}', 'hx-get': '/js/app', 'hx-confirm': 'Delete this row?', title: 'js:alert(1) is just a title' }), ' hx-vals="{&quot;id&quot;: 4}" hx-get="/js/app" hx-confirm="Delete this row?" title="js:alert(1) is just a title"');
});

test('attrs refuses a script URL in href, action and formaction (S1b: a boosted element runs js: in htmx 4.0.1)', () => {
  for (const name of ['href', 'action', 'formaction', 'HREF', 'formAction']) {
    for (const value of ['js:alert(1)', 'javascript:alert(1)', 'JS:alert(1)', '  js:alert(1)', '\n\tjs:alert(1)', 'java\tscript:alert(1)', 'vbscript:msgbox(1)', 'data:text/html,<script>1</script>', ' DATA:text/html;base64,AAAA']) {
      assert.throws(() => attrs({ [name]: value }), /script|js:|data:/, `${name}=${JSON.stringify(value)}`);
      assert.throws(() => attrs({ 'hx-boost': 'true', [name]: value }), TypeError, `boosted ${name}`);
      assert.throws(() => sg('sg-x', { [name]: value }), TypeError, `sg ${name}`);
    }
  }
  assert.equal(attrs({ href: '/js/app', action: '/post?x=js:1', formaction: 'https://example.com/a', 'hx-boost': 'true' }), ' href="/js/app" action="/post?x=js:1" formaction="https://example.com/a" hx-boost="true"');
  assert.equal(attrs({ href: 'data:image/png;base64,AAAA', title: 'js:1' }), ' href="data:image/png;base64,AAAA" title="js:1"', 'other data: URLs and other attributes stay');
});

test('sg refuses anything that is not an sg-* name', () => {
  for (const bad of ['div', 'sg-', 'sg-Tabs', 'sg-x y', 'sg-x"', 'sg-x><script>', '', undefined, 'SG-TABS']) {
    assert.throws(() => sg(bad), TypeError, JSON.stringify(bad));
  }
  assert.equal(sg('sg-tabs').toString(), '<sg-tabs></sg-tabs>');
  assert.equal(sg('sg-data-table', { id: 'ledger' }).toString(), '<sg-data-table id="ledger"></sg-data-table>');
});

test('a Safe child is placed as it is; a plain string child is escaped; arrays and nested sg() compose', () => {
  const inner = sg('sg-badge', {}, 'New');
  assert.equal(sg('sg-card-x', {}, inner).toString(), '<sg-card-x><sg-badge>New</sg-badge></sg-card-x>');
  assert.equal(sg('sg-badge', {}, '<b>').toString(), '<sg-badge>&lt;b&gt;</sg-badge>');
  assert.equal(sg('sg-badge', {}, ['a', raw('<i>b</i>'), null, false, 'c']).toString(), '<sg-badge>a<i>b</i>c</sg-badge>');
  assert.equal(content(undefined), '');
  assert.ok(inner instanceof Safe);
});

test('escaping is once, never twice', () => {
  const once = sg('sg-badge', {}, 'a < b');
  assert.equal(sg('sg-card-x', {}, once).toString(), '<sg-card-x><sg-badge>a &lt; b</sg-badge></sg-card-x>');
  assert.equal(html`<p>${once}</p>`.toString(), '<p><sg-badge>a &lt; b</sg-badge></p>');
});

test('html`` escapes every interpolation and keeps the literal parts', () => {
  for (const h of HOSTILE) {
    const out = html`<progress value="${h}" max="1">${h}</progress>`.toString();
    assert.deepEqual(tagsIn(out), ['progress', 'progress'], `${JSON.stringify(h)} -> ${out}`);
  }
  assert.equal(html`<p>${'a & b'}</p>`.toString(), '<p>a &amp; b</p>');
  assert.equal(html`<ul>${['a', 'b'].map(x => html`<li>${x}</li>`)}</ul>`.toString(), '<ul><li>a</li><li>b</li></ul>');
  assert.equal(html`<p>${0.4}</p>`.toString(), '<p>0.4</p>');
});

test('html``: an array in an attribute or in text escapes every plain leaf (a hostile string cannot leave its quotes)', () => {
  const evil = '" onmouseover="x';
  assert.equal(html`<a title="${[evil]}">hi</a>`.toString(), '<a title="&quot; onmouseover=&quot;x">hi</a>');
  assert.equal(html`<a title="${['a', ['b', [evil]]]}">hi</a>`.toString(), '<a title="ab&quot; onmouseover=&quot;x">hi</a>');
  assert.equal(html`<a title="${[raw('<i>'), evil]}">hi</a>`.toString(), '<a title="<i>&quot; onmouseover=&quot;x">hi</a>', 'a Safe leaf is placed as it is, a plain one beside it is escaped');
  assert.equal(html`<p>${['<b>', raw('<i>x</i>')]}</p>`.toString(), '<p>&lt;b&gt;<i>x</i></p>');
  assert.equal(html`<p class="${['a', 'b c']}">x</p>`.toString(), '<p class="ab c">x</p>');
  for (const h of HOSTILE) {
    for (const v of [[h], [[h]], ['ok', [h, null]]]) {
      const out = html`<progress value="${v}" max="1"></progress>`.toString();
      assert.deepEqual(attrNamesOf(out), ['value', 'max'], `${JSON.stringify(h)} -> ${out}`);
    }
  }
});

test('html``: false, null and undefined print nothing, as they do for sg() children; 0 and true-less numbers still print', () => {
  assert.equal(html`<p>${false}</p>`.toString(), '<p></p>');
  assert.equal(html`<p>${null}${undefined}</p>`.toString(), '<p></p>');
  assert.equal(html`<ul>${false && html`<li>x</li>`}${true && html`<li>y</li>`}</ul>`.toString(), '<ul><li>y</li></ul>');
  assert.equal(html`<p>${[false, 'a', null]}</p>`.toString(), '<p>a</p>');
  assert.equal(html`<p>${0}</p>`.toString(), '<p>0</p>');
  assert.equal(html`<p title="${false}">x</p>`.toString(), '<p title="">x</p>');
});

test('Safe is recognised by its brand, so a copy of the module does not double-escape (and a plain object cannot pass as Safe)', () => {
  const lookalike = { value: '<b>x</b>', [Symbol.for('susegad.safe')]: true };
  assert.equal(html`<p>${lookalike}</p>`.toString(), '<p><b>x</b></p>');
  assert.equal(sg('sg-badge', {}, lookalike).toString(), '<sg-badge><b>x</b></sg-badge>');
  assert.equal(html`<p>${{ value: '<b>x</b>' }}</p>`.toString(), '<p>[object Object]</p>', 'a plain object, even with a value field, is data');
  assert.equal(html`<p>${JSON.parse('{"value":"<b>","brand":true}')}</p>`.toString(), '<p>[object Object]</p>', 'parsed data cannot carry the brand');
});

test('sseEvent escapes a plain string as markup; raw() sends text as it is', () => {
  assert.equal(sseEvent({ data: 'a & b' }), 'data: a &amp; b\n\n');
  assert.equal(sseEvent({ event: 'tick', data: raw('a & b') }), 'event: tick\ndata: a & b\n\n');
});

test('slots: a slotted child is written by the caller and escaped like any other markup', () => {
  const out = sg('sg-scene', { name: 'kolam' }, html`<h2 slot="title">${'<Season> ledger'}</h2>`, html`<p>${'x'}</p>`).toString();
  assert.equal(out, '<sg-scene name="kolam"><h2 slot="title">&lt;Season&gt; ledger</h2><p>x</p></sg-scene>');
});

test('partial builds the envelope htmx 4 reads', () => {
  assert.equal(partial({ target: '#count', swap: 'innerHTML' }, '5 changes').toString(), '<hx-partial hx-target="#count" hx-swap="innerHTML">5 changes</hx-partial>');
  assert.equal(partial({ target: '#sync progress', swap: 'outerMorph' }, raw('<progress value="0.8"></progress>')).toString(),
    '<hx-partial hx-target="#sync progress" hx-swap="outerMorph"><progress value="0.8"></progress></hx-partial>');
  assert.match(partial({ target: '#x' }).toString(), /hx-swap="innerHTML"/, 'innerHTML is the default');
  assert.equal(partial({ target: '#x', swap: 'outerMorph swap:100ms' }).toString(), '<hx-partial hx-target="#x" hx-swap="outerMorph swap:100ms"></hx-partial>');
});

test('partial: a hostile target stays inside its attribute, and a bad swap is refused', () => {
  for (const h of HOSTILE) {
    let out;
    try { out = partial({ target: h, swap: 'innerHTML' }, 'x').toString(); } catch (e) { assert.ok(e instanceof TypeError, 'refused with a TypeError'); continue; }
    assert.deepEqual(tagsIn(out), ['hx-partial', 'hx-partial'], `${JSON.stringify(h)} -> ${out}`);
    assert.deepEqual(attrNamesOf(out), ['hx-target', 'hx-swap'], 'no attribute was injected');
  }
  for (const swap of ['innerHTML" onclick="x', 'morph', 'outerMorph; drop', '<script>', '', 'innerHTML\nx']) assert.throws(() => partial({ target: '#x', swap }), TypeError, JSON.stringify(swap));
  for (const target of [undefined, '', '   ', 5]) assert.throws(() => partial({ target }), TypeError, String(target));
});

test('partial content is escaped when it is text and kept when it is markup', () => {
  assert.equal(partial({ target: '#x' }, '<img src=x onerror=1>').toString(), '<hx-partial hx-target="#x" hx-swap="innerHTML">&lt;img src=x onerror=1&gt;</hx-partial>');
  assert.equal(fragments(partial({ target: '#a' }, 'one'), partial({ target: '#b' }, 'two')).toString(),
    '<hx-partial hx-target="#a" hx-swap="innerHTML">one</hx-partial><hx-partial hx-target="#b" hx-swap="innerHTML">two</hx-partial>');
});

test('sseEvent: one data line per line of markup, closed by a blank line', () => {
  assert.equal(sseEvent({ data: 'hello' }), 'data: hello\n\n');
  assert.equal(sseEvent({ data: 'a\nb\r\nc' }), 'data: a\ndata: b\ndata: c\n\n');
  assert.equal(sseEvent({ data: '' }), 'data: \n\n');
  assert.equal(sseEvent({ event: 'done', id: '7', retry: 2000, data: 'x' }), 'event: done\nid: 7\nretry: 2000\ndata: x\n\n');
  assert.equal(sseEvent({ data: partial({ target: '#c' }, 'x') }), 'data: <hx-partial hx-target="#c" hx-swap="innerHTML">x</hx-partial>\n\n');
});

test('sseEvent: a line break in the data can never end the event or start a field', () => {
  for (const h of ['x\n\nevent: injected\ndata: y', 'x\r\rid: 9', 'x\n\n']) {
    const frame = sseEvent({ data: h });
    assert.equal(frame.split('\n\n').length, 2, `one event only: ${JSON.stringify(frame)}`);
    assert.ok(frame.split('\n').filter(Boolean).every(l => l.startsWith('data: ')), JSON.stringify(frame));
  }
});

test('sseEvent: event and id refuse line breaks, retry must be a whole number', () => {
  for (const bad of ['a\nb', 'a\rb', 'a\0b']) {
    assert.throws(() => sseEvent({ event: bad, data: 'x' }), TypeError, `event ${JSON.stringify(bad)}`);
    assert.throws(() => sseEvent({ id: bad, data: 'x' }), TypeError, `id ${JSON.stringify(bad)}`);
  }
  for (const bad of [1.5, -1, '10', NaN, Infinity]) assert.throws(() => sseEvent({ retry: bad, data: 'x' }), TypeError, String(bad));
  assert.equal(sseEvent({ retry: 0, data: '' }), 'retry: 0\ndata: \n\n');
});

test('sseKeepAlive is a comment that cannot carry a field', () => {
  assert.equal(sseKeepAlive(), ': keep-alive\n\n');
  assert.equal(sseKeepAlive('a\ndata: x'), ': a data: x\n\n');
});

test('sseHeaders names the event-stream type and asks proxies not to hold the stream', () => {
  const h = sseHeaders();
  assert.match(h['content-type'], /^text\/event-stream/);
  assert.match(h['cache-control'], /no-cache/);
  assert.equal(h['x-accel-buffering'], 'no');
});

test('sseStream turns events into bytes, lazily, and stops when the source ends', async () => {
  let pulled = 0;
  async function* source() { for (const x of ['a', 'b']) { pulled++; yield sseEvent({ data: x }); } }
  const stream = sseStream(source());
  assert.equal(pulled, 0, 'nothing is read until the response is consumed');
  const text = await new Response(stream).text();
  assert.equal(text, 'data: a\n\ndata: b\n\n');
  assert.equal(pulled, 2);
});

test('sseStream hands a cancelled stream back to its source', async () => {
  let closed = false;
  async function* source() { try { for (;;) yield sseEvent({ data: 'x' }); } finally { closed = true; } }
  const reader = sseStream(source()).getReader();
  await reader.read();
  await reader.cancel();
  assert.equal(closed, true);
});

test('importing the module does nothing: no globals touched, no clock, no randomness, no DOM', () => {
  // A child process where every global a Worker's import-time check dislikes throws on first touch.
  const code = `
    const trap = name => { throw new Error('module scope touched ' + name); };
    Math.random = () => trap('Math.random');
    Date.now = () => trap('Date.now');
    for (const n of ['document', 'window', 'customElements', 'localStorage', 'navigator']) Object.defineProperty(globalThis, n, { get: () => trap(n), configurable: true });
    Object.defineProperty(globalThis, 'crypto', { get: () => trap('crypto'), configurable: true });
    Object.defineProperty(globalThis, 'fetch', { get: () => trap('fetch'), configurable: true });
    const before = Object.getOwnPropertyNames(globalThis).sort().join();
    const m = await import(${JSON.stringify(pathToFileURL(file).href)});
    const after = Object.getOwnPropertyNames(globalThis).sort().join();
    if (before !== after) throw new Error('import added globals');
    console.log('ok ' + Object.keys(m).length);
  `;
  const out = execFileSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' });
  assert.match(out, /^ok \d+/);
});

test('the module source has no DOM, clock, random or network use at all (not just at load)', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(file, 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const word of ['document', 'window', 'customElements', 'Math.random', 'Date.now', 'new Date', 'crypto', 'fetch(', 'localStorage', 'process.', 'require(']) {
    assert.ok(!src.includes(word), `uses ${word}`);
  }
});
