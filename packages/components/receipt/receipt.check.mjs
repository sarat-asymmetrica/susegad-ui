// Browser checks for <sg-receipt>. Run by hand or with `npm run check`:
//
//   node packages/components/receipt/receipt.check.mjs
//   SG_ENGINE=webkit node packages/components/receipt/receipt.check.mjs
//   node packages/components/receipt/receipt.check.mjs --break=kindcolour|sign|order|zone|tabular|scroll|contrast|nojs
//     (a planted fault; the clause named after it must go red, and the run exits 0 when it does)
//
// What it proves in a real page (each clause was run against its planted fault first):
//  - one set of colours: a "granted" line and a "used" line have the same computed colour, ground, border, weight and decoration on
//    every part, and the same painted ink (control: --break=kindcolour colours one kind);
//  - no sign in front of an amount (--break=sign);
//  - reading order: the document order of date, kind, figure, unit and note is also the order on the page, wide and stacked
//    (--break=order); the accessibility tree is the balance as a sentence and then a list of dated lines;
//  - figures: tabular in the figure column (every digit the same width), the figures share one right edge (--break=tabular);
//  - a time is written with its zone and reads the same in another browser zone (--break=zone);
//  - 200% text and the text-spacing overrides at 390 and 1440: nothing scrolls sideways and no two parts overlap (--break=scroll);
//  - a paper object: no radius, shadow, filter, transition or animation in any register, reduced motion included;
//  - AA on paper and on dark in 4 palettes x 2 themes x 3 registers on the painted colours, the rules 3:1 (--break=contrast);
//  - JavaScript off: the page reads the same (--break=nojs serves a page whose receipts are empty until scripts run);
//  - axe closed, dark playful at 390 px, and with JavaScript off (the piece has no open state: nothing opens);
//  - the element: `data` writes the server's markup, a refused receipt writes nothing and says why.

import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { harness, settle } from '../../../tools/lib/component-check.mjs';
import { sidewaysScroll } from '../../../tools/lib/overflow.mjs';
import { contrastReport, ratio as contrastRatio } from '../../../tools/lib/contrast.mjs';
import { receiptMarkup, receiptModel } from './receipt.core.js';

const BREAK = (process.argv.find(a => a.startsWith('--break=')) ?? '').slice(8);
const h = await harness();
const { check, axe, axeNoJs } = h;
const DEMO = '/packages/components/receipt/demo.html';
const SHOTS = fileURLToPath(new URL('../../../.shots/receipt/', import.meta.url));
mkdirSync(SHOTS, { recursive: true });
const fixtures = JSON.parse(readFileSync(fileURLToPath(new URL('./fixtures/receipts.json', import.meta.url)), 'utf8'));
const palettes = ['susegad', 'casa', 'azulejo', 'haldi'], themes = ['light', 'dark'], registers = ['quiet', 'warm', 'playful'];
const wait = (page, ms = 120) => page.evaluate(t => new Promise(r => setTimeout(r, t)), ms);

// the planted faults, served in place of the file: each one breaks one headline clause. Each needle is a literal in the file it patches.
const CORE = /\/receipt\.core\.js$/, CSS = /\/receipt\.css$/, PAGE = /\/receipt\/demo\.html$/;
const BREAKS = {
  kindcolour: [CSS, s => s.replace('sg-receipt .sg-rc-kind { grid-column: 2;', 'sg-receipt li[data-kind="used"] .sg-rc-n { color: #b3261e; } sg-receipt .sg-rc-kind { grid-column: 2;')],
  sign: [CORE, s => s.replace('<span class="sg-rc-n">${esc(e.n)}</span>', '<span class="sg-rc-n">${e.slug === \'used\' ? \'-\' : \'+\'}${esc(e.n)}</span>')],
  order: [CSS, s => s.replace('sg-receipt .sg-rc-kind { grid-column: 2;', 'sg-receipt .sg-rc-kind { grid-column: 4; grid-row: 1;')],
  zone: [CORE, s => s.replace("return off === 0 ? 'UTC' : `UTC${off < 0 ? '-' : '+'}${pad(Math.floor(a / 60))}:${pad(a % 60)}`;", "return '';")],
  tabular: [CSS, s => s.replace('sg-receipt .sg-rc-n { grid-column: 3; text-align: end; padding-inline-end: 0.2em; font-variant-numeric: tabular-nums lining-nums; }', 'sg-receipt .sg-rc-n { grid-column: 3; text-align: end; padding-inline-end: 0.2em; font-variant-numeric: proportional-nums lining-nums; }')],
  scroll: [CSS, s => s.replace('max-content max-content max-content max-content minmax(0, 1fr);', 'max-content max-content max-content max-content minmax(0, 1fr); min-inline-size: 900px;')],
  contrast: [CSS, s => s.replace('--rc-soft: var(--sg-text-soft);', '--rc-soft: var(--sg-surface-sunk);')],
  nojs: [PAGE, s => s.replace(/<!--rc:(\w+)-->[\s\S]*?<!--\/rc:\1-->/g, '')],
};
if (BREAK && !BREAKS[BREAK]) { console.error(`unknown --break mode "${BREAK}"`); process.exit(2); }
let broke = false;
async function plant(ctx) {
  if (!BREAK) return;
  const [file, patch] = BREAKS[BREAK];
  await ctx.route(u => file.test(u.pathname), async route => {
    const res = await route.fetch();
    const body = await res.text(), patched = patch(body);
    if (patched === body) { console.error(`break "${BREAK}": the text to break is not in ${file} any more`); process.exit(2); }
    broke = true;
    await route.fulfill({ response: res, body: patched });
  });
}
async function load(opts = {}, query = 'register=quiet&theme=light&palette=susegad') {
  const ctx = await h.context({
    viewport: { width: opts.width ?? 1440, height: opts.height ?? 1000 }, hasTouch: !!opts.touch, isMobile: !!opts.touch,
    reducedMotion: opts.reduced ? 'reduce' : 'no-preference', javaScriptEnabled: opts.js ?? true,
    ...(opts.timezoneId ? { timezoneId: opts.timezoneId } : {}),
  });
  if (BREAK !== 'nojs' || opts.js === false) await plant(ctx);
  const errors = [];
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${h.server.url}${DEMO}?${query}`);
  await page.waitForLoadState('load');
  if (opts.js !== false) await page.waitForFunction(() => document.querySelector('#live')?.dataset.skin !== undefined && document.querySelector('#live li'), null, { timeout: 8000 }).catch(() => errors.push('never skinned'));
  await ready(page);
  return { ctx, page, errors };
}
const ready = page => page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.fonts].map(f => f.load().catch(() => 0))); await document.fonts.ready; });

/** The parts of every line, in document order, with where each one is. Runs in the page. */
const lines = sel => {
  const host = document.querySelector(sel);
  return [...host.querySelectorAll('li')].map(li => ({
    kind: li.dataset.kind,
    parts: [...li.children].map(c => { const b = c.getBoundingClientRect(); return { cls: c.className, text: c.textContent, x: b.left, y: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; }),
    box: (() => { const b = li.getBoundingClientRect(); return { x: b.left, y: b.top, r: b.right, b: b.bottom }; })(),
  }));
};
/** Is the order on the page (top, then left) the document order? */
const sameOrder = parts => {
  const seen = parts.map((p, i) => ({ i, y: Math.round(p.y), x: p.x }));
  const painted = [...seen].sort((a, b) => (Math.abs(a.y - b.y) > 2 ? a.y - b.y : a.x - b.x)).map(p => p.i);
  return painted.every((v, k) => v === k);
};

// ── 1. quiet, light, 1440 px: the list, its order and its figures ──
let wide;
{
  const { ctx, page, errors } = await load();
  await settle(page);
  const L = await page.evaluate(lines, '#credits');
  wide = L;
  const order = L.every(l => sameOrder(l.parts));
  check(`quiet 1440: ${L.length} lines, each reads date, kind, figure, unit, note left to right in document order (first line x ${L[0].parts.map(p => Math.round(p.x)).join(', ')})`, L.length === 5 && L[0].parts.length === 5 && order, JSON.stringify(L[0].parts.map(p => [p.cls, Math.round(p.x), Math.round(p.y)])));
  const rows = L.every((l, i) => i === 0 || l.box.y >= L[i - 1].box.b - 0.5);
  const dates = await page.evaluate(() => [...document.querySelectorAll('#credits time')].map(t => t.getAttribute('datetime')));
  check(`the lines run down the page in the order given (datetimes ${dates.join(', ')}) and do not overlap`, rows && dates.join() === '2026-11-09,2026-11-08,2026-11-07,2026-11-03,2026-09-14', JSON.stringify(dates));
  // figures: one right edge, and every digit the same width
  const right = L.map(l => Math.round(l.parts.find(p => p.cls === 'sg-rc-n').r * 10) / 10);
  check(`the figures share one right edge across ${L.length} lines (${[...new Set(right)].join(', ')})`, new Set(right).size === 1, right.join(','));
  const digits = await page.evaluate(() => {
    const li = document.querySelector('#credits li'), out = {};
    for (const d of ['1', '8']) {
      const s = document.createElement('span'); s.className = 'sg-rc-n'; s.textContent = d.repeat(6); s.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;padding:0;grid-column:auto';
      li.appendChild(s); out[d] = s.getBoundingClientRect().width; out.family = getComputedStyle(s).fontFamily.split(',')[0]; s.remove();
    }
    return out;
  });
  check(`figures are tabular in ${digits.family}: six 1s are ${digits['1'].toFixed(2)} px wide and six 8s ${digits['8'].toFixed(2)} px`, Math.abs(digits['1'] - digits['8']) < 0.05, JSON.stringify(digits));
  const bal = await page.evaluate(() => { const f = document.querySelector('#credits .sg-rc-figure'); return { face: getComputedStyle(f).fontFamily.split(',')[0], text: f.parentElement.textContent }; });
  console.log(`the balance figure is one number in ${bal.face} (no tabular figures in Castoro, and one figure needs none): "${bal.text}"`);
  check(`the balance displays the label and figure: "${bal.text}"`, bal.text === 'Balance: 186 credits', bal.text);
  await page.locator('#credits').screenshot({ path: `${SHOTS}quiet-1440-light.png` });
  await page.locator('#deletion').screenshot({ path: `${SHOTS}quiet-1440-single.png` });
  check('no console or page errors at 1440 px', !errors.length, errors.join(' | '));
  await ctx.close();
}

// ── 2. one set of colours for a granted line and a used line ──
{
  const { ctx, page } = await load();
  await settle(page);
  const got = await page.evaluate(() => {
    const props = ['color', 'backgroundColor', 'borderTopColor', 'borderBottomColor', 'borderLeftColor', 'borderRightColor', 'fontWeight', 'fontStyle', 'textDecorationLine', 'opacity', 'fontFamily', 'fontVariantNumeric'];
    const read = li => [li, ...li.querySelectorAll('*')].map(n => { const cs = getComputedStyle(n); return `${n.className || 'li'}: ${props.map(p => cs[p]).join(' | ')}`; });
    const find = k => document.querySelector(`#credits li[data-kind="${k}"]`);
    return { granted: read(find('granted')), used: read(find('used')), bought: read(find('bought')), generated: [...document.querySelectorAll('#credits *')].map(n => getComputedStyle(n, '::before').content + getComputedStyle(n, '::after').content).filter(c => c !== 'nonenone') };
  });
  const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  const diff = (a, b) => a.map((x, i) => (x === b[i] ? null : `${x}  vs  ${b[i]}`)).filter(Boolean)[0];
  check(`a granted line and a used line have one set of colours: ${got.granted.length} parts each, computed colour, ground, borders, weight and decoration equal`, same(got.granted, got.used) && same(got.granted, got.bought), diff(got.granted, got.used) ?? diff(got.granted, got.bought));
  const ink = async kind => {
    const li = page.locator(`#credits li[data-kind="${kind}"]`);
    const out = [];
    for (const cls of ['sg-rc-kind', 'sg-rc-n']) {
      const png = await li.first().locator(`.${cls}`).screenshot();
      const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      let best = [255, 255, 255], lum = 9e9;
      for (let i = 0; i < data.length; i += 3) { const l = data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11; if (l < lum) { lum = l; best = [data[i], data[i + 1], data[i + 2]]; } }
      out.push(best);
    }
    return out;
  };
  const a = await ink('granted'), b = await ink('used');
  const close = (x, y) => Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 40;
  check(`the painted ink of the kind word and the figure is the same on a granted line (${a.map(c => c.join(',')).join(' / ')}) and a used line (${b.map(c => c.join(',')).join(' / ')})`, close(a[0], b[0]) && close(a[1], b[1]), JSON.stringify([a, b]));
  const signs = await page.evaluate(() => [...document.querySelectorAll('#credits .sg-rc-n, #bakery .sg-rc-n, #live .sg-rc-n')].map(n => n.textContent));
  check(`no amount is written with a sign (${signs.join(' ')}), and nothing is drawn beside the words (${got.generated.length} generated strings)`, signs.every(t => /^[\d,.]+$/.test(t)) && !got.generated.length, JSON.stringify([signs, got.generated]));
  await ctx.close();
}

// ── 3. what a screen reader gets ──
{
  const { ctx, page } = await load({ width: 1000, height: 900 });
  const tree = await page.locator('#credits').ariaSnapshot();
  const roles = [...tree.matchAll(/^\s*- ([a-z]+)/gm)].map(m => m[1]);
  const items = [...tree.matchAll(/- listitem:\n\s+- time: (.*)\n\s+- text: (.*)$/gm)].map(m => `${m[1]} | ${m[2]}`);
  check(`the tree is a paragraph with the balance, then a named list of ${items.length} items (roles: ${[...new Set(roles)].join(', ')})`, roles[0] === 'paragraph' && roles[1] === 'list' && /- list "Credits, newest first"/.test(tree) && items.length === 5 && !roles.some(r => ['table', 'grid', 'row', 'cell', 'img', 'figure'].includes(r)), tree);
  check(`each item reads its date first, then the kind, the figure, the unit and the note as one run: "${items[0]}"`, items[0] === '9 November 2026 | Used 1 credit Reading a message' && items[4] === '14 September 2026 | Granted 200 credits Given when the account was opened', JSON.stringify(items));
  const single = await page.locator('#deletion').ariaSnapshot();
  check('the single receipt reads as its title, then labelled lines, with the time and its zone in the first', /Receipt for a deletion/.test(single) && /Monday 9 November 2026, 08:31:07 UTC/.test(single), single);
  console.log(`tree (credits):\n${tree}\ntree (deletion):\n${single}`);
  await ctx.close();
}

// ── 4. a time is written with its zone, and the reader's zone changes nothing ──
{
  const text = async tz => {
    const { ctx, page } = await load({ width: 1000, height: 900, timezoneId: tz });
    const r = await page.evaluate(() => ({ del: document.querySelector('#deletion dd time').textContent, pur: document.querySelector('#purchase dd time').textContent, dates: [...document.querySelectorAll('#credits .sg-rc-date')].map(d => d.textContent).join('|'), live: [...document.querySelectorAll('#live .sg-rc-date')].map(d => d.textContent).join('|'), dt: document.querySelector('#purchase dd time').getAttribute('datetime'), liveOne: document.querySelector('#liveone dd time')?.textContent, liveDt: document.querySelector('#liveone dd time')?.getAttribute('datetime') }));
    await ctx.close();
    return r;
  };
  const a = await text('Pacific/Auckland'), b = await text('America/Los_Angeles');
  check(`the deletion reads "${a.del}" and the purchase "${a.pur}" (datetime ${a.dt}), the same with the browser in Auckland and in Los Angeles`, a.del === 'Monday 9 November 2026, 08:31:07 UTC' && a.pur === 'Tuesday 3 November 2026, 16:20:44 UTC+05:30' && JSON.stringify(a) === JSON.stringify(b), JSON.stringify([a, b]));
  check('the element draws the same dates and the same time with its zone as the page holds, in both zones', a.live === a.dates && b.live === b.dates && a.liveOne === a.pur && b.liveOne === b.pur && a.liveDt === a.dt && a.dates.startsWith('9 November 2026|8 November'), JSON.stringify([a.dates, a.live]));
}

// ── 5. 200% text and text spacing, at 1440 and 390 px ──
const SPACING = 'sg-receipt, sg-receipt * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } sg-receipt p { margin-block-end: 2em !important; }';
for (const [width, touch] of [[1440, false], [390, true]]) {
  for (const mode of ['200', 'spacing']) {
    const { ctx, page } = await load({ width, height: 1000, touch });
    if (mode === '200') await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; }); else await page.addStyleTag({ content: SPACING });
    await ready(page); await settle(page);
    const wide = await sidewaysScroll(page, width);
    const bad = await page.evaluate(() => {
      const out = [];
      for (const host of document.querySelectorAll('sg-receipt')) {
        const hr = host.getBoundingClientRect();
        const leaves = [...host.querySelectorAll('li > *, dt, dd, .sg-rc-title, .sg-rc-balance, .sg-rc-empty')];
        for (const n of leaves) { const r = n.getBoundingClientRect(); if (r.right > hr.right + 1 || r.left < hr.left - 1) out.push(`${host.id}: ${n.className || n.localName} runs out of its box (${r.left.toFixed(0)}-${r.right.toFixed(0)} in ${hr.left.toFixed(0)}-${hr.right.toFixed(0)})`); if (n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).display !== 'inline') out.push(`${host.id}: ${n.className} clips its words`); }
        for (const li of host.querySelectorAll('li')) {
          const cs = [...li.children].flatMap((c, k) => [...c.getClientRects()].filter(r => r.width && r.height).map(r => ({ k, r })));
          for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) { if (cs[i].k === cs[j].k) continue; const a = cs[i].r, b = cs[j].r; if (a.left < b.right - 1 && b.left < a.right - 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.3 * Math.min(a.height, b.height)) out.push(`${host.id}: two parts of a line overlap`); }
        }
        const ls = [...host.querySelectorAll('li')].map(l => l.getBoundingClientRect());
        for (let i = 1; i < ls.length; i++) if (ls[i].top < ls[i - 1].bottom - 1) out.push(`${host.id}: lines overlap`);
      }
      return out;
    });
    const L = await page.evaluate(lines, '#credits');
    check(`${mode === '200' ? '200% text' : 'text spacing (line 1.5, letters 0.12 em, words 0.16 em)'} at ${width} px: nothing scrolls sideways (${wide.overflow}), nothing runs out of its box or overlaps (${bad.length} problems), order kept (${L.every(l => sameOrder(l.parts))})`, wide.overflow === 0 && !bad.length && L.every(l => sameOrder(l.parts)), bad.slice(0, 3).join(' | ') + JSON.stringify(wide));
    if (mode === '200') { await page.locator('#credits').screenshot({ path: `${SHOTS}quiet-${width}-200.png` }); await page.locator('#deletion').screenshot({ path: `${SHOTS}quiet-${width}-200-single.png` }); }
    await ctx.close();
  }
}

// ── 6. 390 px: stacked lines, in the same order ──
{
  const { ctx, page, errors } = await load({ width: 390, height: 900, touch: true });
  await settle(page);
  const L = await page.evaluate(lines, '#credits');
  const wide = await sidewaysScroll(page, 390);
  const stacked = L.every(l => l.parts[0].y + 1 < l.parts[1].y && l.parts[0].x === l.parts[1].x);
  const host = await page.evaluate(() => { const r = document.querySelector('#credits').getBoundingClientRect(); return { x: r.left, w: r.width }; });
  check(`quiet 390: nothing sideways (${wide.overflow}); each line stacks (date at y ${Math.round(L[0].parts[0].y)}, kind at y ${Math.round(L[0].parts[1].y)}, note at y ${Math.round(L[0].parts[4].y)}) in the same document order, inside a ${host.w.toFixed(0)} px box`, wide.overflow === 0 && stacked && L.every(l => sameOrder(l.parts)), JSON.stringify(L[0].parts.map(p => [p.cls, Math.round(p.x), Math.round(p.y)])));
  await page.locator('#credits').screenshot({ path: `${SHOTS}quiet-390.png` });
  await page.locator('#purchase').screenshot({ path: `${SHOTS}quiet-390-single.png` });
  check('no console or page errors at 390 px', !errors.length, errors.join(' | '));
  await ctx.close();
}

// ── 7. a paper object: no radius, shadow, filter, transition or animation, in any register ──
{
  const { ctx, page } = await load({ width: 1000, height: 1000 });
  const bad = [];
  for (const register of registers) {
    await page.evaluate(r => { document.documentElement.dataset.register = r; }, register);
    await wait(page);
    const r = await page.evaluate(() => {
      const out = [];
      for (const n of document.querySelectorAll('sg-receipt, sg-receipt *')) {
        const cs = getComputedStyle(n);
        if (cs.borderRadius !== '0px' || cs.boxShadow !== 'none' || cs.filter !== 'none' || cs.animationName !== 'none' || parseFloat(cs.transitionDuration) > 0 || cs.transform !== 'none') out.push(`${n.localName}.${n.className}: ${cs.borderRadius} ${cs.boxShadow} ${cs.filter} ${cs.animationName} ${cs.transitionDuration} ${cs.transform}`);
      }
      return { out, anims: document.getAnimations().length };
    });
    if (r.out.length || r.anims) bad.push(`${register}: ${r.out.slice(0, 2).join(' / ')} ${r.anims} animations`);
  }
  check('no radius, shadow, filter, transform, transition or animation on any receipt or anything in it, in quiet, warm and playful', !bad.length, bad.join(' | '));
  await ctx.close();
  const rm = await load({ width: 1000, height: 800, reduced: true }, 'register=playful');
  const still = await rm.page.evaluate(() => document.getAnimations().length);
  check(`reduced motion: ${still} animations running (a receipt has none to still)`, still === 0);
  await rm.ctx.close();
}

// ── 8. every register, palette and theme: AA on the painted colours, the rules 3:1 ──
{
  const { ctx, page } = await load({ width: 1000, height: 1000 });
  const bad = []; let cells = 0, minRule = 99, minMargin = 99;
  for (const palette of palettes) for (const theme of themes) for (const register of registers) {
    await page.evaluate(([p, t, r]) => { const d = document.documentElement; d.dataset.palette = p; d.dataset.theme = t; d.dataset.register = r; }, [palette, theme, register]);
    await page.waitForFunction(r => document.querySelector('#credits').dataset.skin === r, register);
    await wait(page, 60);
    const c = await contrastReport(page, 'body', { floor: 4.5, skip: '[data-never], h1, h2, .lede, .note' });
    const paint = await page.evaluate(() => {
      const px = css => { const k = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); k.fillStyle = '#000'; k.fillStyle = css; k.fillRect(0, 0, 1, 1); return [...k.getImageData(0, 0, 1, 1).data].slice(0, 3); };
      const ground = el => { for (let n = el; n; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor; if (!/rgba\(.*, 0\)|transparent/.test(c)) return c; } return 'white'; };
      const list = document.querySelector('#credits .sg-rc-list'), date = document.querySelector('#credits .sg-rc-date'), single = document.querySelector('#deletion .sg-rc-single'), title = document.querySelector('#deletion .sg-rc-title');
      return { paper: px(ground(list)), rule: px(getComputedStyle(list).borderTopColor), margin: px(getComputedStyle(date).borderRightColor), slip: px(getComputedStyle(single).borderTopColor), slipPaper: px(ground(single)), titleRule: px(getComputedStyle(title).borderBottomColor) };
    });
    cells++;
    const tag = `${palette}/${theme}/${register}`;
    if (!c.checked) bad.push(`${tag}: no text read`);
    for (const f of c.failures) bad.push(`${tag}: "${f.text}" ${f.ratio}`);
    const rr = Math.min(contrastRatio(paint.rule, paint.paper), contrastRatio(paint.titleRule, paint.slipPaper)), mr = Math.min(contrastRatio(paint.margin, paint.paper), contrastRatio(paint.slip, paint.slipPaper));
    minRule = Math.min(minRule, rr); minMargin = Math.min(minMargin, mr);
    if (rr < 3) bad.push(`${tag}: head rule ${rr.toFixed(2)}:1`);
    if (mr < 3) bad.push(`${tag}: margin or slip border ${mr.toFixed(2)}:1`);
    if (palette === 'susegad' && theme === 'dark' && register === 'playful') { await page.locator('#credits').screenshot({ path: `${SHOTS}playful-1000-dark.png` }); console.log(`playful dark: ${c.checked} text runs read, head rule ${rr.toFixed(2)}:1, margin and slip border ${mr.toFixed(2)}:1`); }
  }
  check(`AA on paper and on dark in ${cells} cells (4 palettes x 2 themes x 3 registers): every word and figure of all six receipts 4.5:1 on the painted colours, the head rules 3:1 (lowest ${minRule.toFixed(2)}:1) and the margin hairline and slip border 3:1 (lowest ${minMargin.toFixed(2)}:1)`, !bad.length && cells === 24, bad.slice(0, 6).join(' | '));
  await ctx.close();
}

// ── 9. dark playful at 390 px, and axe on the closed page ──
{
  const { ctx, page } = await load({ width: 390, height: 900, touch: true }, 'register=playful&theme=dark');
  await settle(page);
  const wide = await sidewaysScroll(page, 390);
  check(`playful dark 390: nothing sideways (${wide.overflow})`, wide.overflow === 0, JSON.stringify(wide));
  await page.locator('#credits').screenshot({ path: `${SHOTS}playful-390-dark.png` });
  const v = await axe(page);
  check('axe, 390 px, playful dark: 0 violations', !v.length, v.join('; '));
  await ctx.close();
  const q = await load({ width: 1440, height: 1000 });
  const v2 = await axe(q.page);
  check('axe, 1440 px, quiet light: 0 violations', !v2.length, v2.join('; '));
  await q.ctx.close();
}

// ── 10. JavaScript off: the same page reads the same ──
{
  const { ctx, page } = await load({ width: 390, height: 900, js: false });
  await ready(page).catch(() => {});
  const n = await page.evaluate(() => ({ defined: !!customElements.get('sg-receipt'), items: document.querySelectorAll('#credits li').length, balance: document.querySelector('#credits .sg-rc-balance')?.textContent, single: document.querySelector('#deletion dd time')?.textContent, live: document.querySelectorAll('#live li').length }));
  const L = await page.evaluate(lines, '#credits');
  const wide = await sidewaysScroll(page, 390);
  const ink = await contrastReport(page, '#credits', { floor: 4.5 });
  check(`JavaScript off, 390 px: ${n.items} dated lines and "${n.balance}", the single receipt reads "${n.single}", nothing sideways (${wide.overflow}), ${ink.checked} text runs AA (${ink.failures.length} below)`, !n.defined && n.items === 5 && n.balance === 'Balance: 186 credits' && n.single === 'Monday 9 November 2026, 08:31:07 UTC' && L.length === 5 && L.every(l => sameOrder(l.parts)) && wide.overflow === 0 && ink.checked >= 20 && !ink.failures.length, JSON.stringify([n, ink.failures.slice(0, 2)]));
  await ctx.close();
  const v = await axeNoJs(DEMO);
  check('axe without JavaScript: 0 violations', !v.length, v.join('; '));
}

// ── 11. the element ──
{
  const html = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Receipt hostile</title>
<script src="/tools/harness/demo.js"></script><link rel="stylesheet" href="/packages/tokens/tokens.css"><link rel="stylesheet" href="/packages/components/receipt/receipt.css"></head>
<body><main><h1>Receipt hostile</h1>
<sg-receipt id="ok"></sg-receipt><sg-receipt id="one"></sg-receipt><sg-receipt id="bad"></sg-receipt><sg-receipt id="hostile"></sg-receipt>
<script type="module">
  import '/packages/components/receipt/receipt.js';
  window.__invalid = []; document.addEventListener('sg-receipt-invalid', e => window.__invalid.push(e.detail.reason));
  const f = await (await fetch('/packages/components/receipt/fixtures/receipts.json')).json();
  document.getElementById('ok').data = f.credits;
  document.getElementById('one').data = f.deletion;
  document.getElementById('bad').data = { balance: 1, entries: [{ at: 'last week', kind: 'used', amount: 1 }] };
  document.getElementById('hostile').data = { balance: 1, label: '<b>x</b>', entries: [{ at: '2026-01-01', kind: 'used', amount: 1, note: '<img src=x onerror=window.__pwned=1>' }] };
  window.__done = true;
</script></main></body></html>`;
  const { ctx, page } = await h.openHtml('receipt-hostile', html, { width: 800 });
  await page.waitForFunction(() => window.__done === true);
  await wait(page, 200);
  const r = await page.evaluate(() => ({ ok: document.getElementById('ok').innerHTML, one: document.getElementById('one').innerHTML, bad: document.getElementById('bad').innerHTML, invalid: window.__invalid, pwned: window.__pwned, imgs: document.querySelectorAll('#hostile img, #hostile b').length, hostile: document.getElementById('hostile').textContent }));
  check('data writes exactly the server\'s markup for a list and for a single receipt', r.ok === receiptMarkup(receiptModel(fixtures.credits)) && r.one === receiptMarkup(receiptModel(fixtures.deletion)), '');
  check(`a refused receipt writes nothing and says why (${r.invalid.join()}), and markup in the words is text, not markup (${r.imgs} elements, pwned ${r.pwned})`, r.bad === '' && r.invalid.join() === 'bad-date' && r.imgs === 0 && !r.pwned && /<img src=x/.test(r.hostile), JSON.stringify(r));
  await ctx.close();
}

if (BREAK && !broke) { console.error(`break "${BREAK}" was never served`); await h.done({ expectRed: true, exit: 2 }); }
await h.done(BREAK ? { expectRed: true } : undefined);
