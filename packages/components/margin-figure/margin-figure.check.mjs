// Browser checks for <sg-margin-figure>. Run by hand or with `npm run check`:
//
//   node packages/components/margin-figure/margin-figure.check.mjs
//   node packages/components/margin-figure/margin-figure.check.mjs --break=slot|box|absent   (a planted fault; the named clauses must go red)
//
// What it proves in a real page, in numbers from getBoundingClientRect and from pixels:
//  - 1440 px: the figure stands in the margin, level with the top of the block it names, one gap clear of it, and does not
//    touch the text column; taking it out of the page moves no text (it is out of the flow);
//  - 390 px: it is a strip in the flow, above and below by measured gaps, overlapping nothing, nothing sideways;
//  - `absent`: the element's box is 0 x 0 and the next block's top is where it is with no element at all (and a control:
//    forced to show, the same measure reads a box and a shifted block, so the instrument can fail);
//  - a second instance renders nothing, the console says so exactly once, and the first stays;
//  - decorative by default (aria-hidden, no image in the accessibility tree), an image with its name when `alt` is given;
//  - no blend mode anywhere, and a real alpha channel: on dark paper the artwork's empty corner is the paper (pixels), inside
//    a sticky ancestor too (control: a white box behind the image reads as not paper);
//  - AA text contrast in 4 palettes x 2 themes x 3 registers; no motion; nothing focusable inside;
//  - with scripts off the line is still on the page as a strip and axe is clean; axe clean at 1440, at 390 and at 200% text.

import sharp from 'sharp';
import { harness, settle } from '../../../tools/lib/component-check.mjs';
import { sidewaysScroll } from '../../../tools/lib/overflow.mjs';
import { DEFAULTS } from './margin-figure.core.js';

const BREAK = (process.argv.find(a => a.startsWith('--break=')) ?? '').slice(8);
const h = await harness();
const { check, open, openHtml, axe, axeNoJs } = h;
const DEMO = '/packages/components/margin-figure/demo.html';
const palettes = ['susegad', 'casa', 'azulejo', 'haldi'], themes = ['light', 'dark'], registers = ['quiet', 'warm', 'playful'];
const f1 = n => Math.round(n * 10) / 10;

// the planted faults, applied by serving a changed file or adding a rule
const plant = async ctx => {
  if (BREAK === 'slot') await ctx.route('**/margin-figure.core.js', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace('if (slot.holder === null || slot.holder === self)', 'if (true)') }); });
};
const plantStyle = async page => {
  if (BREAK === 'box') await page.addStyleTag({ content: 'sg-margin-figure .sg-mf-img { background: #fff !important; }' });
  if (BREAK === 'absent') await page.addStyleTag({ content: 'sg-margin-figure[absent] { display: flex !important; }' });
};
const load = async (path, opts) => {
  const o = await open(path, { ...opts, errors: opts?.errors ?? [] });
  await plantStyle(o.page);
  return o;
};
const ready = (page, register) => page.waitForFunction(r => { const f = document.getElementById('teapot'); return f && f.dataset.skin === r && f.dataset.ready !== undefined; }, register);
const rect = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { top: r.top + scrollY, bottom: r.bottom + scrollY, left: r.left, right: r.right, width: r.width, height: r.height, display: getComputedStyle(e).display, position: getComputedStyle(e).position }; }, sel);
const pixels = async (page, clip) => {
  const { data, info } = await sharp(await page.screenshot({ clip })).raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, ch: info.channels };
};
const px = (p, x, y) => { const i = (y * p.w + x) * p.ch; return [p.data[i], p.data[i + 1], p.data[i + 2]]; };
const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);

// ── in-page contrast measure (AA: 4.5:1 for text) ──
const measure = () => {
  const px = c => { const k = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); k.clearRect(0, 0, 1, 1); k.fillStyle = c; k.fillRect(0, 0, 1, 1); const [r, g, b, a] = k.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const over = (top, under) => top.slice(0, 3).map((v, i) => v * top[3] + under[i] * (1 - top[3]));
  const ground = el => { const layers = []; let n = el; while (n && n.nodeType === 1) { const c = px(getComputedStyle(n).backgroundColor); if (c[3] > 0) layers.push(c); if (c[3] === 1) break; n = n.parentElement; } let base = [255, 255, 255]; for (const l of layers.reverse()) base = over(l, base); return base; };
  const out = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t; (t = walker.nextNode());) {
    const el = t.parentElement;
    if (!el || !t.textContent.trim() || !el.closest('sg-margin-figure') || el.getClientRects().length === 0) continue;
    const cs = getComputedStyle(el), fg = px(cs.color), bg = ground(el);
    out.push({ text: t.textContent.trim().slice(0, 30), ratio: ratio(over(fg, bg), bg), size: parseFloat(cs.fontSize) });
  }
  return out;
};
const grid = async page => {
  let worst = Infinity, at = '';
  for (const palette of palettes) for (const theme of themes) for (const register of registers) {
    await page.evaluate(([p, t, r]) => { const d = document.documentElement; d.dataset.palette = p; d.dataset.theme = t; d.dataset.register = r; }, [palette, theme, register]);
    await page.waitForFunction(r => document.getElementById('teapot').dataset.skin === r, register);
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    const rows = await page.evaluate(measure);
    if (!rows.length) return { worst: 0, at: 'no text measured' };
    for (const r of rows) if (r.ratio < worst) { worst = r.ratio; at = `${palette} ${theme} ${register}: "${r.text}"`; }
  }
  return { worst, at };
};

// ── 1. 1440 px, quiet, light: the margin ──
{
  const { ctx, page, errors } = await load(`${DEMO}?register=quiet&theme=light`, { width: 1440, height: 1000 });
  await ready(page, 'quiet');
  await settle(page);
  const fig = await rect(page, '#teapot'), blk = await rect(page, '#opening');
  const col = await page.evaluate(() => [...document.querySelectorAll('main > :not(sg-margin-figure)')].map(n => n.getBoundingClientRect().left));
  const gap = blk.left - fig.right;
  check(`1440 quiet light: the figure stands in the margin (position ${fig.position}); its box is ${f1(fig.width)} x ${f1(fig.height)}, the block's is ${f1(blk.width)} x ${f1(blk.height)}; the horizontal gap is ${f1(gap)} px (the contract is ${DEFAULTS.gap})`,
    fig.position === 'absolute' && Math.abs(gap - DEFAULTS.gap) <= 1 && fig.right <= blk.left && fig.width <= DEFAULTS.column + 0.5, JSON.stringify({ fig, blk }));
  check(`1440: it is level with the top of the block it names (figure top ${f1(fig.top)}, block top ${f1(blk.top)})`, Math.abs(fig.top - blk.top) <= 1);
  check(`1440: it does not overlap the text column at all (the figure's right edge is ${f1(fig.right)}, the column starts at ${f1(Math.min(...col))})`, fig.right <= Math.min(...col) && fig.left >= DEFAULTS.edge);
  const second = await rect(page, '#second-para');
  const lead = await page.evaluate(() => document.getElementById('teapot').placement);
  await page.evaluate(() => document.getElementById('teapot').remove());
  const second2 = await rect(page, '#second-para');
  check(`1440: the figure is out of the flow, so the text below does not move when it goes (top ${f1(second.top)} with it, ${f1(second2.top)} without)`, lead === 'left' && Math.abs(second.top - second2.top) < 0.5);
  check('no console or page errors at 1440', !errors.length, errors.join(' | '));
  await ctx.close();
}

// ── 2. 390 px, quiet, light: the strip ──
{
  const { ctx, page } = await load(`${DEMO}?register=quiet&theme=light`, { width: 390, height: 900, touch: true });
  await ready(page, 'quiet');
  const r = await page.evaluate(() => {
    const fig = document.getElementById('teapot'), rects = e => { const b = e.getBoundingClientRect(); return { top: b.top + scrollY, bottom: b.bottom + scrollY, left: b.left, right: b.right }; };
    const f = rects(fig), prev = rects(fig.previousElementSibling), next = rects(fig.nextElementSibling);
    const hit = [...document.querySelectorAll('main > *, main > * *')].filter(n => !fig.contains(n) && n !== fig && !n.contains(fig) && n.getClientRects().length).filter(n => { const b = rects(n); return b.left < f.right && b.right > f.left && b.top < f.bottom && b.bottom > f.top; }).map(n => n.tagName + '#' + n.id);
    return { f, above: f.top - prev.bottom, below: next.top - f.bottom, hit, state: fig.placement, position: getComputedStyle(fig).position, within: f.left >= 0 && f.right <= innerWidth };
  });
  check(`390 quiet light: a strip in the flow (${r.state}, position ${r.position}); ${f1(r.above)} px below the block above it and ${f1(r.below)} px above the block below; overlaps ${r.hit.length ? r.hit.join(',') : 'nothing'}`,
    r.state === 'strip' && r.position === 'static' && r.above >= 0 && r.below >= 0 && !r.hit.length && r.within, JSON.stringify(r));
  const wide = await sidewaysScroll(page, 390);
  check('390: nothing scrolls sideways, and nothing is clipped to hide it', wide.overflow === 0 && !wide.clipped, JSON.stringify(wide));
  const v = await axe(page);
  check('axe, 390 px, quiet light: 0 violations', !v.length, v.join('; '));
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const z = await sidewaysScroll(page, 390), zo = await page.evaluate(() => { const f = document.getElementById('teapot').getBoundingClientRect(), n = document.getElementById('teapot').nextElementSibling.getBoundingClientRect(); return n.top >= f.bottom; });
  check('390 at 200% text: nothing scrolls sideways and the strip still clears the block below', z.overflow === 0 && !z.clipped && zo, JSON.stringify(z));
  const zv = await axe(page);
  check('axe, 390 px at 200% text: 0 violations', !zv.length, zv.join('; '));
  await ctx.close();
}

// ── 3. absent: no box at all, and the next block where it would be without the element ──
{
  const { ctx, page } = await load(`${DEMO}?register=quiet`, { width: 1440, height: 1000 });
  await ready(page, 'quiet');
  const g = await rect(page, '#gone');
  const withEl = await rect(page, '#after-absent');
  const vis = await page.evaluate(() => { const e = document.getElementById('gone'); return { text: e.innerText, imgs: e.querySelectorAll('img').length, boxes: e.getClientRects().length, state: e.placement }; });
  const tree = await page.locator('main').ariaSnapshot();
  await page.evaluate(() => document.getElementById('gone').remove());
  const without = await rect(page, '#after-absent');
  check(`absent: the element's box is ${g.width} x ${g.height} (display ${g.display}, ${vis.boxes} boxes), its picture is not built (${vis.imgs}), and the next block's top is ${f1(withEl.top)} with the element and ${f1(without.top)} with none at all`,
    g.width === 0 && g.height === 0 && vis.boxes === 0 && vis.imgs === 0 && !/never shown/.test(tree) && Math.abs(withEl.top - without.top) < 0.01, JSON.stringify({ g, vis }));
  await ctx.close();
  // the control: the same measure, with the element forced to show, must read a box and a shifted block
  const c = await load(`${DEMO}?register=quiet`, { width: 1440, height: 1000 });
  await ready(c.page, 'quiet');
  await c.page.addStyleTag({ content: '#gone { display: flex !important; }' });
  const cg = await rect(c.page, '#gone'), cw = await rect(c.page, '#after-absent');
  await c.page.evaluate(() => document.getElementById('gone').remove());
  const cwo = await rect(c.page, '#after-absent');
  check(`control: the same absent element forced to show measures ${f1(cg.width)} x ${f1(cg.height)} and moves the next block by ${f1(cw.top - cwo.top)} px, so the measure can fail`, cg.height > 0 && cw.top - cwo.top > 1, JSON.stringify({ cg, cw, cwo }));
  await c.ctx.close();
}

// ── 4. the second instance: nothing, one warning, the first stays ──
{
  const ctx = await h.context({ viewport: { width: 1440, height: 1000 } });
  await plant(ctx);
  const page = await ctx.newPage();
  const warns = [];
  page.on('console', m => { if (m.type() === 'warning') warns.push(m.text()); });
  await page.goto(`${h.server.url}${DEMO}?register=quiet`);
  await page.waitForFunction(() => window.__ready === true);
  await ready(page, 'quiet');
  const s = await page.evaluate(() => {
    const a = document.getElementById('teapot'), b = document.getElementById('second'), r = b.getBoundingClientRect();
    return { first: a.placement, firstImg: a.querySelectorAll('img').length, second: b.placement, box: [r.width, r.height], display: getComputedStyle(b).display, imgs: b.querySelectorAll('img').length, text: b.innerText, last: document.getElementById('last').getBoundingClientRect().top + scrollY };
  });
  const tree2 = await page.locator('main').ariaSnapshot();
  // re-sync the refused one (an attribute change) and the warning must not repeat
  await page.evaluate(() => document.getElementById('second').setAttribute('alt', 'A cup again'));
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const mine = warns.filter(w => w.includes('sg-margin-figure'));
  check(`second instance: it renders nothing (state ${s.second}, box ${s.box.join(' x ')}, display ${s.display}, ${s.imgs} images), the first stays (state ${s.first}, ${s.firstImg} image)`, s.second === 'refused' && s.box[0] === 0 && s.box[1] === 0 && s.display === 'none' && s.imgs === 0 && !/second figure|A cup/i.test(tree2) && s.first === 'left' && s.firstImg === 1, JSON.stringify(s));
  check(`second instance: the console says so exactly once (${mine.length} warning${mine.length === 1 ? '' : 's'}: "${mine[0] ?? ''}")`, mine.length === 1 && /holds one/.test(mine[0]), JSON.stringify(warns));
  await ctx.close();
}

// ── 5. decorative by default, named when alt is given; no blend, real alpha channel ──
{
  const { ctx, page } = await load(`${DEMO}?register=playful&theme=dark`, { width: 1440, height: 1000 });
  await ready(page, 'playful');
  await settle(page);
  const snap = await page.locator('#teapot').ariaSnapshot();
  const dec = await page.evaluate(() => { const i = document.querySelector('#teapot img'); return { alt: i.getAttribute('alt'), hidden: i.getAttribute('aria-hidden') }; });
  check(`decorative by default: the image has alt="${dec.alt}" and aria-hidden="${dec.hidden}", and the accessibility tree holds the line only (${JSON.stringify(snap.replace(/\s+/g, ' ').trim())})`, dec.alt === '' && dec.hidden === 'true' && !/\bimg\b/.test(snap) && /Tea is always on/.test(snap));
  const blend = await page.evaluate(() => [...document.querySelectorAll('sg-margin-figure, sg-margin-figure *')].filter(n => getComputedStyle(n).mixBlendMode !== 'normal').map(n => n.tagName));
  const anim = await page.evaluate(() => ({ n: document.getAnimations().length, tr: [...document.querySelectorAll('sg-margin-figure, sg-margin-figure *')].filter(n => { const c = getComputedStyle(n); return c.transitionDuration.split(',').some(d => parseFloat(d) > 0) || c.animationName !== 'none'; }).length, focus: document.querySelectorAll('sg-margin-figure a, sg-margin-figure button, sg-margin-figure input, sg-margin-figure [tabindex]').length }));
  check(`no blend mode anywhere in the figure (${blend.length} elements off normal), no animation or transition (${anim.n} running, ${anim.tr} declared), nothing focusable inside (${anim.focus})`, !blend.length && anim.n === 0 && anim.tr === 0 && anim.focus === 0);
  // alpha channel: the artwork's empty corner is the paper behind it (pixels), the artwork itself is not
  const fig = await page.evaluate(() => { const r = document.querySelector('#teapot img').getBoundingClientRect(); return { x: r.left, y: r.top + scrollY, w: r.width, h: r.height, rot: getComputedStyle(document.querySelector('#teapot img')).rotate, bg: getComputedStyle(document.body).backgroundColor }; });
  const clip = { x: Math.max(0, Math.floor(fig.x) - 40), y: Math.floor(fig.y), width: Math.ceil(fig.w) + 40, height: Math.ceil(fig.h) };
  const p = await pixels(page, clip);
  const paper = px(p, 2, 8), corner = px(p, 40 + 8, 8), body = px(p, 40 + Math.floor(fig.w / 2), Math.floor(fig.h / 2));
  check(`playful dark 1440: the drawing is hung at ${fig.rot}; its empty corner reads rgb(${corner}) against the paper's rgb(${paper}) (page background ${fig.bg}), while the teapot's body reads rgb(${body}): the dark paper shows through`, dist(corner, paper) <= 6 && dist(body, paper) > 120, JSON.stringify({ corner, paper, body }));
  const shot = process.env.SG_SHOT_DIR;
  if (shot) await page.screenshot({ path: `${shot}/margin-figure-playful-dark-1440.png` });
  await ctx.close();

  // the same, inside a sticky ancestor (the specimen's finding): the corner is still the paper
  const html = `<!doctype html><html lang="en-GB" data-theme="dark" data-register="playful"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Sticky</title>
<script src="/tools/harness/demo.js"></script><link rel="stylesheet" href="/packages/components/margin-figure/margin-figure.css">
<style>body{margin:0;background:var(--sg-surface);color:var(--sg-text);font:var(--sg-step-0)/1.5 var(--sg-font-body)} main{max-width:40rem;margin:0 auto;padding:2rem 16px} .rail{position:sticky;top:0}</style></head>
<body><main><div class="rail"><p id="b">A block inside a sticky rail, with a figure standing beside it in the margin.</p>
<sg-margin-figure id="teapot" for="b" src="/packages/components/margin-figure/fixtures/teapot.svg"><span slot="line">Tea is always on.</span></sg-margin-figure></div><p>More below.</p></main>
<script type="module">import '/packages/components/margin-figure/margin-figure.js'; await customElements.whenDefined('sg-margin-figure'); await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); window.__done = true;</script></body></html>`;
  const st = await openHtml('mf-sticky', html, { width: 1440, height: 800 });
  await plantStyle(st.page);
  await st.page.waitForFunction(() => window.__done === true && document.getElementById('teapot').dataset.skin === 'playful');
  const sf = await st.page.evaluate(() => { const r = document.querySelector('#teapot img').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, state: document.getElementById('teapot').placement, cb: getComputedStyle(document.querySelector('.rail')).position }; });
  const sp = await pixels(st.page, { x: Math.max(0, Math.floor(sf.x) - 40), y: Math.floor(sf.y), width: Math.ceil(sf.w) + 40, height: Math.ceil(sf.h) });
  const sPaper = px(sp, 2, 8), sCorner = px(sp, 40 + 8, 8), sBody = px(sp, 40 + Math.floor(sf.w / 2), Math.floor(sf.h / 2));
  check(`inside a sticky ancestor (${sf.cb}), standing in the margin (${sf.state}): the artwork's empty corner reads rgb(${sCorner}), the paper rgb(${sPaper}); the body of the drawing rgb(${sBody}) (no white box)`, sf.state === 'left' && dist(sCorner, sPaper) <= 6 && dist(sBody, sPaper) > 120, JSON.stringify({ sCorner, sPaper, sBody }));
  await st.ctx.close();

  // a named image
  const named = await openHtml('mf-named', `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>Named</title><link rel="stylesheet" href="/packages/components/margin-figure/margin-figure.css"><script src="/tools/harness/demo.js"></script></head><body><main><p id="b">Block.</p><sg-margin-figure for="b" src="/packages/components/margin-figure/fixtures/teapot.svg" alt="A teapot"><span slot="line">Tea.</span></sg-margin-figure></main><script type="module">import '/packages/components/margin-figure/margin-figure.js'; await customElements.whenDefined('sg-margin-figure'); window.__done = true;</script></body></html>`, { width: 1000, height: 600 });
  await named.page.waitForFunction(() => window.__done === true && document.querySelector('sg-margin-figure img'));
  const ns = await named.page.locator('sg-margin-figure').ariaSnapshot();
  const nh = await named.page.evaluate(() => document.querySelector('sg-margin-figure img').hasAttribute('aria-hidden'));
  check(`with alt="A teapot" it is an image with that name in the accessibility tree (${JSON.stringify(ns.replace(/\s+/g, ' ').trim())}) and is not hidden`, /img "A teapot"/.test(ns) && !nh);
  await named.ctx.close();
}

// ── 6. contrast (AA), no script, axe ──
{
  const { ctx, page, errors } = await load(`${DEMO}?palette=susegad`, { width: 1440, height: 1000 });
  await ready(page, 'warm');
  const v = await axe(page);
  check('axe, 1440, default skin: 0 violations (the page has no open states: the figure only stands in the margin, so there is nothing else to open)', !v.length, v.join('; '));
  const res = await grid(page);
  check(`AA: the lowest text contrast in 4 palettes x 2 themes x 3 registers is ${res.worst.toFixed(2)}:1 (4.5:1 needed)  [${res.at}]`, res.worst >= 4.5);
  check('no console or page errors across the grid', !errors.length, errors.join(' | '));
  await ctx.close();
}
{
  const { ctx, page } = await open(`${DEMO}?register=quiet`, { width: 1440, height: 900, js: false });
  await page.waitForLoadState('load');
  const s = await page.evaluate(() => {
    const f = document.getElementById('teapot'), line = f.querySelector('[slot="line"]'), r = line.getBoundingClientRect(), b = document.getElementById('opening').getBoundingClientRect();
    const g = document.getElementById('gone'), second = document.getElementById('second');
    return { text: line.textContent.trim(), shown: r.width > 0 && r.height > 0, below: r.top >= b.bottom, inside: r.left >= 0 && r.right <= innerWidth, goneDisplay: getComputedStyle(g).display, goneBox: g.getClientRects().length, secondDisplay: getComputedStyle(second).display, position: getComputedStyle(f).position };
  });
  check(`scripts off: the line is on the page as a strip in the flow ("${s.text}", position ${s.position}, below its block: ${s.below}), the absent one has no box (display ${s.goneDisplay}), and the second one is hidden by CSS (display ${s.secondDisplay})`, s.text === 'Tea is always on.' && s.shown && s.below && s.inside && s.position === 'static' && s.goneBox === 0 && s.secondDisplay === 'none', JSON.stringify(s));
  await ctx.close();
}
check('axe without JavaScript: 0 violations', !(await axeNoJs(DEMO)).length);

await h.done({ expectRed: !!BREAK });
