// The 1a spike: does htmx 4 keep Susegad elements alive through a swap, with no adapter?
//
//   node packages/htmx/spike/spike.mjs            run every question, print what was measured
//   node packages/htmx/spike/spike.mjs --json     the same as one JSON object (for the write-up)
//
// Each section answers one item of docs/GOAL-HTMX.md rung 1a with a measurement taken in
// the real page (spike.html, real components, real htmx 4.0.1), never with "should". The
// page's fake fetch stands in for a server, so a morph sees the markup a Worker would send.

import { harness } from '../../../tools/lib/component-check.mjs';

const wantJson = process.argv.includes('--json');
const h = await harness({ axe: 'spike: measurements, not a page under test' });
const out = {};
const say = (k, v) => { out[k] = v; if (!wantJson) console.log(`\n## ${k}\n${typeof v === 'string' ? v : JSON.stringify(v, null, 1)}`); };

const PAGE = '/packages/htmx/spike/spike.html';

async function fresh(opts = {}) {
  // tall, so every piece is on screen: pieces pause when off screen, and a paused animation proves nothing
  const o = await h.open(`${PAGE}?register=${opts.register ?? 'warm'}`, { reduced: opts.reduced, errors: [], height: 2600 });
  await o.page.waitForFunction(() => window.__ready === true, null, { timeout: 15000 });
  return o;
}

/** Tag every interesting node so identity can be read after the swap. */
const tag = page => page.evaluate(() => {
  let i = 0;
  const nodes = {
    tabs: '#tabs', tab1: '#tabs a[role=tab]:nth-child(1)', dialogHost: '#ask', dialog: '#ask-dialog', textarea: '#msg',
    fieldHost: '#who-field', input: '#who', progHost: '#sync', native: '#sync progress', busyHost: '#busy', tableHost: '#ledger',
    table: '#ledger table', scene: '#sc',
  };
  window.__tagged = {};
  for (const [k, sel] of Object.entries(nodes)) { const el = document.querySelector(sel); if (el) { el.__spike = ++i; window.__tagged[k] = i; } }
  window.__anims = document.querySelectorAll('#busy svg circle').length
    ? [...document.getAnimations()].filter(a => a.effect?.target?.closest?.('#busy')).map(a => (a.__spike = Math.random()))
    : [];
  window.__animIds = [...document.getAnimations()].filter(a => a.effect?.target?.closest?.('#busy')).map((a, n) => (a.__spike = `a${n}`));
  return window.__tagged;
});

/** What is true of every piece right now. */
const snap = page => page.evaluate(() => {
  const q = s => document.querySelector(s);
  const id = el => el?.__spike ?? null;
  const tabs = [...document.querySelectorAll('#tabs a[role=tab]')];
  const dlg = q('#ask-dialog'), ta = q('#msg'), inp = q('#who');
  const active = document.activeElement;
  const busyAnims = [...document.getAnimations()].filter(a => a.effect?.target?.closest?.('#busy'));
  return {
    identity: Object.fromEntries(Object.entries({
      tabs: '#tabs', dialogHost: '#ask', dialog: '#ask-dialog', textarea: '#msg', fieldHost: '#who-field', input: '#who',
      progHost: '#sync', native: '#sync progress', busyHost: '#busy', tableHost: '#ledger', table: '#ledger table', scene: '#sc',
    }).map(([k, s]) => [k, id(q(s))])),
    tabs: {
      roles: tabs.map(a => a.getAttribute('role')).join(','),
      selected: tabs.findIndex(a => a.getAttribute('aria-selected') === 'true'),
      shownPanels: [...document.querySelectorAll('#tabs section')].filter(s => !s.hidden).length,
      underline: !!q('#tabs .sg-tabs-underline'),
      tablist: q('#tabs ul')?.getAttribute('role') ?? null,
      overviewText: q('#overview-text')?.textContent,
    },
    dialog: {
      open: !!dlg?.open, modal: !!dlg?.matches(':modal'), card: !!q('#ask-dialog .sg-dialog-card'), scrim: !!q('#ask-dialog .sg-dialog-scrim'),
      typed: ta?.value, label: dlg?.getAttribute('aria-labelledby'),
    },
    field: {
      ink: !!q('#who-field svg.sg-field-ink'), kind: q('#who-field')?.dataset.kind ?? null, value: inp?.value,
      selection: inp ? [inp.selectionStart, inp.selectionEnd] : null,
    },
    progress: {
      head: !!q('#sync .sg-progress__head'), art: !!q('#sync svg.sg-progress__art'), nativeClass: q('#sync progress')?.className ?? null,
      value: q('#sync progress')?.getAttribute('value'), valueText: q('#sync .sg-progress__value')?.textContent ?? null,
    },
    table: { wrap: !!q('#ledger .sg-table-wrap'), sortButtons: document.querySelectorAll('#ledger th button').length, money: q('#ledger tbody td:nth-child(2)')?.textContent, rows: document.querySelectorAll('#ledger tbody tr').length },
    scene: { shadow: !!q('#sc')?.shadowRoot?.querySelector('canvas, svg'), progressAttr: q('#sc')?.getAttribute('progress'), text: q('#sc p')?.textContent },
    focus: { id: active?.id || active?.localName, caret: active && 'selectionStart' in active && active.selectionStart != null ? [active.selectionStart, active.selectionEnd] : null },
    animations: { busyRunning: busyAnims.filter(a => a.playState === 'running').length, busyKept: busyAnims.filter(a => a.__spike).length, busyTotal: busyAnims.length },
    neighbour: q('#neighbour')?.textContent.trim(), count: q('#count')?.textContent,
  };
});

/** Install what the "server" will send, then run one htmx swap and wait for it to settle. */
async function swap(page, { style, html, target = '#app', routeOpts = {} }) {
  await page.evaluate(({ html, routeOpts }) => { window.__routes['/api/page'] = { body: html, ...routeOpts }; window.__swaps = 0; document.addEventListener('htmx:after:swap', () => { window.__swaps++; }, { once: true }); }, { html, routeOpts });
  await page.evaluate(async ({ style, target }) => { await htmx.ajax('GET', '/api/page', { target, swap: style }); }, { style, target });
  await page.waitForTimeout(400); // the 1 ms settle, any class tidy-up, any skin work the swap started
}

const diff = (a, b, path = '') => {
  const rows = [];
  for (const k of new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])) {
    const x = a?.[k], y = b?.[k];
    if (x && y && typeof x === 'object' && typeof y === 'object') rows.push(...diff(x, y, `${path}${k}.`));
    else if (JSON.stringify(x) !== JSON.stringify(y)) rows.push(`${path}${k}: ${JSON.stringify(x)} -> ${JSON.stringify(y)}`);
  }
  return rows;
};

const SERVER = (page, o) => page.evaluate(o => window.__page(o), o);
const wrapApp = html => `<div id="app">${html}</div>`;

// ── Q1. What survives an idiomorph swap, with no adapter? ───────────────────────
for (const style of ['innerMorph', 'outerMorph']) {
  // A: tab 2 selected, the page field focused with a caret in the middle
  {
    const { page, ctx } = await fresh();
    await tag(page);
    await page.click('#tabs a[role=tab]:nth-child(1) >> nth=1');
    await page.waitForTimeout(150);
    await page.click('#who');
    await page.evaluate(() => { const i = document.getElementById('who'); i.setSelectionRange(2, 4); });
    const before = await snap(page);
    const html = await SERVER(page, { n: 1, progress: 0.4 });
    await swap(page, { style, html: style === 'outerMorph' ? wrapApp(html) : html });
    const after = await snap(page);
    say(`Q1.${style}.tabs+field (server re-sends the same pieces, neighbours change)`, { before, changed: diff(before, after) });
    await ctx.close();
  }
  // B: dialog open, text typed, caret mid-word
  {
    const { page, ctx } = await fresh();
    await tag(page);
    await page.click('#opener');
    await page.waitForFunction(() => document.getElementById('ask-dialog').open);
    await page.fill('#msg', 'two rooms for four');
    await page.evaluate(() => { const t = document.getElementById('msg'); t.focus(); t.setSelectionRange(4, 9); });
    const before = await snap(page);
    const html = await SERVER(page, { n: 1 });
    await swap(page, { style, html: style === 'outerMorph' ? wrapApp(html) : html });
    const after = await snap(page);
    say(`Q1.${style}.dialog-open (server re-sends the dialog unchanged)`, { changed: diff(before, after) });
    await ctx.close();
  }
}

// ── Q2. Attribute-only updates: the server changes value= on the progress ────────
{
  for (const reduced of [false, true]) {
    const { page, ctx } = await fresh({ reduced });
    await tag(page);
    // sample the drawn line every frame, and count the Web Animations the skin starts
    const sampler = () => page.evaluate(() => {
      const line = document.querySelector('#sync svg.sg-progress__art')?.querySelectorAll('path')[1];
      window.__line = line;
      window.__trace = [];
      window.__started = 0;
      const tick = () => { if (!window.__line) return; window.__trace.push(Math.round(parseFloat(getComputedStyle(window.__line).strokeDashoffset) * 10) / 10); window.__stop || requestAnimationFrame(tick); };
      window.__stop = false; requestAnimationFrame(tick);
      const orig = Element.prototype.animate;
      Element.prototype.animate = function (...a) { if (this === window.__line) window.__started++; return orig.apply(this, a); };
      window.__restore = () => { Element.prototype.animate = orig; };
    });
    const read = () => page.evaluate(() => { window.__stop = true; const t = window.__trace; const o = { frames: t.length, distinct: [...new Set(t)].slice(0, 12).join(' '), animationsStarted: window.__started }; window.__restore(); return o; });
    const before = await snap(page);
    await sampler();
    await page.evaluate(() => document.querySelector('#sync progress').setAttribute('value', '0.9'));
    await page.waitForTimeout(700);
    const direct = await read();
    await page.evaluate(() => document.querySelector('#sync progress').setAttribute('value', '0.4'));
    await page.waitForTimeout(700);
    await sampler();
    const html = await SERVER(page, { n: 2, progress: 0.9 });
    await swap(page, { style: 'innerMorph', html });
    const after = await snap(page);
    const morph = await read();
    say(`Q2.progress-value reduced=${reduced}`, {
      direct_setAttribute_value_0_4_to_0_9: direct,
      innerMorph_value_0_4_to_0_9: morph,
      afterMorph: after.progress, hostIdentity: [before.identity.progHost, after.identity.progHost],
    });
    await ctx.close();
  }
  // scene: the server changes progress= on <sg-scene> (the charter's promise)
  {
    const { page, ctx } = await fresh();
    await tag(page);
    const before = await snap(page);
    const html = (await SERVER(page, { n: 3 })).replace('progress="0.5"', 'progress="0.9"');
    await swap(page, { style: 'innerMorph', html });
    const after = await snap(page);
    say('Q2.scene-progress-attr (sg-scene, innerMorph, progress 0.5 -> 0.9)', { identity: [before.identity.scene, after.identity.scene], progressAttr: after.scene.progressAttr, text: after.scene.text, shadowStillThere: after.scene.shadow });
    await ctx.close();
  }
}

// ── Q3. hx-partial: several sg-* elements from one response ──────────────────────
{
  const { page, ctx } = await fresh();
  await tag(page);
  const before = await snap(page);
  const body = `
<hx-partial hx-target="#count" hx-swap="innerHTML">5 changes today</hx-partial>
<hx-partial hx-target="#sync progress" hx-swap="outerMorph"><progress value="0.8" max="1">80%</progress></hx-partial>
<hx-partial hx-target="#overview-text" hx-swap="innerMorph">Updated 5 times.</hx-partial>
<hx-partial hx-target="#sc" hx-swap="outerMorph"><sg-scene id="sc" name="kolam" progress="0.8"><h2>Season ledger</h2><p>5 entries</p></sg-scene></hx-partial>
<hx-partial hx-target="#ledger tbody" hx-swap="innerMorph"><tr><td>Buyer 1</td><td data-money="1005">1005</td></tr><tr><td>Buyer 2</td><td data-money="2005">2005</td></tr><tr><td>Buyer 3</td><td data-money="3005">3005</td></tr></hx-partial>`;
  await page.evaluate(b => { window.__routes['/api/multi'] = { body: b }; }, body);
  await page.evaluate(async () => { await htmx.ajax('GET', '/api/multi', { target: 'body', swap: 'none' }); });
  await page.waitForTimeout(400);
  const after = await snap(page);
  say('Q3.hx-partial x5 (count, progress value, tab text, scene attr, table body), main swap none', { changed: diff(before, after) });
  await ctx.close();
}

// ── Q4. SSE: a POST that returns text/event-stream, parts swapped as events arrive ─
{
  const { page, ctx } = await fresh();
  await tag(page);
  await page.evaluate(() => {
    const b = document.createElement('button');
    b.id = 'stream'; b.setAttribute('hx-post', '/api/stream'); b.setAttribute('hx-target', '#app'); b.setAttribute('hx-swap', 'none'); b.textContent = 'Refresh';
    document.getElementById('app').after(b);
    htmx.process(b);
    window.__routes['/api/stream'] = {
      stream: [
        { text: 'data: <hx-partial hx-target="#count" hx-swap="innerHTML">1 of 3 steps</hx-partial>\n\n' },
        { wait: 120, text: 'data: <hx-partial hx-target="#sync progress" hx-swap="outerMorph"><progress value="0.6" max="1">60%</progress></hx-partial><hx-partial hx-target="#overview-text" hx-swap="innerMorph">Step 2</hx-partial>\n\n' },
        { wait: 120, text: 'data: <hx-partial hx-target="#sync progress" hx-swap="outerMorph"><progress value="1" max="1">100%</progress></hx-partial>\n\n' },
      ],
    };
    window.__log = [];
    for (const ev of ['htmx:sse:before:message', 'htmx:sse:after:message', 'htmx:sse:close', 'htmx:after:swap']) document.addEventListener(ev, () => window.__log.push(ev));
  });
  const before = await snap(page);
  await page.click('#stream');
  await page.waitForTimeout(1200);
  const after = await snap(page);
  const log = await page.evaluate(() => window.__log);
  const req = await page.evaluate(() => window.__requests.at(-1));
  say('Q4.sse POST text/event-stream with hx-partial per event', { events: log.join(' '), requestAccept: req.headers, changed: diff(before, after) });
  await ctx.close();
}

// ── Q5. htmx 4 defaults that could bite ───────────────────────────────────────────
{
  const { page, ctx } = await fresh();
  const facts = await page.evaluate(async () => {
    const f = { version: htmx.version, config: { defaultSwap: htmx.config.defaultSwap, defaultTimeout: htmx.config.defaultTimeout, implicitInheritance: htmx.config.implicitInheritance, morphSkip: htmx.config.morphSkip, morphSkipChildren: htmx.config.morphSkipChildren, morphIgnore: htmx.config.morphIgnore, morphScanLimit: htmx.config.morphScanLimit, noSwap: htmx.config.noSwap, defaultSettleDelay: htmx.config.defaultSettleDelay, transitions: htmx.config.transitions, history: htmx.config.history } };
    // 422 swaps by default?
    window.__routes['/api/bad'] = { status: 422, body: '<p id="err">Name is required.</p>' };
    window.__routes['/api/boom'] = { status: 500, body: '<p id="err2">Something broke.</p>' };
    window.__routes['/api/gone'] = { status: 204, body: '' };
    const mk = (attrs) => { const b = document.createElement('div'); b.id = 'host-' + Math.random().toString(36).slice(2, 6); for (const [k, v] of Object.entries(attrs)) b.setAttribute(k, v); document.body.append(b); htmx.process(b); return b; };
    const res = {};
    for (const [name, url, attrs] of [['422 default', '/api/bad', {}], ['500 default', '/api/boom', {}], ['204', '/api/gone', {}], ['422 hx-status:422=none', '/api/bad', { 'hx-status:422': 'swap:none' }], ['422 hx-status:4xx retarget', '/api/bad', { 'hx-status:4xx': 'target:#strip' }]]) {
      const el = mk({ 'hx-target': 'this', ...attrs });
      el.textContent = 'before';
      await htmx.ajax('GET', url, { source: el, target: el });
      await new Promise(r => setTimeout(r, 60));
      res[name] = { text: el.textContent.trim().slice(0, 30), strip: document.getElementById('strip').children.length };
    }
    f.statusSwaps = res;
    // inheritance: a parent hx-target does not reach a child unless :inherited
    const parent = document.createElement('div'); parent.setAttribute('hx-target', '#count'); parent.innerHTML = '<button id="kid" hx-get="/api/kid">go</button>'; document.body.append(parent); htmx.process(parent);
    f.inheritance = { plainParentTargetReachesChild: htmx.config.implicitInheritance, kidTargetAttrValue: document.getElementById('kid').getAttribute('hx-target') };
    // lifecycle: the event names, in order, for one swap
    const names = [];
    const hook = e => names.push(e.type);
    const all = ['htmx:config:request', 'htmx:before:request', 'htmx:before:response', 'htmx:after:request', 'htmx:before:swap', 'htmx:after:swap', 'htmx:before:settle', 'htmx:after:settle', 'htmx:finally:request', 'htmx:response:error', 'htmx:error'];
    all.forEach(n => document.addEventListener(n, hook));
    window.__routes['/api/ok'] = { body: '<span id="ok">ok</span>' };
    const t = document.createElement('div'); t.id = 'lt'; document.body.append(t);
    await htmx.ajax('GET', '/api/ok', { target: t });
    await new Promise(r => setTimeout(r, 60));
    f.lifecycle = names.join(' > ');
    return f;
  });
  say('Q5.htmx 4.0.1 defaults, status swaps, inheritance, event order', facts);
  // the 60 s timeout, read from the code path rather than waited out
  const timeoutProbe = await page.evaluate(async () => {
    let seen = null;
    document.addEventListener('htmx:config:request', e => { seen = { timeout: e.detail.ctx.request.timeout ?? null, ctxTimeout: e.detail.ctx.timeout ?? null }; }, { once: true });
    window.__routes['/api/ok'] = { body: 'x' };
    const t = document.createElement('div'); document.body.append(t);
    await htmx.ajax('GET', '/api/ok', { target: t });
    return seen;
  });
  say('Q5.timeout visible on a request', timeoutProbe);
  await ctx.close();
}

// ── Q5b. The 60 s default timeout, shortened to 300 ms so it can be watched ───────
{
  const { page, ctx } = await fresh();
  const r = await page.evaluate(async () => {
    htmx.config.defaultTimeout = 300;
    const events = [];
    for (const n of ['htmx:error', 'htmx:sse:close', 'htmx:after:swap']) document.addEventListener(n, e => events.push(n + (e.detail?.error ? ':' + (e.detail.error.name || e.detail.error) : '')));
    window.__routes['/api/slow'] = { delay: 700, body: '<p>late</p>' };
    const slow = document.createElement('div'); slow.id = 'slow'; slow.textContent = 'before'; document.body.append(slow);
    await htmx.ajax('GET', '/api/slow', { target: slow, source: slow });
    await new Promise(r => setTimeout(r, 900));
    const plain = { text: slow.textContent, events: events.splice(0) };
    window.__routes['/api/long'] = { stream: ['a','b','c'].map((c, i) => ({ wait: i ? 400 : 0, text: 'data: <hx-partial hx-target="#count" hx-swap="innerHTML">' + c + '</hx-partial>' + '\n\n' })) };
    const btn = document.createElement('button'); btn.id = 'long'; btn.setAttribute('hx-post', '/api/long'); btn.setAttribute('hx-swap', 'none'); document.body.append(btn); htmx.process(btn);
    btn.click();
    await new Promise(r => setTimeout(r, 1500));
    return { plainSlowResponse: plain, streamLongerThanTimeout: { count: document.getElementById('count').textContent, events: events.splice(0) } };
  });
  say('Q5b.timeout 300 ms: a slow HTML response vs a 800 ms event stream', r);
  await ctx.close();
}

// ── Q6. What htmx itself writes onto our elements while it swaps ──────────────────
{
  const { page, ctx } = await fresh();
  await tag(page);
  const seen = await page.evaluate(async () => {
    const log = new Set();
    const mo = new MutationObserver(list => { for (const m of list) if (m.type === 'attributes' && m.target.localName?.startsWith('sg-')) log.add(`${m.target.localName}#${m.target.id} ${m.attributeName}=${(m.target.getAttribute(m.attributeName) ?? '').slice(0, 40)}`); });
    mo.observe(document.getElementById('app'), { attributes: true, subtree: true });
    window.__routes['/api/q6'] = { body: window.__page({ n: 9 }) };
    await htmx.ajax('GET', '/api/q6', { target: '#app', swap: 'innerMorph' });
    await new Promise(r => setTimeout(r, 300));
    mo.disconnect();
    return [...log];
  });
  say('Q6.attributes written to sg-* hosts during an innerMorph (htmx or the pieces)', seen);
  await ctx.close();
}

// ── Q7. htmx 4's own tools, used by hand: what each one keeps, what it freezes ────
for (const [name, attr] of [['hx-morph-skip-children', 'hx-morph-skip-children'], ['hx-morph-skip', 'hx-morph-skip'], ['hx-preserve', 'hx-preserve']]) {
  const { page, ctx } = await fresh();
  await tag(page);
  await page.click('#tabs a[role=tab]:nth-child(1) >> nth=1');
  await page.waitForTimeout(150);
  await page.click('#who');
  await page.evaluate(() => document.getElementById('who').setSelectionRange(2, 4));
  const before = await snap(page);
  // the server marks the pieces; its content for #sync, #tabs, #ledger and #who-field also changes
  let html = await SERVER(page, { n: 4, progress: 0.9, rows: 4 });
  for (const id of ['tabs', 'sync', 'ledger', 'who-field', 'ask']) html = html.replace(new RegExp(`(<sg-[a-z-]+ id="${id}")`), `$1 ${attr}`);
  await swap(page, { style: 'innerMorph', html });
  const after = await snap(page);
  say(`Q7.${name} on tabs, progress, table, field, dialog (their content changes too: 3 -> 4 rows, 0.4 -> 0.9, text)`, { changed: diff(before, after) });
  await ctx.close();
}

if (wantJson) console.log(JSON.stringify(out, null, 1));
await h.done({ summary: 'spike: measurements printed above' });
