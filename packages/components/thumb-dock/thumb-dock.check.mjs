// Browser checks for <sg-thumb-dock>. Run by hand or with `npm run check`:
//
//   node packages/components/thumb-dock/thumb-dock.check.mjs
//   SG_ENGINE=webkit node packages/components/thumb-dock/thumb-dock.check.mjs
//   node packages/components/thumb-dock/thumb-dock.check.mjs --break=keyboard|reserve|wide|nojs|target|order|limit|padding   (a planted fault; the named clauses must go red)
//
// What it proves in a real page, in numbers from getBoundingClientRect, computed styles and the accessibility tree:
//  - 390 x 844 with the page's own bottom bar present (--sg-dock-offset 56 px): the dock is fixed to the bottom of the screen with
//    its buttons clear above the bar, a press on each button lands on that button, and scrolled to the end the last paragraph
//    ends above the dock (the gap is measured; a control with the spacer removed reads the paragraph covered, so the measure can fail);
//  - the safe-area inset is added to the padding (Chromium: the inset is emulated at 34 px through the protocol);
//  - the on-screen keyboard, simulated by replacing window.visualViewport with an object whose height the check changes and whose
//    `resize` it fires (no engine opens a keyboard in a headless page): the dock hides, leaves the tab order and the accessibility
//    tree, the page does not jump, and it comes back when the viewport does. A toolbar sliding away and a pinch zoom do not hide it;
//  - 1440 px, and with JavaScript off at 390 px: the buttons are in the page flow, the second in a place the bar does not cover;
//  - a third button is hidden and the console says so once;
//  - tab order follows the DOM, the visual order agrees with it, and every target is at least 48 px both ways, in 3 registers;
//  - AA: label contrast 4.5:1, the button's boundary 3:1 and the focus ring 3:1, in 4 palettes x 2 themes x 3 registers;
//  - nothing runs on its own; a press answers and, under reduced motion, does not move; axe clean docked, wide, at 200% text and without script.

import { harness, settle, tabWalk } from '../../../tools/lib/component-check.mjs';
import { sidewaysScroll } from '../../../tools/lib/overflow.mjs';

const BREAK = (process.argv.find(a => a.startsWith('--break=')) ?? '').slice(8);
const h = await harness();
const { check, axe, axeNoJs } = h;
const DEMO = '/packages/components/thumb-dock/demo.html';
const palettes = ['susegad', 'casa', 'azulejo', 'haldi'], themes = ['light', 'dark'], registers = ['quiet', 'warm', 'playful'];
const f1 = n => Math.round(n * 10) / 10;
const BAR = 56; // the demo's bottom bar, and the value it gives --sg-dock-offset

// ── the planted faults, applied by serving a changed file or adding a rule ──
const plant = async ctx => {
  if (BREAK === 'keyboard') await ctx.route('**/thumb-dock.core.js', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace('return was ? px >= threshold / 2 : px >= threshold;', 'return false;') }); });
  if (BREAK === 'reserve') await ctx.route('**/thumb-dock.core.js', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace("return m === 'dock' && pos(height) ? Math.ceil(height) : 0;", 'return 0;') }); });
  if (BREAK === 'wide') await ctx.route('**/thumb-dock.core.js', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace("return pos(viewport) && viewport < breakpoint ? 'dock' : 'flow';", "return pos(viewport) ? 'dock' : 'flow';") }); });
};
const STYLE = {
  nojs: 'sg-thumb-dock { position: fixed !important; inset: auto 0 0 0 !important; }',
  target: 'sg-thumb-dock > button { min-block-size: 0 !important; min-inline-size: 0 !important; padding: 0 !important; }',
  order: 'sg-thumb-dock > :nth-child(2) { order: -1 !important; }',
  limit: 'sg-thumb-dock > :nth-child(n + 3) { display: inline-flex !important; }',
  padding: 'sg-thumb-dock[data-mode="dock"] { padding-block-end: 0 !important; }',
};
// a rule is planted by serving the stylesheet with it appended, not by addStyleTag: that needs the page's scripting, and a page with JavaScript off must be planted too
const plantStyle = ctx => STYLE[BREAK] ? ctx.route('**/thumb-dock.css', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: `${await res.text()}
${STYLE[BREAK]}` }); }) : null;

// A stand-in for window.visualViewport, in place before any script runs: the check sets its height and fires `resize`, the way
// an engine does when the on-screen keyboard opens. window.__vv(height, scale) is the check's hand on it.
const FAKE_VIEWPORT = () => {
  const vv = new EventTarget();
  Object.assign(vv, { width: innerWidth, height: innerHeight, scale: 1, offsetTop: 0, offsetLeft: 0, pageTop: 0, pageLeft: 0 });
  Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true });
  window.__vv = (height, scale = 1) => { vv.height = height; vv.scale = scale; vv.dispatchEvent(new Event('resize')); };
};

// with scripting off, requestAnimationFrame never calls back: wait on the clock instead
const frames = (page, n = 2) => page.__noScript ? page.waitForTimeout(40 * n) : page.evaluate(n => new Promise(res => { let i = 0; const tick = () => (++i >= n ? res() : requestAnimationFrame(tick)); requestAnimationFrame(tick); }), n);
/** A page of the demo (or of `html`, served at /__check/<name>.html), in a context with the faults planted. */
async function openPage({ width = 390, height = 844, js = true, fake = false, reduced = false, query = '?register=quiet&theme=light', html = null, name = 'td' } = {}) {
  const touch = width < 640;
  const ctx = await h.context({ viewport: { width, height }, javaScriptEnabled: js, hasTouch: touch, isMobile: touch, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await plant(ctx);
  await plantStyle(ctx);
  if (fake) await ctx.addInitScript(FAKE_VIEWPORT);
  const errors = [], warns = [];
  if (html) await ctx.route(`**/__check/${name}.html`, r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
  const page = await ctx.newPage();
  page.__noScript = !js;
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); if (m.type() === 'warning') warns.push(m.text()); });
  await page.goto(`${h.server.url}${html ? `/__check/${name}.html` : DEMO + query}`);
  if (js && !html) {
    await page.waitForFunction(() => window.__ready === true);
    const register = new URLSearchParams(query).get('register');
    await page.waitForFunction(r => { const d = document.querySelector('sg-thumb-dock'); return d && d.dataset.ready !== undefined && (!r || d.dataset.skin === r); }, register);
  } else await page.waitForLoadState('load');
  await frames(page);
  return { ctx, page, errors, warns };
}
const toEnd = async page => { await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await frames(page, 3); };
const toTop = async page => { await page.evaluate(() => scrollTo(0, 0)); await frames(page, 3); };

// everything about the page's geometry, in one read
const geom = page => page.evaluate(() => {
  const r = e => { const b = e.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, width: b.width, height: b.height }; };
  const d = document.querySelector('sg-thumb-dock'), cs = getComputedStyle(d), bar = document.querySelector('.bar');
  const probe = document.createElement('div'); probe.style.cssText = 'position:absolute;visibility:hidden;padding-bottom:env(safe-area-inset-bottom, 0px)'; document.body.append(probe);
  const inset = parseFloat(getComputedStyle(probe).paddingBottom) || 0; probe.remove();
  const hit = c => { const b = c.getBoundingClientRect(), e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return e === c || c.contains(e); };
  return {
    dock: r(d), position: cs.position, visibility: cs.visibility, padB: cs.paddingBottom, mode: d.dataset.mode ?? null, kb: d.hasAttribute('data-keyboard'),
    last: r(document.getElementById('last')), main: r(document.querySelector('main')),
    btns: [...d.children].map(c => ({ ...r(c), text: c.textContent.trim(), display: getComputedStyle(c).display, hit: hit(c) })),
    bar: bar && getComputedStyle(bar).display !== 'none' ? r(bar) : null, inset,
    spacer: document.querySelector('.sg-td-spacer')?.getBoundingClientRect().height ?? null,
    spacerNext: document.querySelector('.sg-td-spacer')?.nextElementSibling === d,
    vh: innerHeight, sy: scrollY, sh: document.documentElement.scrollHeight,
  };
});
const names = btns => btns.map(b => b.text);

// ── 1. 390 x 844, quiet, light, the page's bottom bar present: docked, and nothing covered at the end ──
{
  const { ctx, page, errors } = await openPage();
  await settle(page);
  const top = await geom(page);
  check(`390 x 844 quiet light: docked (${top.mode}), position ${top.position}, its bottom edge at ${f1(top.dock.bottom)} of ${top.vh}, visible at the top of the page with no scroll; padding-bottom ${top.padB} = the bar's ${BAR} px + the inset's ${top.inset} px`,
    top.mode === 'dock' && top.position === 'fixed' && Math.abs(top.dock.bottom - top.vh) < 0.5 && top.sy === 0 && top.visibility === 'visible' && Math.abs(parseFloat(top.padB) - (BAR + top.inset)) < 0.5, JSON.stringify(top));
  const clear = top.bar.top - Math.max(...top.btns.map(b => b.bottom));
  check(`390: the buttons stand clear above the bar (lowest button edge ${f1(Math.max(...top.btns.map(b => b.bottom)))}, the bar's top ${f1(top.bar.top)}: ${f1(clear)} px), both inside the screen, and a press at the centre of each lands on that button (${top.btns.map(b => b.hit).join(', ')})`,
    clear >= 0 && top.btns.every(b => b.hit && b.left >= 0 && b.right <= 390 && b.top >= 0), JSON.stringify(top.btns));
  const spacerOk = top.spacer !== null && Math.abs(top.spacer - Math.ceil(top.dock.height)) < 0.5 && top.spacerNext;
  check(`390: the page keeps the dock's own height where the dock was put (a spacer of ${top.spacer} px against a dock of ${f1(top.dock.height)} px, standing directly before it)`, spacerOk, JSON.stringify(top));

  await toEnd(page);
  const end = await geom(page);
  const gap = end.dock.top - end.last.bottom;
  check(`390 x 844 with the bar: scrolled to the very end (scroll ${f1(end.sy)} + ${end.vh} = ${f1(end.sy + end.vh)} of ${end.sh}), the last paragraph spans ${f1(end.last.top)} to ${f1(end.last.bottom)} and the dock begins at ${f1(end.dock.top)}: nothing covered, a gap of ${f1(gap)} px`,
    Math.abs(end.sy + end.vh - end.sh) < 1.5 && end.last.top >= 0 && gap >= 0, JSON.stringify(end));
  check(`390: the dock has not moved between the top of the page (${f1(top.dock.top)}) and the end (${f1(end.dock.top)})`, Math.abs(top.dock.top - end.dock.top) < 0.5);
  const shot = process.env.SG_SHOT_DIR;
  if (shot) await page.screenshot({ path: `${shot}/thumb-dock-quiet-light-390-end.png` });
  check('no console or page errors at 390', !errors.length, errors.join(' | '));
  const v = await axe(page);
  check('axe, 390 x 844 docked, quiet light, scrolled to the end: 0 violations', !v.length, v.join('; '));
  await ctx.close();

  // the control: the same measure with the spacer taken out must read the paragraph covered, so it can fail
  const c = await openPage();
  await c.page.evaluate(() => document.querySelector('.sg-td-spacer')?.remove());
  await toEnd(c.page);
  const cg = await geom(c.page);
  check(`control: with the spacer removed the same measure reads the last paragraph ending at ${f1(cg.last.bottom)} under a dock that begins at ${f1(cg.dock.top)} (${f1(cg.dock.top - cg.last.bottom)} px: covered), so the gap above can go red`, cg.dock.top - cg.last.bottom < 0, JSON.stringify(cg));
  await c.ctx.close();

  // a focused field is not hidden behind the dock (2.4.11): the page uses --sg-dock-reserve for scroll padding, as the docs say
  // the field is first scrolled to stand at the bottom of the screen, behind where the dock is, so focusing it has something to correct
  const under = page => page.evaluate(() => { const r = document.getElementById('who').getBoundingClientRect(); scrollTo(0, scrollY + r.bottom - 800); });
  const f = await openPage();
  await under(f.page);
  await frames(f.page, 3);
  await f.page.focus('#who');
  await frames(f.page, 3);
  const fo = await f.page.evaluate(() => ({ field: document.getElementById('who').getBoundingClientRect().bottom, dock: document.querySelector('sg-thumb-dock').getBoundingClientRect().top, pad: getComputedStyle(document.documentElement).scrollPaddingBottom }));
  // WebKit's own focus scroll stops about 10 px short of the padded edge (scrollIntoView, below, reaches it exactly), so focus gets that much slack there
  const slack = h.engine === 'webkit' ? 12 : 0.5;
  check(`focus not obscured: with the name field standing at the bottom of the screen behind the dock, focusing it moves it so its bottom edge is at ${f1(fo.field)} and the dock beginning at ${f1(fo.dock)} (scroll padding ${fo.pad}, from --sg-dock-reserve): ${f1(fo.dock - fo.field)} px clear${slack > 1 ? ` (${h.engine} gets ${slack} px of slack for its own focus scroll)` : ''}`, fo.field <= fo.dock + slack, JSON.stringify(fo));
  await f.page.evaluate(() => { document.activeElement.blur(); const r = document.getElementById('who').getBoundingClientRect(); scrollTo(0, scrollY + r.bottom - 800); });
  await frames(f.page, 3);
  await f.page.evaluate(() => document.getElementById('who').scrollIntoView({ block: 'nearest' }));
  await frames(f.page, 3);
  const fn = await f.page.evaluate(() => ({ field: document.getElementById('who').getBoundingClientRect().bottom, dock: document.querySelector('sg-thumb-dock').getBoundingClientRect().top }));
  check(`focus not obscured: scrolling the field into view as nearest as it can go stops its bottom edge at ${f1(fn.field)} against the dock's ${f1(fn.dock)}: exactly the reserved height, ${f1(fn.dock - fn.field)} px clear`, Math.abs(fn.dock - fn.field) < 1.5, JSON.stringify(fn));
  await f.page.evaluate(() => { document.activeElement.blur(); document.documentElement.style.scrollPaddingBlockEnd = '0px'; });
  await under(f.page);
  await frames(f.page, 3);
  await f.page.focus('#who');
  await frames(f.page, 3);
  const fc = await f.page.evaluate(() => ({ field: document.getElementById('who').getBoundingClientRect().bottom, dock: document.querySelector('sg-thumb-dock').getBoundingClientRect().top }));
  check(`control: with the page's scroll padding taken away the same focus leaves the field's bottom edge at ${f1(fc.field)} under a dock that begins at ${f1(fc.dock)} (covered by ${f1(fc.field - fc.dock)} px), so the clause above can go red`, fc.field > fc.dock + 1, JSON.stringify(fc));
  await f.ctx.close();
}

// ── 2. the safe-area inset is added (Chromium can emulate it; the other engines cannot) ──
if (h.engine !== 'chromium') h.skip('the safe-area inset at 34 px', 'only Chromium can emulate env(safe-area-inset-bottom) (Emulation.setSafeAreaInsetsOverride); owed on a real iPhone, where viewport-fit=cover is unconfirmed');
else {
  const { ctx, page } = await openPage();
  const before = await geom(page);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left: 0, right: 0, bottom: 34 } });
  await page.waitForFunction(() => { const d = document.querySelector('sg-thumb-dock'), s = document.querySelector('.sg-td-spacer'); return s && Math.abs(parseFloat(s.style.blockSize) - Math.ceil(d.getBoundingClientRect().height)) < 0.5 && parseFloat(getComputedStyle(d).paddingBottom) > 60; }, null, { timeout: 4000 }).catch(() => {});
  await toEnd(page);
  const g = await geom(page);
  check(`safe area: with a 34 px bottom inset the padding reads ${g.padB} (${BAR} + 34 = ${BAR + 34}), the dock grew from ${f1(before.dock.height)} to ${f1(g.dock.height)} px, the buttons stand ${f1(g.bar.top - Math.max(...g.btns.map(b => b.bottom)))} px above the bar (was ${f1(before.bar.top - Math.max(...before.btns.map(b => b.bottom)))}), the spacer followed (${g.spacer} px) and the last paragraph is still ${f1(g.dock.top - g.last.bottom)} px clear`,
    g.inset === 34 && Math.abs(parseFloat(g.padB) - (BAR + 34)) < 0.5 && Math.abs(g.dock.height - before.dock.height - 34) < 1 && g.spacer >= Math.ceil(g.dock.height) - 0.5 && g.dock.top - g.last.bottom >= 0, JSON.stringify(g));
  await ctx.close();
}

// ── 3. the on-screen keyboard, simulated through visualViewport ──
{
  const { ctx, page } = await openPage({ fake: true });
  await page.focus('#who');
  const before = await geom(page);
  const treeBefore = await page.locator('body').ariaSnapshot();
  await page.evaluate(() => window.__vv(500)); // 844 - 500 = 344 px covered
  await page.waitForFunction(() => getComputedStyle(document.querySelector('sg-thumb-dock')).visibility === 'hidden', null, { timeout: 3000 }).catch(() => {});
  await frames(page);
  const up = await geom(page);
  const treeUp = await page.locator('body').ariaSnapshot();
  const next = (await tabWalk(page, 1, e => e.textContent.trim()))[0];
  check(`keyboard up (visual viewport 500 of 844, 344 px covered, a text field focused): the dock is ${up.visibility}, flagged data-keyboard=${up.kb}, and the two buttons are out of the accessibility tree (before: ${/Request these dates/.test(treeBefore)}, now: ${/Request these dates|Ask a question/.test(treeUp)})`,
    before.visibility === 'visible' && up.visibility === 'hidden' && up.kb && /Request these dates/.test(treeBefore) && !/Request these dates|Ask a question/.test(treeUp), JSON.stringify(up));
  check(`keyboard up: Tab from the field skips the hidden buttons (it lands on "${next}", the page's bar, not "Request these dates")`, next === 'Stay', next);
  check(`keyboard up: the page does not jump (spacer ${before.spacer} px before, ${up.spacer} px now; document ${before.sh} px before, ${up.sh} px now) and the page's own bar is unmoved`, before.spacer === up.spacer && before.sh === up.sh && Math.abs(before.bar.top - up.bar.top) < 0.5, JSON.stringify({ before: before.spacer, up: up.spacer }));
  await page.evaluate(() => { document.activeElement.blur(); window.__vv(844); });
  await page.waitForFunction(() => getComputedStyle(document.querySelector('sg-thumb-dock')).visibility === 'visible', null, { timeout: 3000 }).catch(() => {});
  await frames(page);
  const back = await geom(page);
  const treeBack = await page.locator('body').ariaSnapshot();
  check(`keyboard closed: the dock is ${back.visibility} again at ${f1(back.dock.top)} (it was at ${f1(before.dock.top)}), its buttons are back in the accessibility tree and take a press (${back.btns.map(b => b.hit).join(', ')})`,
    back.visibility === 'visible' && !back.kb && Math.abs(back.dock.top - before.dock.top) < 0.5 && /Request these dates/.test(treeBack) && back.btns.every(b => b.hit), JSON.stringify(back));
  // two things that shrink the visual viewport and are not a keyboard
  await page.evaluate(() => window.__vv(790)); // a toolbar sliding away: 54 px
  await frames(page, 4);
  const bar = await geom(page);
  await page.evaluate(() => window.__vv(422, 2)); // a pinch zoom to 2x: the viewport is half the height in CSS pixels
  await frames(page, 4);
  const zoom = await geom(page);
  check(`a toolbar sliding away (54 px) leaves the dock ${bar.visibility}, and a pinch zoom to 2x (visual height 422) leaves it ${zoom.visibility}: neither is a keyboard, and the keyboard above did hide it, so the measure can fail`, bar.visibility === 'visible' && zoom.visibility === 'visible' && up.visibility === 'hidden');
  await ctx.close();
}

// ── 4. 1440: in the page flow ──
{
  const { ctx, page } = await openPage({ width: 1440, height: 900, fake: true });
  await toTop(page);
  const t = await geom(page);
  await page.evaluate(() => window.__vv(500));
  await frames(page, 4);
  await toEnd(page);
  const e = await geom(page);
  check(`1440 x 900: in the page flow (${t.mode}, position ${t.position}), no spacer (${t.spacer}), after the last paragraph (it ends at ${f1(t.last.bottom + t.sy)}, the buttons start at ${f1(t.dock.top + t.sy)} on the page), inside the text column (${f1(t.dock.left)} to ${f1(t.dock.right)} of the column's ${f1(t.main.left)} to ${f1(t.main.right)})`,
    t.mode === 'flow' && t.position === 'static' && t.spacer === null && t.dock.top >= t.last.bottom && t.dock.left >= t.main.left - 0.5 && t.dock.right <= t.main.right + 0.5, JSON.stringify(t));
  check(`1440: it scrolls with the page (viewport top ${f1(t.dock.top)} at the top, ${f1(e.dock.top)} at the end), and a keyboard on a wide screen does not hide it (${e.visibility})`, t.dock.top - e.dock.top > 50 && e.visibility === 'visible' && e.btns.every(b => b.hit));
  // the same page resized: docked on a phone, in the flow again when wide
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => document.querySelector('sg-thumb-dock').dataset.mode === 'dock', null, { timeout: 3000 }).catch(() => {});
  await frames(page);
  const narrow = await geom(page);
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.waitForFunction(() => document.querySelector('sg-thumb-dock').dataset.mode === 'flow', null, { timeout: 3000 }).catch(() => {});
  await frames(page);
  const wide = await geom(page);
  check(`resized to 390 the dock docks (${narrow.mode}, ${narrow.position}, spacer ${narrow.spacer} px) and resized to 1000 it returns to the flow (${wide.mode}, ${wide.position}, spacer ${wide.spacer})`, narrow.mode === 'dock' && narrow.position === 'fixed' && narrow.spacer > 0 && wide.mode === 'flow' && wide.position === 'static' && wide.spacer === null, JSON.stringify({ narrow: narrow.mode, wide: wide.mode }));
  const v = await axe(page);
  check('axe, wide, in the flow: 0 violations', !v.length, v.join('; '));
  await ctx.close();
}

// ── 5. JavaScript off, 390 px: the buttons are in the page flow ──
{
  const { ctx, page } = await openPage({ js: false });
  await toEnd(page);
  const g = await geom(page);
  const lowest = Math.max(...g.btns.map(b => b.bottom));
  check(`JavaScript off, 390 x 844: the buttons are in the page flow (position ${g.position}, no data-mode: ${g.mode}, no spacer: ${g.spacer}), below the last paragraph (it ends at ${f1(g.last.bottom)}, they start at ${f1(g.dock.top)}), and scrolled to the end they stand ${f1(g.bar.top - lowest)} px above the page's own bar and take a press (${g.btns.map(b => b.hit).join(', ')})`,
    g.position === 'static' && g.mode === null && g.spacer === null && g.dock.top >= g.last.bottom && g.bar.top - lowest >= 0 && g.btns.every(b => b.hit && b.height >= 48), JSON.stringify(g));
  await ctx.close();
}
check('axe without JavaScript, 390 px: 0 violations', !(await axeNoJs(DEMO, { width: 390, height: 844, touch: true })).length);

// ── 6. up to two buttons ──
{
  const html = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Three</title><script src="/tools/harness/demo.js"></script>
<link rel="stylesheet" href="/packages/components/thumb-dock/thumb-dock.css"><style>body{margin:0;background:var(--sg-surface);color:var(--sg-text)} main{padding:16px}</style></head>
<body><main><p>Some page.</p><sg-thumb-dock><button type="button">First action</button><button type="button">Second action</button><button type="button">Third action</button><button type="button">Fourth action</button></sg-thumb-dock></main>
<script type="module">import '/packages/components/thumb-dock/thumb-dock.js'; await customElements.whenDefined('sg-thumb-dock'); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); window.__done = true;</script></body></html>`;
  const s = await openPage({ html, name: 'td-three' });
  await s.page.waitForFunction(() => window.__done === true);
  await frames(s.page, 3);
  const r = await s.page.evaluate(() => [...document.querySelectorAll('sg-thumb-dock > button')].map(b => ({ t: b.textContent.trim(), display: getComputedStyle(b).display, box: b.getClientRects().length })));
  const tree = await s.page.locator('body').ariaSnapshot();
  const mine = s.warns.filter(w => w.includes('sg-thumb-dock'));
  check(`four buttons slotted: ${r.filter(b => b.box).length} are shown (${r.map(b => `${b.t}: ${b.display}`).join(', ')}), the hidden two are out of the accessibility tree (${/Third|Fourth/.test(tree) ? 'present' : 'absent'}), and the console says so exactly once (${mine.length}: "${mine[0] ?? ''}")`,
    r.filter(b => b.box).length === 2 && !/Third|Fourth/.test(tree) && mine.length === 1 && /up to two/.test(mine[0]), JSON.stringify({ r, warns: s.warns }));
  await s.ctx.close();
  const j = await openPage({ html, name: 'td-three-nojs', js: false });
  const jr = await j.page.evaluate(() => [...document.querySelectorAll('sg-thumb-dock > button')].map(b => b.getClientRects().length));
  check(`the same four buttons with JavaScript off: ${jr.filter(Boolean).length} are shown (CSS alone keeps it to two)`, jr.filter(Boolean).length === 2, JSON.stringify(jr));
  await j.ctx.close();
}

// ── 7. keyboard order, visual order and 48 px targets, in 3 registers, docked and in the flow ──
for (const [width, height] of [[390, 844], [1440, 900]]) {
  const { ctx, page } = await openPage({ width, height });
  let worst = Infinity, at = '', orderOk = true, visualOk = true, order = '';
  for (const register of registers) {
    await page.evaluate(r => { document.documentElement.dataset.register = r; }, register);
    await page.waitForFunction(r => document.querySelector('sg-thumb-dock').dataset.skin === r, register);
    await frames(page);
    const g = await geom(page);
    for (const b of g.btns.slice(0, 2)) { const m = Math.min(b.width, b.height); if (m < worst) { worst = m; at = `${register} "${b.text}" ${f1(b.width)} x ${f1(b.height)}`; } }
    visualOk &&= g.btns[0].left < g.btns[1].left && Math.abs(g.btns[0].top - g.btns[1].top) < 1;
    await page.focus('#who');
    order = (await tabWalk(page, 2, e => e.textContent.trim())).join(' > ');
    orderOk &&= order === names(g.btns.slice(0, 2)).join(' > ');
  }
  check(`${width} px, 3 registers: the smallest button side is ${f1(worst)} px (48 needed)  [${at}]`, worst >= 48);
  check(`${width} px, 3 registers: Tab from the field visits "${order}", the DOM order, and the buttons stand in that order left to right on one row`, orderOk && visualOk, JSON.stringify({ orderOk, visualOk, order }));
  await ctx.close();
}

// ── 8. AA in 4 palettes x 2 themes x 3 registers: the label, the button's boundary, the focus ring ──
const measure = () => {
  const px = c => { const k = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); k.clearRect(0, 0, 1, 1); k.fillStyle = c; k.fillRect(0, 0, 1, 1); const [r, g, b, a] = k.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const over = (top, under) => top.slice(0, 3).map((v, i) => v * top[3] + under[i] * (1 - top[3]));
  const ground = el => { const layers = []; let n = el; while (n && n.nodeType === 1) { const c = px(getComputedStyle(n).backgroundColor); if (c[3] > 0) layers.push(c); if (c[3] === 1) break; n = n.parentElement; } let base = [255, 255, 255]; for (const l of layers.reverse()) base = over(l, base); return base; };
  const dock = document.querySelector('sg-thumb-dock'), dg = ground(dock), out = [];
  for (const b of dock.querySelectorAll(':scope > :nth-child(-n + 2)')) {
    const cs = getComputedStyle(b), bg = ground(b), fg = px(cs.color), label = b.textContent.trim();
    out.push({ what: `label "${label}"`, ratio: ratio(over(fg, bg), bg), need: 4.5 });
    const edges = [];
    if (cs.borderTopStyle !== 'none' && parseFloat(cs.borderTopWidth) >= 1) edges.push(over(px(cs.borderTopColor), dg));
    if (px(cs.backgroundColor)[3] > 0.5) edges.push(bg);
    out.push({ what: `boundary of "${label}"`, ratio: Math.max(0, ...edges.map(e => ratio(e, dg))), need: 3 });
  }
  const ring = document.createElement('div'); ring.style.cssText = 'outline:2px solid var(--sg-focus, Highlight)'; dock.append(ring);
  const rc = px(getComputedStyle(ring).outlineColor); ring.remove();
  out.push({ what: 'focus ring', ratio: ratio(over(rc, dg), dg), need: 3 });
  return out;
};
{
  const { ctx, page, errors } = await openPage({ query: '?palette=susegad' });
  const worst = { text: [Infinity, ''], edge: [Infinity, ''], ring: [Infinity, ''] };
  for (const palette of palettes) for (const theme of themes) for (const register of registers) {
    await page.evaluate(([p, t, r]) => { const d = document.documentElement; d.dataset.palette = p; d.dataset.theme = t; d.dataset.register = r; }, [palette, theme, register]);
    await page.waitForFunction(r => document.querySelector('sg-thumb-dock').dataset.skin === r, register);
    await frames(page);
    for (const m of await page.evaluate(measure)) {
      const k = m.what.startsWith('label') ? 'text' : m.what.startsWith('boundary') ? 'edge' : 'ring', margin = m.ratio - m.need;
      if (margin < worst[k][0]) worst[k] = [margin, `${m.ratio.toFixed(2)}:1 in ${palette} ${theme} ${register} (${m.what})`];
    }
  }
  check(`AA text: the lowest label contrast in 4 palettes x 2 themes x 3 registers is ${worst.text[1]}, 4.5:1 needed`, worst.text[0] >= 0);
  check(`AA non-text: the lowest button boundary against the dock's paper is ${worst.edge[1]}, 3:1 needed`, worst.edge[0] >= 0);
  check(`AA non-text: the lowest focus ring against the dock's paper is ${worst.ring[1]}, 3:1 needed`, worst.ring[0] >= 0);
  check('no console or page errors across the grid', !errors.length, errors.join(' | '));
  await ctx.close();
}

// ── 9. motion: nothing runs on its own; a press answers, and under reduced motion does not move ──
for (const [register, reduced] of [['quiet', false], ['playful', false], ['playful', true], ['warm', true]]) {
  const { ctx, page } = await openPage({ query: `?register=${register}`, reduced });
  const s = await page.evaluate(() => {
    const d = document.querySelector('sg-thumb-dock'), b = d.querySelector('button'), ds = getComputedStyle(d), bs = getComputedStyle(b);
    return { running: document.getAnimations().length, hostTransition: ds.transitionDuration, hostAnimation: ds.animationName, btnAnimation: bs.animationName };
  });
  const box = await page.locator('sg-thumb-dock button').first().boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await frames(page, 2);
  const press = await page.evaluate(() => { const b = document.querySelector('sg-thumb-dock button'), c = getComputedStyle(b); return { translate: c.translate, scale: c.scale, transition: c.transitionDuration, active: b.matches(':active') }; });
  await page.mouse.up();
  const moved = press.translate !== 'none' || press.scale !== 'none';
  check(`${register}${reduced ? ' with reduced motion' : ''}: nothing runs on its own (${s.running} animations, host transition ${s.hostTransition}, animation ${s.hostAnimation}); pressed it is ${press.active ? 'active' : 'NOT active'}, translate ${press.translate}, scale ${press.scale}, no transition on press-in (${press.transition})${reduced ? ' and it does not move' : ''}`,
    s.running === 0 && /^0s(, 0s)*$/.test(s.hostTransition) && s.hostAnimation === 'none' && s.btnAnimation === 'none' && press.active && /^0s(, 0s)*$/.test(press.transition) && (reduced ? !moved : true), JSON.stringify({ s, press }));
  if (!reduced) check(`${register}: the press answers with its register's own movement (translate ${press.translate}, scale ${press.scale})`, register === 'quiet' ? press.translate !== 'none' : press.scale !== 'none');
  await ctx.close();
}
{
  const { ctx, page } = await openPage({ query: '?register=warm' });
  await page.focus('#who');
  await tabWalk(page, 1, e => e.textContent);
  const ring = await page.evaluate(() => { const c = getComputedStyle(document.activeElement); return { name: document.activeElement.textContent.trim(), style: c.outlineStyle, width: parseFloat(c.outlineWidth), offset: c.outlineOffset }; });
  check(`Tab onto "${ring.name}": the focus ring shows (outline ${ring.style}, ${ring.width} px, offset ${ring.offset})`, ring.style !== 'none' && ring.width >= 2 && ring.name === 'Request these dates');
  await ctx.close();
}

// ── 10. 200% text at 390 px: it wraps, the reserved height follows, nothing sideways ──
{
  const { ctx, page } = await openPage();
  const before = await geom(page);
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  await frames(page, 4);
  await page.waitForFunction(() => { const d = document.querySelector('sg-thumb-dock'), s = document.querySelector('.sg-td-spacer'); return s && Math.abs(parseFloat(s.style.blockSize) - Math.ceil(d.getBoundingClientRect().height)) < 0.5; }, null, { timeout: 4000 }).catch(() => {});
  await toEnd(page);
  const g = await geom(page);
  const wide = await sidewaysScroll(page, 390);
  check(`390 at 200% text: the dock grew from ${f1(before.dock.height)} to ${f1(g.dock.height)} px, the spacer followed (${g.spacer} px), the last paragraph still ends ${f1(g.dock.top - g.last.bottom)} px above the dock, nothing scrolls sideways and nothing is clipped to hide it`,
    g.dock.height > before.dock.height && g.spacer >= Math.ceil(g.dock.height) - 0.5 && g.dock.top - g.last.bottom >= 0 && wide.overflow === 0 && !wide.clipped, JSON.stringify({ g: g.dock, wide }));
  const v = await axe(page);
  check('axe, 390 at 200% text, docked: 0 violations', !v.length, v.join('; '));
  await ctx.close();
}
{
  const { ctx, page } = await openPage({ query: '?register=playful&theme=dark&palette=azulejo' });
  const v = await axe(page);
  check('axe, 390 docked, playful dark azulejo: 0 violations', !v.length, v.join('; '));
  const shot = process.env.SG_SHOT_DIR;
  if (shot) { await toEnd(page); await page.screenshot({ path: `${shot}/thumb-dock-playful-dark-390-end.png` }); }
  await ctx.close();
}

await h.done({ expectRed: !!BREAK });
