// Browser checks for the htmx 4 adapter, on the real pieces and the real htmx 4.0.1 (the demo page).
//
//   node packages/htmx/htmx.check.mjs                 (or: npm run check)
//   node packages/htmx/htmx.check.mjs --break         the same page with the adapter switched off (?adapter=off):
//                                                     what htmx's plain morph does to Susegad pieces. Reds are the
//                                                     point, so it exits 0; it exits 1 if nothing went red
//
// The morph test is the headline: tabs, an open dialog and a field with a caret survive a swap that changes
// their neighbours, and a piece whose structure changed is rebuilt with what the person was doing carried over.

import { harness } from '../../tools/lib/component-check.mjs';
import { stable } from '../../tools/lib/wait.mjs';

const broken = process.argv.includes('--break');
const h = await harness({ axe: 'tools/smoke.mjs axes the demo page (its default state); this check measures morphs, not a static page' });
const { check } = h;
const demoUrl = (register = 'warm', extra = '') => `/packages/htmx/demo.html?register=${register}${extra}${broken ? '&adapter=off' : ''}`;
const tag = s => (broken ? `[adapter off] ${s}` : s);
const ok = (name, cond, detail) => check(tag(name), cond, detail);

/** A page opened, ready, with the adapter's decisions and every console warning collected. */
async function open(opts = {}) {
  const errors = [];
  const o = await h.open(demoUrl(opts.register), { height: 2400, ...opts, errors });
  await o.page.waitForFunction(() => window.__ready === true, null, { timeout: 15000 });
  await o.page.evaluate(() => {
    window.__d = [];
    document.addEventListener('sg-htmx-decision', e => window.__d.push(`${e.target.id}:${e.detail.action}`));
    window.__warn = [];
    const w = console.warn;
    console.warn = (...a) => { window.__warn.push(String(a[0])); w.apply(console, a); };
    // count the Web Animations the progress skin starts on its drawn line
    window.__anim = 0;
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...a) { if (this.closest?.('#sync')) window.__anim++; return animate.apply(this, a); };
  });
  return { ...o, errors };
}

const tagIdentity = page => page.evaluate(() => {
  let i = 0;
  for (const s of ['#tabs', '#ask', '#ask-dialog', '#msg', '#who-field', '#who', '#sync', '#sync progress', '#ledger', '#ledger table', '#sc', '#app']) { const e = document.querySelector(s); if (e) e.__t = ++i; }
});
const read = page => page.evaluate(() => {
  const q = s => document.querySelector(s);
  const t = s => q(s)?.__t ?? null;
  const tabs = [...document.querySelectorAll('#tabs a[role=tab]')];
  const dlg = q('#ask-dialog'), inp = q('#who'), ta = q('#msg'), active = document.activeElement;
  return {
    id: { tabs: t('#tabs'), ask: t('#ask'), dialog: t('#ask-dialog'), textarea: t('#msg'), field: t('#who-field'), input: t('#who'), sync: t('#sync'), native: t('#sync progress'), ledger: t('#ledger'), table: t('#ledger table'), scene: t('#sc'), app: t('#app') },
    tabs: { roles: tabs.map(a => a.getAttribute('role')).join(), selected: tabs.findIndex(a => a.getAttribute('aria-selected') === 'true'), shown: [...document.querySelectorAll('#tabs section')].filter(s => !s.hidden).length, underline: !!q('#tabs .sg-tabs-underline'), words: q('#overview-text')?.textContent },
    dialog: { open: !!dlg?.open, modal: !!dlg?.matches(':modal'), card: !!q('#ask-dialog .sg-dialog-card'), typed: ta?.value ?? null },
    field: { ink: !!q('#who-field svg.sg-field-ink'), value: inp?.value ?? null, kind: q('#who-field')?.dataset.kind ?? null },
    progress: { head: !!q('#sync .sg-progress__head'), art: !!q('#sync svg.sg-progress__art'), value: q('#sync progress')?.getAttribute('value') ?? null, nativeClass: q('#sync progress')?.className ?? '', shown: q('#sync .sg-progress__value')?.textContent ?? null },
    table: { wrap: !!q('#ledger .sg-table-wrap'), rows: document.querySelectorAll('#ledger tbody tr').length, buttons: document.querySelectorAll('#ledger th button').length, money: q('#ledger tbody td:nth-child(2)')?.textContent ?? null },
    scene: { stage: !!q('#sc')?.shadowRoot?.querySelector('.stage'), progress: q('#sc')?.getAttribute('progress') },
    focus: { id: active?.id || active?.localName, caret: active && active.selectionStart != null ? [active.selectionStart, active.selectionEnd] : null },
    words: { count: q('#count')?.textContent, neighbour: q('#neighbour')?.textContent.trim() },
    busy: { app: q('#app')?.getAttribute('aria-busy'), pending: document.querySelectorAll('[data-sg-pending]').length },
  };
});
/** One swap, run the way a button would, and waited on until htmx says it is done and the pieces have had a frame. */
const swap = (page, method, url, opts) => page.evaluate(async ({ method, url, opts }) => {
  await htmx.ajax(method, url, opts);
  await new Promise(r => setTimeout(r, 120));
}, { method, url, opts });
/** Click a tab, then wait until its panel swap (a same-document View Transition, which moves focus when it lands) is done. */
const chooseTab = async (page, n) => {
  await page.click(`#tabs a[role=tab] >> nth=${n}`);
  await page.waitForFunction(i => [...document.querySelectorAll('#tabs a[role=tab]')][i]?.getAttribute('aria-selected') === 'true', n);
  await page.evaluate(() => Promise.all(document.getAnimations().filter(a => a.pseudoElement?.startsWith('::view-transition')).map(a => a.finished.catch(() => {}))));
  await page.waitForTimeout(150);
};
const refresh = page => swap(page, 'GET', '/demo/refresh', { target: '#app', swap: 'innerMorph' });
/** Serve one more stand-in route from the page. */
const route = (page, path, body, delay = 0) => page.evaluate(({ path, body, delay }) => {
  const prev = window.fetch;
  window.fetch = async (input, init = {}) => {
    const u = new URL(typeof input === 'string' ? input : input.url, location.href);
    if (u.pathname !== path) return prev(input, init);
    if (delay) await new Promise(r => setTimeout(r, delay));
    return new Response(body, { status: 200, headers: { 'content-type': 'text/html' } });
  };
}, { path, body, delay });
const typeCaret = (page, sel, text, a, b) => page.evaluate(({ sel, text, a, b }) => { const e = document.querySelector(sel); e.focus(); e.value = text; e.setSelectionRange(a, b); }, { sel, text, a, b });

// ── 1. the page loads and the pieces enhance themselves ─────────────────────────
{
  const { page, ctx, errors } = await open();
  const s = await read(page);
  ok('the demo loads with no errors and every piece has enhanced itself', !errors.length && s.tabs.roles === 'tab,tab,tab' && s.dialog.card && s.field.ink && s.progress.head && s.table.wrap && s.scene.stage, JSON.stringify({ errors, tabs: s.tabs.roles, card: s.dialog.card, ink: s.field.ink, head: s.progress.head, wrap: s.table.wrap, stage: s.scene.stage }));
  const hostile = await page.evaluate(() => ({ cell: [...document.querySelectorAll('#ledger tbody tr td:first-child')].map(c => c.textContent), injected: document.querySelectorAll('#ledger img, #ledger script, #app script').length }));
  ok('hostile data in the demo\'s invoices is shown as text, never as markup', hostile.cell.includes('Café <Ponda> "Chai Stop"') && hostile.cell.includes('Furtado & Sons, Aldona') && hostile.injected === 0, JSON.stringify(hostile));
  await ctx.close();
}

// ── 2. the morph test: tabs, a field with a caret, an open dialog, through a swap that changes their neighbours, in every register
for (const register of ['quiet', 'warm', 'playful']) {
  const { page, ctx } = await open({ register });
  await tagIdentity(page);
  await chooseTab(page, 1);
  await page.click('#who');
  await page.evaluate(() => document.getElementById('who').setSelectionRange(2, 4));
  const before = await read(page);
  await refresh(page);
  const after = await read(page);
  const r = `${register}: `;
  ok(r + 'tabs: the same element, the chosen tab still chosen, roles intact, one panel shown, the underline as it was', after.id.tabs === before.id.tabs && after.tabs.selected === 1 && before.tabs.selected === 1 && after.tabs.roles === 'tab,tab,tab' && after.tabs.underline === before.tabs.underline && after.tabs.shown === 1, JSON.stringify({ before: before.tabs, after: after.tabs }));
  ok(r + 'tabs: the words the server changed inside a panel did change', after.tabs.words !== before.tabs.words && /Updated once/.test(after.tabs.words), after.tabs.words);
  ok(r + 'field: the same input, still focused, the caret still at 2 to 4, the ruled line as it was', after.id.input === before.id.input && after.focus.id === 'who' && after.focus.caret?.join() === '2,4' && after.field.ink === before.field.ink && after.field.kind === 'line', JSON.stringify({ focus: after.focus, ink: after.field.ink }));
  ok(r + 'the neighbours the server changed did change (the count, the aside)', /1 change today/.test(after.words.count) && /change 1/.test(after.words.neighbour), JSON.stringify(after.words));
  await ctx.close();
}
for (const register of ['quiet', 'warm', 'playful']) {
  const { page, ctx } = await open({ register });
  const r = `${register}: `;
  await tagIdentity(page);
  await page.click('#opener');
  const opened = await page.waitForFunction(() => document.getElementById('ask-dialog').open, null, { timeout: 2000 }).then(() => true, () => false);
  if (!opened) await page.evaluate(() => document.getElementById('ask').show());
  await page.fill('#msg', 'two rooms for four');
  await typeCaret(page, '#msg', 'two rooms for four', 4, 9);
  const before = await read(page);
  await refresh(page); // a modal dialog makes the page behind inert, so the swap is run the way a stream's event would be
  const after = await read(page);
  ok(r + 'dialog: still open and still modal, the same element, with its scrim and card', before.dialog.open && before.dialog.modal && after.dialog.open && after.dialog.modal && after.id.dialog === before.id.dialog && after.dialog.card, JSON.stringify({ before: before.dialog, after: after.dialog }));
  ok(r + 'dialog: what was typed stays, and the caret and focus stay in the textarea', after.dialog.typed === 'two rooms for four' && after.focus.id === 'msg' && after.focus.caret?.join() === '4,9' && after.id.textarea === before.id.textarea, JSON.stringify(after.focus));
  await page.keyboard.press('Escape');
  const closed = await page.waitForFunction(() => !document.getElementById('ask-dialog').open, null, { timeout: 2000 }).then(() => true, () => false);
  ok(r + 'dialog: Escape still closes it after a swap (its own listeners survived)', closed);
  await ctx.close();
}

// ── 3. what the adapter decided, piece by piece ──────────────────────────────────
{
  const { page, ctx } = await open();
  await refresh(page);
  const d = await page.evaluate(() => window.__d);
  const by = Object.fromEntries(d.map(x => x.split(':')));
  ok('decisions: tabs and the progress are patched, the dialog, field and table are left alone, the scene goes to htmx', by.tabs === 'patch' && by.sync === 'patch' && by.ask === 'skip' && by['who-field'] === 'skip' && by.ledger === 'skip' && by.sc === 'native', JSON.stringify(by));
  await ctx.close();
}

// ── 4. attribute-only updates: the progress value moves, and the piece animates its own change ─────
for (const reduced of [false, true]) {
  const { page, ctx } = await open({ reduced });
  const before = await read(page);
  // The piece draws its line on when it first connects (offset 100 to 60). Read the start once that draw has
  // settled, and take it from that reading, not from the trace's first frame: on a loaded machine the trace
  // began mid-draw (6 Nov, Chromium: first frame 61) or after the swap had started (WebKit: first frame 59),
  // and `from === 60` failed while the morph itself animated over 8 to 19 frames.
  const settled = await stable(page, () => { const l = document.querySelectorAll('#sync svg.sg-progress__art path')[1]; return l ? Math.round(parseFloat(getComputedStyle(l).strokeDashoffset)) : -1; }, { frames: 4 });
  const trace = page.evaluate(() => new Promise(res => {
    const line = document.querySelectorAll('#sync svg.sg-progress__art path')[1];
    const seen = [];
    const tick = () => { seen.push(line ? Math.round(parseFloat(getComputedStyle(line).strokeDashoffset)) : -1); if (seen.length < 45) requestAnimationFrame(tick); else res(seen); };
    requestAnimationFrame(tick);
  }));
  await refresh(page);
  const frames = await trace;
  const after = await read(page);
  const from = settled.ok ? settled.value : NaN, to = frames.at(-1);
  const mid = frames.filter(v => v > Math.min(from, to) && v < Math.max(from, to)).length;
  ok(`progress (${reduced ? 'reduced motion' : 'motion allowed'}): value 0.4 to 0.5 through a morph keeps the head, the drawing and its native class`, before.progress.value === '0.4' && after.progress.value === '0.5' && after.progress.head && after.progress.art && /sg-progress__native/.test(after.progress.nativeClass) && after.progress.shown === '50%', JSON.stringify(after.progress));
  if (reduced) ok('progress (reduced motion): the line jumps to its new place, no animation is started', (await page.evaluate(() => window.__anim)) === 0 && frames.every(v => v === 60 || v === 50), `animations ${await page.evaluate(() => window.__anim)}, offsets ${[...new Set(frames)].join(' ')}`);
  else ok('progress (motion allowed): the line is drawn on to the new value over several frames, by the piece\'s own animation', (await page.evaluate(() => window.__anim)) >= 1 && mid >= 1 && from === 60 && to === 50, `animations ${await page.evaluate(() => window.__anim)}, in-between frames ${mid}, offsets ${[...new Set(frames)].join(' ')}`);
  await ctx.close();
}

// ── 5. the scene: a shadow-DOM piece takes the server's attribute with no glue ───────────────────
{
  const { page, ctx } = await open();
  await tagIdentity(page);
  const before = await read(page);
  const attrsBefore = await page.evaluate(() => [...document.getElementById('sc').attributes].map(a => a.name).sort());
  await refresh(page);
  const after = await read(page);
  const attrsAfter = await page.evaluate(() => [...document.getElementById('sc').attributes].map(a => a.name).sort());
  ok('scene: the same element, its drawing still there, progress 0.4 to 0.5, no attribute lost', after.id.scene === before.id.scene && after.scene.stage && before.scene.progress === '0.4' && after.scene.progress === '0.5' && attrsBefore.every(a => attrsAfter.includes(a)), JSON.stringify({ attrsBefore, attrsAfter }));
  await ctx.close();
}

// ── 5b. reduced motion: the scene shows its finished frame after a swap, and nothing starts to move ─────────
{
  const { page, ctx } = await open({ reduced: true });
  await page.evaluate(() => { const sc = document.getElementById('sc'); window.__still = 0; const still = sc.still.bind(sc); sc.still = () => { window.__still++; return still(); }; });
  await refresh(page);
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => { const sc = document.getElementById('sc'); return { still: window.__still, playing: sc.playing, wanted: sc.wanted, progress: sc.getAttribute('progress') }; });
  ok('reduced motion: after a swap the scene is asked for its finished frame once, and is not playing', r.still === 1 && !r.playing && !r.wanted && r.progress === '0.5', JSON.stringify(r));
  await ctx.close();
}

// ── 6. a piece whose structure changed is rebuilt from the server's markup, with the person's place carried over
{
  const { page, ctx } = await open();
  await tagIdentity(page);
  await chooseTab(page, 1);
  await typeCaret(page, '#who', 'Sarat Chandran', 3, 3);
  const before = await read(page);
  await page.evaluate(() => { window.__d = []; });
  await swap(page, 'POST', '/demo/invoice', { target: '#app', swap: 'innerMorph' });
  const after = await read(page);
  ok('a new invoice (a new table row): the table is rebuilt and enhanced again, with four rows', before.table.rows === 3 && after.table.rows === 4 && after.id.table !== before.id.table && after.table.wrap && after.table.buttons === 2 && /38,500/.test(after.table.money || ''), JSON.stringify({ before: before.table, after: after.table }));
  ok('the pieces the server did not restructure are untouched: tabs (same element, same tab), the typed field (value, focus, caret)', after.id.tabs === before.id.tabs && after.tabs.selected === 1 && after.id.input === before.id.input && after.field.value === 'Sarat Chandran' && after.focus.id === 'who' && after.focus.caret?.join() === '3,3', JSON.stringify({ tabs: after.tabs.selected, value: after.field.value, focus: after.focus }));
  const d = Object.fromEntries((await page.evaluate(() => window.__d)).map(x => x.split(':')));
  ok('decisions: the table is renewed, the tabs are patched, nothing else is rebuilt', d.ledger === 'renew' && d.tabs === 'patch' && !Object.entries(d).some(([k, v]) => v === 'renew' && k !== 'ledger'), JSON.stringify(d));
  await ctx.close();
}
{
  // the server can ask for a rebuild (data-sg-morph="renew"); what the person was doing comes with it
  const { page, ctx } = await open();
  await tagIdentity(page);
  await chooseTab(page, 2);
  await typeCaret(page, '#who', 'Sarat Chandran', 5, 9);
  // the server's markup is the plain markup, not the enhanced page: build it from the demo's own handler
  const plain = await page.evaluate(async () => (await (await fetch('/demo/refresh')).text()));
  await route(page, '/check/renew', plain.replace('<sg-field id="who-field"', '<sg-field data-sg-morph="renew" id="who-field"').replace('<sg-tabs id="tabs"', '<sg-tabs data-sg-morph="renew" id="tabs"'));
  const before = await read(page);
  await swap(page, 'GET', '/check/renew', { target: '#app', swap: 'innerMorph' });
  const after = await read(page);
  ok('data-sg-morph="renew": the field is rebuilt (a new element) and the person\'s typing, focus and caret come with it', after.id.input !== before.id.input && after.field.value === 'Sarat Chandran' && after.focus.id === 'who' && after.focus.caret?.join() === '5,9' && after.field.ink, JSON.stringify({ same: after.id.input === before.id.input, value: after.field.value, focus: after.focus, ink: after.field.ink }));
  ok('data-sg-morph="renew": the tabs are rebuilt and the chosen tab is still chosen', after.id.tabs !== before.id.tabs && after.tabs.selected === 2 && after.tabs.roles === 'tab,tab,tab' && after.tabs.shown === 1, JSON.stringify(after.tabs));
  await ctx.close();
}
{
  // an open modal dialog, rebuilt: it opens again, with its text and its caret
  const { page, ctx } = await open();
  await tagIdentity(page);
  await page.evaluate(() => document.getElementById('ask').show());
  await typeCaret(page, '#msg', 'two rooms for four', 4, 9);
  const plain = await page.evaluate(async () => (await (await fetch('/demo/refresh')).text()));
  await route(page, '/check/renew-dialog', plain.replace('<sg-dialog id="ask"', '<sg-dialog data-sg-morph="renew" id="ask"'));
  const before = await read(page);
  await swap(page, 'GET', '/check/renew-dialog', { target: '#app', swap: 'innerMorph' });
  const after = await read(page);
  ok('data-sg-morph="renew": an open dialog is rebuilt, opens again as a modal, and keeps its text, focus and caret', before.dialog.modal && after.id.ask !== before.id.ask && after.dialog.open && after.dialog.modal && after.dialog.card && after.dialog.typed === 'two rooms for four' && after.focus.id === 'msg' && after.focus.caret?.join() === '4,9', JSON.stringify({ after: after.dialog, focus: after.focus }));
  await ctx.close();
}

{
  // the server can ask for the opposite (data-sg-morph="reset"): rebuilt, and what the person typed and where they were is discarded
  const { page, ctx } = await open();
  await tagIdentity(page);
  await chooseTab(page, 2);
  await page.evaluate(() => document.getElementById('ask').show());
  await typeCaret(page, '#who', 'Sarat Chandran', 5, 9);
  const plain = await page.evaluate(async () => (await (await fetch('/demo/refresh')).text()));
  await route(page, '/check/reset', plain.replace('<sg-field id="who-field"', '<sg-field data-sg-morph="reset" id="who-field"').replace('<sg-tabs id="tabs"', '<sg-tabs data-sg-morph="reset" id="tabs"').replace('<sg-dialog id="ask"', '<sg-dialog data-sg-morph="reset" id="ask"'));
  const before = await read(page);
  await swap(page, 'GET', '/check/reset', { target: '#app', swap: 'innerMorph' });
  const after = await read(page);
  const d = await page.evaluate(() => window.__d);
  ok('data-sg-morph="reset": the field is rebuilt and shows the value the server sent, not the typing; the caret and focus are not carried', before.field.value === 'Sarat Chandran' && after.id.input !== before.id.input && after.field.value === 'Sarat' && after.field.ink && after.focus.id !== 'who', JSON.stringify({ value: after.field.value, focus: after.focus, ink: after.field.ink }));
  ok('data-sg-morph="reset": the tabs are rebuilt on the first tab, and the dialog is closed', before.tabs.selected === 2 && after.id.tabs !== before.id.tabs && after.tabs.selected === 0 && after.tabs.roles === 'tab,tab,tab' && before.dialog.open && !after.dialog.open && after.dialog.card, JSON.stringify({ tabs: after.tabs, dialog: after.dialog }));
  ok('data-sg-morph="reset": the decision says it was asked for', d.includes('who-field:renew') && d.includes('tabs:renew') && d.includes('ask:renew'), JSON.stringify(d));
  await ctx.close();
}

// ── 7. hx-partial: several pieces from one response ──────────────────────────────────────────────
{
  const { page, ctx } = await open();
  await tagIdentity(page);
  await chooseTab(page, 1);
  await page.click('#who');
  await page.evaluate(() => document.getElementById('who').setSelectionRange(1, 3));
  await route(page, '/check/partials', `
<hx-partial hx-target="#count" hx-swap="innerHTML">5 changes today</hx-partial>
<hx-partial hx-target="#sync progress" hx-swap="outerMorph"><progress value="0.8" max="1">80%</progress></hx-partial>
<hx-partial hx-target="#overview-text" hx-swap="innerMorph">Updated 5 times.</hx-partial>
<hx-partial hx-target="#sc" hx-swap="outerMorph"><sg-scene id="sc" name="kolam" progress="0.8"><h2>Season ledger</h2><p>3 invoices</p></sg-scene></hx-partial>`);
  const before = await read(page);
  await swap(page, 'GET', '/check/partials', { target: 'body', swap: 'none' });
  const after = await read(page);
  ok('hx-partial x4: count, progress value, panel words and scene attribute all change in one response', /5 changes/.test(after.words.count) && after.progress.value === '0.8' && after.progress.shown === '80%' && /Updated 5 times/.test(after.tabs.words) && after.scene.progress === '0.8', JSON.stringify({ count: after.words.count, progress: after.progress, scene: after.scene.progress }));
  ok('hx-partial x4: and nothing the pieces built for themselves was lost (tab, caret, native class, drawing)', after.tabs.selected === 1 && after.focus.id === 'who' && after.focus.caret?.join() === '1,3' && /sg-progress__native/.test(after.progress.nativeClass) && after.progress.head && after.progress.art && after.id.scene === before.id.scene, JSON.stringify({ tabs: after.tabs.selected, focus: after.focus, native: after.progress.nativeClass }));
  await ctx.close();
}

// ── 8. a swap that targets the inside of a piece ─────────────────────────────────────────────────
{
  const { page, ctx } = await open();
  await tagIdentity(page);
  await chooseTab(page, 1);
  const nav = '<nav aria-label="Ledger views"><ul><li><a href="#overview">Overview</a></li><li><a href="#invoices">Invoices</a></li><li><a href="#notes">Notes</a></li></ul></nav>';
  const sections = words => `<section id="overview"><h2>Overview</h2><p id="overview-text">${words}</p></section><section id="invoices"><h2>Invoices</h2><p id="invoices-text">3 open.</p></section><section id="notes"><h2>Notes</h2><p>Nothing yet.</p></section>`;
  await route(page, '/check/inner-same', nav + sections('Updated 9 times.'));
  const before = await read(page);
  await page.evaluate(() => { window.__d = []; });
  await swap(page, 'GET', '/check/inner-same', { target: '#tabs', swap: 'innerMorph' });
  let after = await read(page);
  ok('innerMorph into <sg-tabs> itself: same shape is a patch, the tab stays chosen, the words change', after.id.tabs === before.id.tabs && after.tabs.selected === 1 && /Updated 9 times/.test(after.tabs.words) && after.tabs.roles === 'tab,tab,tab' && (await page.evaluate(() => window.__d)).join() === 'tabs:patch', JSON.stringify({ tabs: after.tabs, d: await page.evaluate(() => window.__d) }));
  await route(page, '/check/inner-new', nav.replace('</ul>', '<li><a href="#extra">Extra</a></li></ul>') + sections('Updated 10 times.') + '<section id="extra"><h2>Extra</h2><p>A fourth tab.</p></section>');
  await swap(page, 'GET', '/check/inner-new', { target: '#tabs', swap: 'innerHTML' });
  after = await read(page);
  const four = await page.evaluate(() => document.querySelectorAll('#tabs a[role=tab]').length);
  ok('innerHTML into <sg-tabs> with a fourth tab: the piece is rebuilt, enhanced again with four tabs, the chosen tab still chosen', four === 4 && after.id.tabs !== before.id.tabs && after.tabs.selected === 1 && after.tabs.shown === 1 && after.tabs.underline, JSON.stringify({ four, selected: after.tabs.selected }));
  await ctx.close();
}

// ── 9. a request in flight: honest motion, and an event stream ─────────────────────────────────────
{
  const { page, ctx } = await open();
  await route(page, '/check/slow', '<p id="late">Done.</p>', 400);
  await page.evaluate(() => { const b = document.createElement('button'); b.id = 'slowbtn'; b.setAttribute('hx-get', '/check/slow'); b.setAttribute('hx-target', '#slow-target'); b.textContent = 'Slow'; const t = document.createElement('div'); t.id = 'slow-target'; document.body.append(b, t); htmx.process(b); });
  await page.click('#slowbtn');
  await page.waitForTimeout(150);
  const during = await page.evaluate(() => ({ busy: document.getElementById('slow-target').getAttribute('aria-busy'), pending: document.getElementById('slowbtn').hasAttribute('data-sg-pending') }));
  await page.waitForFunction(() => document.getElementById('late'), null, { timeout: 3000 });
  await page.waitForTimeout(100);
  const after = await page.evaluate(() => ({ busy: document.getElementById('slow-target').getAttribute('aria-busy'), pending: document.getElementById('slowbtn').hasAttribute('data-sg-pending') }));
  ok('a waiting request: the target region is aria-busy and the source says it is pending, and both clear when the swap lands', during.busy === 'true' && during.pending && after.busy === null && !after.pending, JSON.stringify({ during, after }));
  await ctx.close();
}
{
  const { page, ctx } = await open();
  await tagIdentity(page);
  await page.click('#sync');
  await page.waitForFunction(() => document.querySelector('#sync progress') && document.querySelector('#count').textContent === 'Ledger up to date', null, { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(500);
  const s = await read(page);
  ok('the stream: three events move the progress to 1 and the words to "Ledger up to date", and the progress keeps its head, its drawing and its native class', s.progress.value === '1' && s.progress.shown === 'Done' && s.progress.head && s.progress.art && /sg-progress__native/.test(s.progress.nativeClass) && /Ledger up to date/.test(s.words.count) && s.id.sync === (await page.evaluate(() => document.querySelector('#sync').__t)), JSON.stringify({ progress: s.progress, count: s.words.count }));
  ok('the stream: no region is left aria-busy and nothing is left pending after it ends', s.busy.app === null && s.busy.pending === 0, JSON.stringify(s.busy));
  await ctx.close();
}
{
  // a determinate sg-progress used as an indicator is never given a value, and the page says so once
  const { page, ctx } = await open();
  await route(page, '/check/slow2', '<p>ok</p>', 150);
  await page.evaluate(() => { const b = document.createElement('button'); b.id = 'ind'; b.setAttribute('hx-get', '/check/slow2'); b.setAttribute('hx-target', '#ind-target'); b.setAttribute('hx-indicator', '#sync'); const t = document.createElement('div'); t.id = 'ind-target'; document.body.append(b, t); htmx.process(b); });
  const before = (await read(page)).progress.value;
  await page.click('#ind');
  await page.waitForTimeout(500);
  const warn = await page.evaluate(() => window.__warn.filter(w => /determinate/.test(w)).length);
  const after = (await read(page)).progress.value;
  ok('honest motion: a determinate sg-progress used as an hx-indicator keeps its value, and the adapter warns once', before === '0.4' && after === '0.4' && warn === (broken ? 0 : 1), JSON.stringify({ before, after, warn }));
  await ctx.close();
}

// ── 10. a piece the adapter never saw: rebuilt, not corrupted ──────────────────────────────────────────
{
  const ctx = await h.context({ viewport: { width: 1280, height: 2400 } });
  const page = await ctx.newPage();
  await page.goto(`${h.server.url}${demoUrl('warm', '&late=1')}`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 15000 });
  const warns = [];
  page.on('console', m => { if (m.type() === 'warning') warns.push(m.text()); });
  await tagIdentity(page);
  const before = await read(page);
  await refresh(page);
  const after = await read(page);
  ok('installed after the pieces: the first swap rebuilds each piece from the server\'s markup (all enhanced again), and the console says why, once', after.tabs.roles === 'tab,tab,tab' && after.dialog.card && after.field.ink && after.progress.head && after.table.wrap && after.progress.value === '0.5' && (broken || warns.filter(w => /before the adapter saw it/.test(w)).length === 1), JSON.stringify({ roles: after.tabs.roles, card: after.dialog.card, ink: after.field.ink, head: after.progress.head, wrap: after.table.wrap, warns: warns.length, ids: before.id.tabs === after.id.tabs }));
  await ctx.close();
}

await h.done({ expectRed: broken });
