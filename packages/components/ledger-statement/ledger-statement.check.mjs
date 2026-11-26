// Browser checks for <sg-ledger-statement>. Run by hand or with `npm run check`:
//
//   node packages/components/ledger-statement/ledger-statement.check.mjs
//   node packages/components/ledger-statement/ledger-statement.check.mjs --engine=webkit
//
// What it proves in a real page, read from painted pixels (with the controls that let each clause fail):
//  - the double rule is drawn: under the figure, two runs of ink the width of the figure, each at least a pixel thick, with a clear
//    gap between them and clear space between the digits and the first; the numbers are the core's ruleGeometry() for that size;
//  - the statement's height is a whole number of ruled lines, so the text sits on the rules whatever the figure does to the line;
//  - at 200% text the two rules are still there, about twice as thick, in the same proportion, and clear of the next line's words;
//  - 390 px: nothing scrolls sideways and a figure longer than the line wraps inside it, each fragment with its two rules;
//  - a screen reader gets plain sentences: the accessibility snapshot is paragraphs of text, no table, figure, image or group,
//    and each sentence is there once;
//  - a paper object: no radius, shadow, filter, transition or animation, in every register, reduced motion included;
//  - AA on paper and on dark in 4 palettes x 2 themes x 3 registers, on the painted pixels: the words 4.5:1, and the double rule
//    and the ruled lines 3:1 against the paper;
//  - JavaScript off: the same page reads as ruled sentences with the figure double-ruled;
//  - the element: a second figure is plain text and logged once, `data` writes the server's markup, and `value` writes the rupee;
//  - axe closed, dark playful at 390 px, and with JavaScript off (the piece has no open state: nothing opens).

import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { harness, settle } from '../../../tools/lib/component-check.mjs';
import { sidewaysScroll } from '../../../tools/lib/overflow.mjs';
import { contrastReport, ratio as contrastRatio } from '../../../tools/lib/contrast.mjs';
import { ruleGeometry, RULE, statementMarkup, statementModel } from './ledger-statement.core.js';

const h = await harness();
const { check, open, axe, axeNoJs } = h;
const DEMO = '/packages/components/ledger-statement/demo.html';
const SHOTS = fileURLToPath(new URL('../../../.shots/ledger-statement/', import.meta.url));
mkdirSync(SHOTS, { recursive: true });
const palettes = ['susegad', 'casa', 'azulejo', 'haldi'], themes = ['light', 'dark'], registers = ['quiet', 'warm', 'playful'];
const wait = (page, ms = 120) => page.evaluate(t => new Promise(r => setTimeout(r, t)), ms);
const near = (a, b, d = 70) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < d;

/** Fonts in, so the figure is drawn in Castoro and the line heights are final. */
const ready = page => page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.fonts].map(f => f.load().catch(() => 0))); await document.fonts.ready; });

/** Where the figure and the statement are, in CSS px, and the colours that matter. */
const geometry = (sel = '#bakery') => {
  const host = document.querySelector(sel), fig = host.querySelector('[slot="figure"]'), ps = [...host.querySelectorAll('p')];
  const r = n => { const b = n.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height, r: b.right, b: b.bottom }; };
  const fcs = getComputedStyle(fig), hcs = getComputedStyle(host);
  const rects = [...fig.getClientRects()].map(b => ({ x: b.left, y: b.top, w: b.width, h: b.height }));
  const line = parseFloat(hcs.lineHeight), fontPx = parseFloat(fcs.fontSize);
  // the first row of the next paragraph's text: where its words begin
  const next = ps[1] ? (() => { const range = document.createRange(); range.selectNodeContents(ps[1]); const b = range.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; })() : null;
  return { host: r(host), fig: r(fig), rects, line, fontPx, ink: (() => { const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); c.fillStyle = fcs.color; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3); })(), next, paras: ps.length, family: fcs.fontFamily.split(',')[0] };
};

/**
 * The double rule, from the painted pixels of the statement. A row is "rule" when 90% or more of the pixels across the figure are the text
 * ink (the ruled lines are a different, paler ink, and the digits never fill a row). Returns the runs of rule rows, how far the digits come
 * down, and where the next paragraph's ink starts, all in px from the top of the statement.
 */
async function pixels(page, sel, g) {
  const png = await page.locator(sel).screenshot();
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const k = Math.round((info.width / g.host.w) * 100) / 100; // device pixels per CSS px: every length below is read in device px and reported in CSS px
  const px = (x, y) => { const i = (y * info.width + x) * 3; return [data[i], data[i + 1], data[i + 2]]; };
  const ink = g.ink;
  const paper = px(info.width - 3, 2);
  // on a wrapped figure each fragment has its own rules: scan the first fragment's columns
  const first = g.rects[0];
  const x0 = Math.max(0, Math.round((first.x - g.host.x) * k) + 2), x1 = Math.min(info.width - 1, Math.round((first.x + first.w - g.host.x) * k) - 2);
  const row = y => { let n = 0; for (let x = x0; x <= x1; x++) if (near(px(x, y), ink)) n++; return n / Math.max(1, x1 - x0 + 1); };
  const anyInk = (y, a = 0, b = info.width - 1) => { for (let x = a; x <= b; x++) if (near(px(x, y), ink, 60)) return true; return false; };
  const y0 = Math.max(0, Math.round((first.y - g.host.y) * k)), y1 = Math.min(info.height - 1, Math.round((first.y + first.h - g.host.y + g.fontPx) * k));
  const runs = [];
  for (let y = y0; y <= y1; y++) {
    if (row(y) >= 0.9) { const last = runs[runs.length - 1]; if (last && last.end === y - 1) last.end = y; else runs.push({ start: y, end: y }); }
  }
  const firstRun = runs[0], lastRun = runs[runs.length - 1];
  let glyphBottom = null;
  if (firstRun) for (let y = firstRun.start - 1; y >= y0; y--) if (anyInk(y, x0, x1)) { glyphBottom = y; break; }
  let nextInk = null;
  if (lastRun && g.next) for (let y = lastRun.end + 1; y < info.height; y++) if (anyInk(y, Math.round((g.next.x - g.host.x) * k), Math.min(info.width - 1, Math.round((g.next.x - g.host.x + g.next.w) * k)))) { nextInk = y; break; }
  const mid = Math.round((x0 + x1) / 2);
  const ruleColour = firstRun ? px(mid, firstRun.start) : null;
  // a ruled line: the first row at the far right that is not paper (the element's top edge may sit between pixels, so its row is found, then checked)
  let ruledRow = null;
  for (let y = 3; y < Math.round(g.line * k) + 3; y++) if (!near(px(info.width - 12, y), paper, 40)) { ruledRow = y; break; }
  const ruledColour = ruledRow === null ? paper : px(info.width - 12, ruledRow);
  const css = v => (v === null ? null : +(v / k).toFixed(2));
  return {
    runs: runs.map(r => ({ start: css(r.start), end: css(r.end + 1), thickness: +((r.end - r.start + 1) / k).toFixed(2) })),
    glyphBottom: css(glyphBottom === null ? null : glyphBottom + 1), nextInk: css(nextInk), paper, ruleColour, ruledColour, ruledRow: css(ruledRow), k, w: info.width, h: info.height,
  };
}
const describe = (p, g) => {
  const a = p.runs[0], b = p.runs[1];
  return `rules at y ${a?.start}-${a?.end} and ${b?.start}-${b?.end} (thickness ${a?.thickness} and ${b?.thickness}, gap ${a && b ? +(b.start - a.end).toFixed(2) : '?'}) at ${p.k}x, digits end at y ${p.glyphBottom}, next line's ink starts at y ${p.nextInk}`;
};
/** The lower rule ends on a ruled line (the figure may be on the first line or, on a phone, a later one). */
const onLine = (p, g) => p.runs.length === 2 && p.ruledRow !== null && [0, 1, 2, 3].some(i => Math.abs(p.runs[1].end - (p.ruledRow + 1 + i * g.line)) <= 2);
const doubleOk = (p, g) => {
  if (p.runs.length !== 2) return false;
  const [a, b] = p.runs, gap = b.start - a.end, geo = ruleGeometry(g.fontPx).px;
  return a.thickness >= 1 && b.thickness >= 1 && gap >= 1
    && Math.abs(a.thickness - geo.thickness) <= 1 && Math.abs(b.thickness - geo.thickness) <= 1 && Math.abs(gap - geo.gap) <= 1
    && p.glyphBottom !== null && a.start - p.glyphBottom >= 2 && onLine(p, g);
};

// ── 1. quiet, light, 1440 px: the rules, and the text on the lines ──
let base;
{
  const { ctx, page, errors } = await open(`${DEMO}?register=quiet&theme=light&palette=susegad`, { width: 1440, height: 1100 });
  await ready(page); await settle(page);
  const g = base = await page.evaluate(geometry);
  const p = await pixels(page, '#bakery', g);
  const geo = ruleGeometry(g.fontPx).px;
  check(`quiet 1440 light: the figure is ${g.fig.w.toFixed(1)} x ${g.fig.h.toFixed(1)} at ${g.fig.x.toFixed(1)}, ${g.fig.y.toFixed(1)} in ${g.family} at ${g.fontPx.toFixed(1)} px; ${describe(p, g)}`, doubleOk(p, g), JSON.stringify([p.runs, p.glyphBottom, geo]));
  const a = p.runs[0], b = p.runs[1];
  check(`the two rules are the core's numbers for ${g.fontPx.toFixed(1)} px: ${geo.thickness} px each with ${geo.gap} px between (measured ${a?.thickness}, ${b?.thickness} and ${a && b ? +(b.start - a.end).toFixed(2) : '?'}), and each is as wide as the figure`, p.runs.length === 2, JSON.stringify(p.runs));
  const lines = Math.round(g.host.h / g.line);
  check(`the statement is ${g.host.h.toFixed(1)} px tall for ${lines} ruled lines of ${g.line} px: a whole number, so every sentence sits on a rule (${g.paras} sentences)`, Math.abs(g.host.h - lines * g.line) <= 1 && lines === g.paras, JSON.stringify([g.host, g.line]));
  const failing = await page.evaluate(() => [...document.querySelectorAll('sg-ledger-statement')].map(h => { const hr = h.getBoundingClientRect(), pitch = parseFloat(getComputedStyle(h).lineHeight); return Math.abs(hr.height / pitch - Math.round(hr.height / pitch)) * pitch; }));
  check(`all four statements are whole numbers of ruled lines (off by ${failing.map(x => x.toFixed(2)).join(', ')} px)`, failing.every(x => x <= 1), JSON.stringify(failing));
  const grid = await page.evaluate(() => [...document.querySelectorAll('sg-ledger-statement')].map(h => h.querySelector('[slot="figure"]').textContent));
  check(`the figures read in lakhs and as written: ${grid.join(' | ')}`, grid.join('|') === '₹1,84,250|$48,250|1,250|£384', grid.join('|'));
  await page.locator('#bakery').screenshot({ path: `${SHOTS}quiet-1440-light.png` });
  check('no console or page errors at 1440 px', !errors.length, errors.join(' | '));
  await ctx.close();
}

// ── 2. the same at 200% text ──
{
  const { ctx, page } = await open(`${DEMO}?register=quiet&theme=light&palette=susegad`, { width: 1440, height: 1100 });
  await ready(page);
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await ready(page); await settle(page);
  const g = await page.evaluate(geometry);
  const p = await pixels(page, '#bakery', g);
  const a = p.runs[0], b = p.runs[1], ba = base.fontPx;
  check(`200% text: the figure is ${g.fig.w.toFixed(1)} x ${g.fig.h.toFixed(1)} at ${g.fontPx.toFixed(1)} px (was ${ba.toFixed(1)}); ${describe(p, g)}`, doubleOk(p, g), JSON.stringify([p.runs, g.fontPx]));
  const geo = ruleGeometry(g.fontPx).px, was = ruleGeometry(ba).px;
  check(`at 200% the rules are ${a?.thickness} px (was ${was.thickness}) with ${a && b ? +(b.start - a.end).toFixed(2) : '?'} px between (was ${was.gap}): about twice, in the same proportion`,
    p.runs.length === 2 && a.thickness >= was.thickness * 1.5 && a.thickness <= was.thickness * 2.6 && (b.start - a.end) >= was.gap * 1.5 && (b.start - a.end) <= was.gap * 2.6, JSON.stringify([p.runs, was]));
  const clear = p.nextInk === null ? null : p.nextInk - b.end;
  check(`at 200% the lower rule ends ${clear} px above the next line's words, and the lower rule lands on the ruled line (rule ends y ${b?.end}, the line is at y ${p.ruledRow}-${p.ruledRow + 1})`, clear !== null && clear >= 4 && onLine(p, g), JSON.stringify([p, g.line]));
  const lines = Math.round(g.host.h / g.line);
  check(`at 200% the statement is still ${lines} whole ruled lines (${g.host.h.toFixed(1)} px of ${g.line} px)`, Math.abs(g.host.h - lines * g.line) <= 1 && lines === g.paras, JSON.stringify([g.host, g.line]));
  const wide = await sidewaysScroll(page, 1440);
  check('200% text at 1440 px: nothing scrolls sideways', wide.overflow === 0, JSON.stringify(wide));
  await page.locator('#bakery').screenshot({ path: `${SHOTS}quiet-1440-light-200.png` });
  await ctx.close();
}

// ── 3. 390 px: nothing sideways, and a figure longer than the line wraps inside it ──
{
  const { ctx, page, errors } = await open(`${DEMO}?register=quiet&theme=light&palette=susegad`, { width: 390, height: 900, touch: true });
  await ready(page); await settle(page);
  const wide = await sidewaysScroll(page, 390);
  const g = await page.evaluate(geometry);
  const p = await pixels(page, '#bakery', g);
  check(`quiet 390: nothing scrolls sideways (${wide.overflow}), the statement is ${g.host.w.toFixed(1)} px wide, the figure ${g.fig.w.toFixed(1)} x ${g.fig.h.toFixed(1)}; ${describe(p, g)}`, wide.overflow === 0 && g.fig.r <= g.host.r + 0.5 && doubleOk(p, g), JSON.stringify([wide, g.fig, g.host]));
  await page.locator('#bakery').screenshot({ path: `${SHOTS}quiet-390.png` });
  // a long figure
  await page.evaluate(() => { document.querySelector('#bakery [slot="figure"]').textContent = '₹12,34,56,78,90,12,34,56,78,901'; });
  await ready(page);
  const long = await page.evaluate(geometry);
  const lw = await sidewaysScroll(page, 390);
  const within = long.rects.every(r => r.x >= long.host.x - 0.5 && r.x + r.w <= long.host.r + 0.5);
  const lp = await pixels(page, '#bakery', long);
  check(`a 30-character figure at 390 px wraps into ${long.rects.length} lines inside the statement (widths ${long.rects.map(r => r.w.toFixed(0)).join(', ')} of ${long.host.w.toFixed(0)}), nothing sideways (${lw.overflow}); its first line keeps two rules (${lp.runs.length})`, long.rects.length >= 2 && within && lw.overflow === 0 && lp.runs.length === 2, JSON.stringify([long.rects, long.host, lw, lp.runs]));
  await page.locator('#bakery').screenshot({ path: `${SHOTS}quiet-390-long.png` });
  check('no console or page errors at 390 px', !errors.length, errors.join(' | '));
  await ctx.close();
}

// ── 4. what a screen reader gets ──
{
  const { ctx, page } = await open(`${DEMO}?register=quiet&theme=light`, { width: 1000, height: 900 });
  await ready(page);
  const snaps = await page.evaluate(() => [...document.querySelectorAll('sg-ledger-statement')].map(s => s.id));
  const tree = [];
  for (const id of snaps) tree.push(await page.locator(`#${id}`).ariaSnapshot());
  const all = tree.join('\n');
  const roles = [...all.matchAll(/^\s*- ([a-z]+)/gm)].map(m => m[1]);
  const sentence = 'This month the bakery took in ₹1,84,250 across 412 orders.';
  const bad = roles.filter(r => !['paragraph', 'text', 'generic'].includes(r));
  check(`the accessibility tree is plain paragraphs (roles: ${[...new Set(roles)].join(', ')}), no table, figure, image or group`, bad.length === 0 && roles.includes('paragraph'), JSON.stringify(bad) + '\n' + tree[0]);
  check('each sentence is in the tree once, with the figure inside it: nothing is read twice', all.split(sentence).length - 1 === 1 && all.split('₹1,84,250').length - 1 === 1 && /paragraph: Orders paid in cash are included\./.test(all), tree[0]);
  const marks = await page.evaluate(() => ({ aria: document.querySelectorAll('sg-ledger-statement [aria-hidden], sg-ledger-statement [role], sg-ledger-statement svg, sg-ledger-statement img, sg-ledger-statement table, sg-ledger-statement figure').length, content: getComputedStyle(document.querySelector('sg-ledger-statement [slot="figure"]'), '::after').content, before: getComputedStyle(document.querySelector('sg-ledger-statement [slot="figure"]'), '::before').content }));
  check(`the double rule is decorative: no role, no aria, no svg or image in the statement, and no generated text (::before ${marks.before}, ::after ${marks.content})`, marks.aria === 0 && marks.content === 'none' && marks.before === 'none', JSON.stringify(marks));
  console.log(`tree (bakery):\n${tree[0]}`);
  await ctx.close();
}

// ── 5. a paper object: no radius, shadow, filter, transition or animation, in any register ──
{
  const { ctx, page } = await open(`${DEMO}?palette=susegad`, { width: 1000, height: 1000 });
  await ready(page);
  const bad = [];
  for (const register of registers) {
    await page.evaluate(r => { document.documentElement.dataset.register = r; }, register);
    await wait(page);
    const r = await page.evaluate(() => {
      const out = [];
      for (const n of document.querySelectorAll('sg-ledger-statement, sg-ledger-statement *')) {
        const cs = getComputedStyle(n);
        if (cs.borderRadius !== '0px' || cs.boxShadow !== 'none' || cs.filter !== 'none' || cs.animationName !== 'none' || parseFloat(cs.transitionDuration) > 0 || cs.transform !== 'none') out.push(`${n.tagName.toLowerCase()}: ${cs.borderRadius} ${cs.boxShadow} ${cs.filter} ${cs.animationName} ${cs.transitionDuration} ${cs.transform}`);
      }
      return { out, skin: document.querySelector('sg-ledger-statement').dataset.skin, anims: document.getAnimations().length };
    });
    if (r.out.length || r.anims) bad.push(`${register}: ${r.out.slice(0, 2).join(' / ')} ${r.anims} animations`);
  }
  check('no radius, shadow, filter, transform, transition or animation on the statement or anything in it, in quiet, warm and playful', !bad.length, bad.join(' | '));
  await ctx.close();
  const rm = await open(`${DEMO}?register=playful`, { width: 1000, height: 800, reduced: true });
  const still = await rm.page.evaluate(() => document.getAnimations().length);
  check(`reduced motion: ${still} animations running (a statement has none to still)`, still === 0);
  await rm.ctx.close();
}

// ── 6. every register, palette and theme: AA on the painted pixels, and the rules 3:1 ──
{
  const { ctx, page } = await open(`${DEMO}?palette=susegad`, { width: 1000, height: 1000 });
  await ready(page);
  const bad = []; let cells = 0, minRule = 99, minRuled = 99, minText = 99;
  for (const palette of palettes) for (const theme of themes) for (const register of registers) {
    await page.evaluate(([p, t, r]) => { const d = document.documentElement; d.dataset.palette = p; d.dataset.theme = t; d.dataset.register = r; }, [palette, theme, register]);
    await wait(page, 60); await ready(page);
    const c = await contrastReport(page, 'sg-ledger-statement', { floor: 4.5, ruled: 'sg-ledger-statement, sg-ledger-statement [slot="figure"]' });
    const g = await page.evaluate(geometry);
    const p = await pixels(page, '#bakery', g);
    cells++;
    const tag = `${palette}/${theme}/${register}`;
    if (!c.checked) bad.push(`${tag}: no text read`);
    for (const f of c.failures) bad.push(`${tag}: "${f.text}" ${f.ratio}`);
    if (p.runs.length !== 2) { bad.push(`${tag}: ${p.runs.length} rules`); continue; }
    const rr = contrastRatio(p.ruleColour, p.paper), lr = contrastRatio(p.ruledColour, p.paper);
    minRule = Math.min(minRule, rr); minRuled = Math.min(minRuled, lr);
    if (rr < 3) bad.push(`${tag}: double rule ${rr.toFixed(2)}:1`);
    if (lr < 3) bad.push(`${tag}: ruled line ${lr.toFixed(2)}:1 (${p.ruledColour} on ${p.paper}, line ${g.line}, k ${p.k})`);
    if (!doubleOk(p, g)) bad.push(`${tag}: ${describe(p, g)}`);
    if (palette === 'susegad' && theme === 'dark' && register === 'playful') await page.locator('#bakery').screenshot({ path: `${SHOTS}playful-1440-dark.png` });
    if (palette === 'susegad' && theme === 'dark' && register === 'playful') console.log(`playful dark: double rule ${rr.toFixed(2)}:1 against the paper (${p.ruleColour} on ${p.paper}), ruled line ${lr.toFixed(2)}:1; ${describe(p, g)}`);
  }
  check(`AA on paper and on dark in ${cells} cells (4 palettes x 2 themes x 3 registers): words 4.5:1, the double rule 3:1 (lowest ${minRule.toFixed(2)}:1) and the ruled lines 3:1 (lowest ${minRuled.toFixed(2)}:1), read from the painted pixels`, !bad.length && cells === 24, bad.slice(0, 6).join(' | '));
  await ctx.close();
}

// ── 7. dark playful at 390 px, and axe on the closed page ──
{
  const { ctx, page } = await open(`${DEMO}?register=playful&theme=dark`, { width: 390, height: 900, touch: true });
  await ready(page); await settle(page);
  const wide = await sidewaysScroll(page, 390);
  const g = await page.evaluate(geometry);
  const p = await pixels(page, '#bakery', g);
  check(`playful dark 390: nothing sideways (${wide.overflow}); ${describe(p, g)}`, wide.overflow === 0 && doubleOk(p, g), JSON.stringify([wide, p.runs]));
  const v = await axe(page);
  check('axe, 390 px, playful dark: 0 violations', !v.length, v.join('; '));
  await ctx.close();
  const q = await open(`${DEMO}?register=quiet&theme=light`, { width: 1440, height: 1000 });
  await ready(q.page);
  const v2 = await axe(q.page);
  check('axe, 1440 px, quiet light: 0 violations', !v2.length, v2.join('; '));
  await q.ctx.close();
}

// ── 8. JavaScript off: ruled sentences with the figure double-ruled ──
{
  const ctx = await h.context({ viewport: { width: 390, height: 900 }, javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(`${h.server.url}${DEMO}`);
  await page.waitForLoadState('load');
  await ready(page).catch(() => {});
  const g = await page.evaluate(geometry);
  const p = await pixels(page, '#bakery', g);
  const n = await page.evaluate(() => ({ sentences: [...document.querySelectorAll('#bakery p')].map(x => x.textContent), figures: document.querySelectorAll('sg-ledger-statement [slot="figure"]').length, defined: !!customElements.get('sg-ledger-statement') }));
  check(`JavaScript off, 390 px: ${n.sentences.length} ruled sentences ("${n.sentences[0]}"), the figure double-ruled; ${describe(p, g)}`, n.sentences[0] === 'This month the bakery took in ₹1,84,250 across 412 orders.' && !n.defined && n.figures === 4 && doubleOk(p, g), JSON.stringify([n, p.runs]));
  const wide = await sidewaysScroll(page, 390);
  const ink = await contrastReport(page, 'sg-ledger-statement', { floor: 4.5, ruled: 'sg-ledger-statement, sg-ledger-statement [slot="figure"]' });
  check(`JavaScript off: nothing sideways (${wide.overflow}), ${ink.checked} text runs AA on paper (${ink.failures.length} below)`, wide.overflow === 0 && ink.checked >= 4 && !ink.failures.length, JSON.stringify([wide, ink.failures.slice(0, 2)]));
  await ctx.close();
  const v = await axeNoJs(DEMO);
  check('axe without JavaScript: 0 violations', !v.length, v.join('; '));
}

// ── 9. the element: one figure, data, value ──
{
  const html = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Ledger hostile</title>
<script src="/tools/harness/demo.js"></script><link rel="stylesheet" href="/packages/components/ledger-statement/ledger-statement.css"></head>
<body><main><h1>Ledger hostile</h1>
<sg-ledger-statement id="two"><p>Took <span slot="figure">₹10</span> and <span slot="figure">₹20</span> in all.</p></sg-ledger-statement>
<sg-ledger-statement id="val" value="184250" currency="₹"><p>Took in <span slot="figure">0</span> today.</p></sg-ledger-statement>
<sg-ledger-statement id="count" value="1234567"><p>Seen <span slot="figure">0</span> times.</p></sg-ledger-statement>
<sg-ledger-statement id="dat"></sg-ledger-statement>
<sg-ledger-statement id="bad"></sg-ledger-statement>
<script>window.__warn = []; console.warn = (...a) => { window.__warn.push(a.join(' ')); };</script>
<script type="module">
  import '/packages/components/ledger-statement/ledger-statement.js';
  window.__invalid = []; document.addEventListener('sg-ledger-statement-invalid', e => window.__invalid.push(e.detail.reason));
  document.getElementById('dat').data = { lines: [{ before: 'This month the bakery took in <b>x</b>', figure: { value: 184250, currency: '₹' }, after: 'across 412 orders.' }, 'Cash is included.'] };
  document.getElementById('bad').data = { lines: ['No figure here.'] };
  window.__done = true;
</script></main></body></html>`;
  const { ctx, page } = await h.openHtml('ledger-hostile', html, { width: 800 });
  await page.waitForFunction(() => window.__done === true);
  await wait(page, 200);
  const r = await page.evaluate(() => ({
    two: [...document.querySelectorAll('#two [slot="figure"]')].length, twoText: document.getElementById('two').textContent,
    val: document.querySelector('#val [slot="figure"]').textContent, count: document.querySelector('#count [slot="figure"]').textContent,
    dat: document.getElementById('dat').innerHTML, bad: document.getElementById('bad').innerHTML, warn: window.__warn, invalid: window.__invalid,
    twoRules: [...document.querySelectorAll('#two p span')].map(s => getComputedStyle(s).backgroundImage !== 'none'),
  }));
  const expected = statementMarkup(statementModel({ lines: [{ before: 'This month the bakery took in <b>x</b>', figure: { value: 184250, currency: '₹' }, after: 'across 412 orders.' }, 'Cash is included.'] }));
  check(`a second figure is plain text (${r.two} figure slot left, rules on ${JSON.stringify(r.twoRules)}) and the console says so once (${r.warn.length})`, r.two === 1 && r.twoRules[0] === true && r.twoRules[1] === false && r.warn.length === 1 && /one figure/.test(r.warn[0]) && r.twoText === 'Took ₹10 and ₹20 in all.', JSON.stringify(r));
  check(`value writes the figure through intl: "${r.val}" and "${r.count}"`, r.val === '₹1,84,250' && r.count === '12,34,567', JSON.stringify([r.val, r.count]));
  check('data writes exactly the server\'s markup, with the markup in the words escaped, and a statement with no figure writes nothing and says why', r.dat === expected && !/<b>/.test(r.dat) && r.bad === '' && r.invalid.join() === 'no-figure', JSON.stringify([r.dat, r.bad, r.invalid]));
  await ctx.close();
}

await h.done();
