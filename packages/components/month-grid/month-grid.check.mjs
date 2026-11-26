// Browser checks for <sg-month-grid>. Run by hand or with `npm run check`:
//
//   node packages/components/month-grid/month-grid.check.mjs
//   SG_ENGINE=webkit node packages/components/month-grid/month-grid.check.mjs
//   node packages/components/month-grid/month-grid.check.mjs --break=total|average|trend|shade|caption|label|letters|scroll|contrast|proportional
//     (a planted fault; the clause named after it must go red, and the run exits 0 when it does)
//
// What it proves in a real page, in numbers from getBoundingClientRect, from pixels and from the accessibility tree:
//  - a real table at 1440 and at 390 px: a row header (the year) on each row and a column header for each month, never on its
//    side and never a list; the month headers show three letters wide and one letter (J F M A M J J A S O N D) at 390;
//  - the accessible name of every month header is the full month, at both widths, read from the accessibility tree
//    (and no abbr, no aria-label on a th);
//  - no computed value is rendered: the table holds exactly the years' numbers, in their cells, no total, average, difference,
//    footer or graphic (control: a total planted in the live page reads as a fault, so the measure can fail);
//  - no shading ladder: every cell has the same ground, read from painted pixels, and the same ink (control: one cell shaded);
//  - no caption of its own: no label gives no caption and no table name; a label gives a name to assistive technology and
//    nothing visible;
//  - 390 px: nothing scrolls sideways for the three-year fixture, the grid included; the figures are tabular (equal digit widths);
//  - 200% text: no cell's words overlap its neighbour, the page never scrolls sideways, and a grid wider than its box scrolls
//    inside itself, takes focus and answers the arrow keys, with its caption as its name;
//  - AA on paper and on dark in 4 palettes x 2 themes x 3 registers on the painted colours, the month headers (the aria-hidden
//    letters) included, and the head rule 3:1;
//  - no radius, shadow-free grid, no motion, in every register, reduced motion included;
//  - JavaScript off: the table is on the page as written, readable at 390 px, axe clean;
//  - the element: `data` writes the server's markup, a refused grid writes nothing and says why, a grid wider than its box is
//    reachable;
//  - axe closed (390 px playful dark, 1440 px quiet light), at 200% text with the grid scrolling, and with JavaScript off.

import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { harness, settle } from '../../../tools/lib/component-check.mjs';
import { sidewaysScroll } from '../../../tools/lib/overflow.mjs';
import { contrastReport, ratio as contrastRatio } from '../../../tools/lib/contrast.mjs';
import { gridModel, gridMarkup, MONTHS, cellText } from './month-grid.core.js';

const BREAK = (process.argv.find(a => a.startsWith('--break=')) ?? '').slice(8);
const h = await harness();
const { check, open, axe, axeNoJs } = h;
const DEMO = '/packages/components/month-grid/demo.html';
const SHOTS = fileURLToPath(new URL('../../../.shots/month-grid/', import.meta.url));
mkdirSync(SHOTS, { recursive: true });
const fixtures = JSON.parse(readFileSync(fileURLToPath(new URL('./fixtures/grids.json', import.meta.url)), 'utf8'));
const palettes = ['susegad', 'casa', 'azulejo', 'haldi'], themes = ['light', 'dark'], registers = ['quiet', 'warm', 'playful'];
const wait = (page, ms = 120) => page.evaluate(t => new Promise(r => setTimeout(r, t)), ms);
const f1 = n => Math.round(n * 10) / 10;

// the planted faults, served in place of the file: each one breaks one headline clause. Each needle is a literal in the file it patches.
const CORE = /\/month-grid\.core\.js$/, CSS = /\/month-grid\.css$/;
const BREAKS = {
  total: [CORE, s => s.replace('${r.cells.map(cell).join(\'\')}</tr>`', '${r.cells.map(cell).join(\'\')}<td>${r.cells.reduce((s, c) => s + (c ?? 0), 0)}</td></tr>`')],
  average: [CORE, s => s.replace('</tbody></table>`', '</tbody><tfoot><tr><td>${Math.round(m.rows.flatMap(r => r.cells).filter(c => c !== null).reduce((a, b) => a + b, 0) / 36)}</td></tr></tfoot></table>`')],
  trend: [CORE, s => s.replace('</tbody></table>`', '</tbody></table><svg width="40" height="12"><polyline points="0,12 40,0" stroke="currentColor" fill="none"/></svg>`')],
  shade: [CORE, s => s.replace('<td>${cellText(c)}</td>`', '<td style="background:rgba(0,0,0,${c / 20})">${cellText(c)}</td>`')],
  caption: [CORE, s => s.replace('<caption class="sg-vh">', '<caption>')],
  label: [CORE, s => s.replace('<th scope="col"><span class="sg-vh">${esc(n)}</span>', '<th scope="col" aria-label="${esc(n.slice(0, 1))}"><span class="sg-vh">${esc(n)}</span>')],
  letters: [CSS, s => s.replace('@container (max-width: 34rem) {', '@container (max-width: 1px) {')],
  scroll: [CSS, s => s.replace('sg-month-grid table { inline-size: 100%;', 'sg-month-grid table { min-inline-size: 760px; inline-size: 100%;')],
  contrast: [CSS, s => s.replace('--mg-head: var(--sg-text-soft);', '--mg-head: var(--sg-surface-sunk);')],
  proportional: [CSS, s => s.replace('sg-month-grid td { font-size: 1.05em; color: var(--mg-ink); font-variant-numeric: tabular-nums lining-nums; }', 'sg-month-grid td { font-size: 1.05em; color: var(--mg-ink); font-variant-numeric: proportional-nums lining-nums; } sg-month-grid { font-variant-numeric: normal; }')],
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
  });
  await plant(ctx);
  const errors = [];
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${h.server.url}${DEMO}?${query}`);
  await page.waitForLoadState('load');
  if (opts.js !== false) await page.waitForFunction(() => document.querySelector('sg-month-grid')?.dataset.skin !== undefined && document.querySelector('#live table'), null, { timeout: 8000 }).catch(() => errors.push('never skinned'));
  await ready(page);
  return { ctx, page, errors };
}
const ready = page => page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.fonts].map(f => f.load().catch(() => 0))); await document.fonts.ready; });

/** The columnheader and rowheader names of a table, from the accessibility tree. */
const readTree = async (page, sel) => {
  const tree = await page.locator(sel).ariaSnapshot();
  return {
    tree,
    table: tree.match(/- table(?: "([^"]*)")?/) ? { named: tree.match(/- table(?: "([^"]*)")?/)[1] ?? null } : null,
    cols: [...tree.matchAll(/- columnheader "([^"]*)"/g)].map(m => m[1]),
    rows: [...tree.matchAll(/- rowheader "([^"]*)"/g)].map(m => m[1]),
    cells: [...tree.matchAll(/- cell(?: "([^"]*)")?/g)].map(m => m[1] ?? ''),
  };
};

/** In the page: what is in the table, by place. Returns the faults found; [] is a table holding only its own numbers. */
const audit = (sel, want, blank) => {
  const host = document.querySelector(sel), t = host.querySelector('table'), bad = [];
  if (!t) return ['no table'];
  if (t.querySelector('tfoot')) bad.push('a footer row');
  if (host.querySelector('svg, canvas, img, polyline, path, meter, progress')) bad.push('a graphic');
  const head = [...t.querySelectorAll('thead th')], rows = [...t.querySelectorAll('tbody tr')];
  if (head.length !== 13) bad.push(`${head.length} header cells, not 13`);
  if (rows.length !== want.length) bad.push(`${rows.length} body rows for ${want.length} years`);
  const got = [], expect = [];
  rows.forEach((r, i) => {
    const th = [...r.querySelectorAll('th')], td = [...r.querySelectorAll('td')];
    if (th.length !== 1 || th[0].getAttribute('scope') !== 'row' || th[0].textContent.trim() !== String(want[i]?.year)) bad.push(`row ${i}: row header ${th.map(x => x.textContent.trim())}`);
    if (td.length !== 12) bad.push(`row ${i}: ${td.length} cells, not 12`);
    td.forEach((c, m) => {
      const text = c.textContent.trim();
      const w = want[i]?.cells[m];
      if (w === null || w === undefined) { if (text !== blank) bad.push(`row ${i}, ${m + 1}: "${text}" where there is a blank`); return; }
      expect.push(w); got.push(text);
    });
  });
  if (got.join('|') !== expect.join('|')) bad.push(`numbers shown (${got.join(' ')}) are not the input's (${expect.join(' ')})`);
  return bad;
};
const wantOf = name => { const w = gridModel(fixtures[name]).rows.map(r => ({ year: r.year, cells: r.cells.map(c => (c === null ? null : cellText(c))) })); return w; };

const runAudit = (page, sel, want, mutate = () => {}) => page.evaluate(([f, sel, want, mut]) => { const undo = new Function('return ' + mut)()(); const out = new Function('return ' + f)()(sel, want, 'No figure'); undo?.(); return out; }, [audit.toString(), sel, want, mutate.toString()]);

/** The ground at the top left of every cell, from the painted pixels: one colour for all of them, or the grid is shaded. */
async function grounds(page, sel) {
  const g = await page.evaluate(s => { const host = document.querySelector(s), hr = host.getBoundingClientRect(); return { w: hr.width, cells: [...host.querySelectorAll('tbody td')].map(td => { const r = td.getBoundingClientRect(); return { x: r.left - hr.left + 3, y: r.top - hr.top + 3 }; }) }; }, sel);
  const { data, info } = await sharp(await page.locator(sel).screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const k = info.width / g.w;
  const colours = g.cells.map(c => { const i = (Math.round(c.y * k) * info.width + Math.round(c.x * k)) * 3; return [data[i], data[i + 1], data[i + 2]]; });
  const distinct = new Set(colours.map(c => c.join(',')));
  return { n: colours.length, distinct: [...distinct] };
}
const inkOf = (page, sel) => page.evaluate(s => [...new Set([...document.querySelectorAll(`${s} tbody td`)].filter(t => t.textContent.trim() && !t.classList.contains('sg-mg-blank')).map(t => getComputedStyle(t).color))], sel);

// ── 1. quiet, light, 1440 px: a real table, the names, no computed value, no shading, no caption ──
// Two of the three grids on the demo page are the studio's numbers, one written into the page and one drawn by the element
// from the fixture: the clauses read both, so a fault in the core's markup and a fault in the page are each caught.
const STUDIO = ['#studio', '#live'];
{
  const { ctx, page, errors } = await load({ width: 1440, height: 1100 });
  const trees = {};
  for (const sel of STUDIO) trees[sel] = await readTree(page, sel);
  const tree = trees['#studio'];
  const geo = await page.evaluate(() => { const t = document.querySelector('#studio table'), hr = document.querySelector('#studio').getBoundingClientRect(), r = t.getBoundingClientRect(); const th = [...t.querySelectorAll('thead th')].slice(1); return { table: [f(r.width), f(r.height)], host: [f(hr.width)], short: th.map(x => [...x.querySelectorAll('[aria-hidden]')].filter(s => s.getClientRects().length).map(s => s.textContent).join('')), display: getComputedStyle(t).display, rows: t.rows.length, cols: t.rows[0].cells.length, scrolls: document.querySelector('#studio').scrollWidth > document.querySelector('#studio').clientWidth + 1 }; function f(n) { return Math.round(n * 10) / 10; } });
  check(`1440 quiet: a real table (display ${geo.display}, ${geo.rows} rows of ${geo.cols} cells, ${geo.table[0]} x ${geo.table[1]} px in a ${geo.host[0]} px grid); the tree has a table with ${tree.cols.length} column headers and ${tree.rows.length} row headers (${tree.rows.join(', ')}); the months read ${geo.short.join(' ')}`,
    geo.display === 'table' && geo.rows === 4 && geo.cols === 13 && tree.table && tree.cols.length === 13 && tree.rows.join() === '2024,2025,2026' && geo.short.join(' ') === 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec' && !geo.scrolls, JSON.stringify([geo, tree.cols, tree.rows]));
  check(`the accessible name of each month header is the full month at 1440 px in the page's own table and in the element's (${tree.cols.slice(1, 4).join(', ')} ... ${tree.cols[12]}), read from the accessibility tree`, STUDIO.every(s => trees[s].cols.slice(1).join() === MONTHS.join() && trees[s].cols[0] === 'Year'), STUDIO.map(s => trees[s].cols.join('|')).join('\n'));
  const noAbbr = await page.evaluate(() => ({ abbr: document.querySelectorAll('sg-month-grid abbr, sg-month-grid th[aria-label], sg-month-grid th[title], sg-month-grid th[aria-labelledby]').length, hidden: document.querySelectorAll('#studio thead th [aria-hidden="true"]').length, vh: document.querySelectorAll('#studio thead th .sg-vh').length }));
  check(`no abbr, title or aria-label on a header, anywhere on the page: ${noAbbr.abbr} found; each of the 12 month headers holds a hidden full name (${noAbbr.vh - 1} beside ${noAbbr.hidden} aria-hidden short forms)`, noAbbr.abbr === 0 && noAbbr.hidden === 24, JSON.stringify(noAbbr));
  // no computed value
  const w = wantOf('studio');
  const faults = {};
  for (const sel of STUDIO) faults[sel] = await runAudit(page, sel, w);
  const bakery = await runAudit(page, '#bakery', wantOf('bakery'));
  const sums = fixtures.studio.years.map(y => y.months.reduce((s, v) => s + (v ?? 0), 0));
  const all = [...faults['#studio'], ...faults['#live']];
  check(`no computed value is rendered: the studio table, as written and as drawn by the element, holds the 33 numbers it was given and nothing else (found ${faults['#studio'].length} and ${faults['#live'].length} faults${all.length ? ': ' + all.slice(0, 2).join('; ') : ''}); its row sums ${sums.join(', ')} appear nowhere; the bakery table, with 1,250 and 12,500, holds only its own (${bakery.length} faults)`, !all.length && !bakery.length, JSON.stringify([faults, bakery]));
  // control: a total planted in the live page must read as a fault
  const control = [
    await runAudit(page, '#live', w, () => { const td = document.createElement('td'); td.textContent = '36'; document.querySelector('#live tbody tr').append(td); return () => td.remove(); }),
    await runAudit(page, '#live', w, () => { const foot = document.createElement('tfoot'); foot.innerHTML = '<tr><td>41</td></tr>'; document.querySelector('#live table').append(foot); return () => foot.remove(); }),
  ];
  check(`the measure can fail: a planted total cell reads "${control[0][0]}", a planted footer reads "${control[1][0]}"`, control[0].length > 0 && control[1].length > 0, JSON.stringify(control));
  // no shading
  const gs = {}, inks = {}, cs = {};
  for (const sel of STUDIO) { gs[sel] = await grounds(page, sel); inks[sel] = await inkOf(page, sel); cs[sel] = await page.evaluate(s => [...new Set([...document.querySelectorAll(`${s} tbody td`)].map(t => getComputedStyle(t).backgroundColor + ' ' + getComputedStyle(t).backgroundImage))], sel); }
  const g = gs['#studio'], ink = inks['#studio'];
  check(`no shading ladder: the ground at the corner of all ${g.n} cells is ${g.distinct.length} colour (${g.distinct.join(' / ')}) in the page's table and ${gs['#live'].distinct.length} in the element's, computed backgrounds are ${cs['#studio'].length} kind (${cs['#studio'][0]}) and ${cs['#live'].length}, and every number has the one ink ${ink.join(' / ')}`, STUDIO.every(s => gs[s].n === 36 && gs[s].distinct.length === 1 && cs[s].length === 1 && inks[s].length === 1), JSON.stringify([gs, cs, inks]));
  const shaded = await page.evaluate(() => { document.querySelectorAll('#live tbody td')[7].style.background = 'rgb(200,210,230)'; return true; });
  const g2 = await grounds(page, '#live');
  check(`the shading measure can fail: one cell shaded reads ${g2.distinct.length} colours`, shaded && g2.distinct.length === 2, JSON.stringify(g2));
  await page.evaluate(() => { document.querySelectorAll('#live tbody td')[7].style.background = ''; });
  // no caption of its own
  const caps = {};
  for (const sel of STUDIO) caps[sel] = await page.evaluate(s => { const c = document.querySelector(`${s} caption`), r = c?.getBoundingClientRect(), t = document.querySelector(`${s} table`).getBoundingClientRect(), hr = document.querySelector(s).getBoundingClientRect(); return { has: !!c, box: r ? [Math.round(r.width), Math.round(r.height)] : null, top: Math.round((t.top - hr.top) * 10) / 10 }; }, sel);
  const bt = await readTree(page, '#bakery'), hasCap = await page.evaluate(() => !!document.querySelector('#bakery caption'));
  const capOk = STUDIO.every(s => caps[s].box && caps[s].box[0] <= 1 && caps[s].box[1] <= 1 && caps[s].top === 0 && trees[s].table.named === fixtures.studio.label);
  check(`no caption of its own: the unlabelled table has none and no name in the tree (${JSON.stringify(bt.table)}); the labelled ones have a name for assistive technology ("${tree.table?.named}") and the caption is a ${caps['#studio'].box?.join(' x ')} px clipped box (${caps['#live'].box?.join(' x ')} in the element's), the table's top edge at ${caps['#studio'].top} px from the grid's top`, !hasCap && bt.table.named === null && capOk, JSON.stringify([caps, bt.table, trees]));
  await page.locator('#studio').screenshot({ path: `${SHOTS}quiet-1440-light.png` });
  check('no console or page errors at 1440 px', !errors.length, errors.join(' | '));
  await ctx.close();
}

// ── 2. 390 px: letters, no sideways scroll, tabular figures, the names still the full months ──
{
  const { ctx, page, errors } = await load({ width: 390, height: 900, touch: true });
  const tree = await readTree(page, '#studio'), liveTree = await readTree(page, '#live');
  const wide = await sidewaysScroll(page, 390);
  const geo = await page.evaluate(() => {
    const host = document.querySelector('#studio'), t = host.querySelector('table'), hr = host.getBoundingClientRect(), r = t.getBoundingClientRect();
    const th = [...t.querySelectorAll('thead th')].slice(1);
    const vis = th.map(x => [...x.querySelectorAll('[aria-hidden]')].filter(s => s.getClientRects().length).map(s => s.textContent).join(''));
    const probe = (text) => { const s = document.createElement('span'); s.textContent = text; s.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap'; t.querySelector('td').append(s); const w = s.getBoundingClientRect().width; s.remove(); return w; };
    const td = t.querySelector('td');
    const cells = [...t.querySelectorAll('tbody td')].map(c => c.getBoundingClientRect());
    return { display: getComputedStyle(t).display, hostW: Math.round(hr.width * 10) / 10, tableW: Math.round(r.width * 10) / 10, hostScroll: host.scrollWidth, hostClient: host.clientWidth, vis, tabular: getComputedStyle(td).fontVariantNumeric, w1: probe('1111'), w0: probe('0000'), w8: probe('8888'), cellW: Math.round(Math.min(...cells.map(c => c.width)) * 10) / 10, tabindex: host.getAttribute('tabindex'), cellFont: getComputedStyle(td).fontSize };
  });
  check(`390: the grid is a real table (${geo.display}) ${geo.tableW} px wide in a ${geo.hostW} px box, the page scrolls sideways ${wide.overflow} px and the grid itself ${geo.hostScroll - geo.hostClient} px (scrollWidth ${geo.hostScroll} in ${geo.hostClient}); narrowest cell ${geo.cellW} px at ${geo.cellFont}`, geo.display === 'table' && wide.overflow === 0 && geo.hostScroll <= geo.hostClient && geo.tableW <= geo.hostW + 0.5 && geo.tabindex === null, JSON.stringify([geo, wide]));
  check(`390: the month headers are single letters (${geo.vis.join(' ')}) and the accessible names are still the full months in both tables (${tree.cols.slice(1, 4).join(', ')} ... ${tree.cols[12]})`, geo.vis.join('') === 'JFMAMJJASOND' && tree.cols.slice(1).join() === MONTHS.join() && liveTree.cols.slice(1).join() === MONTHS.join() && tree.rows.join() === '2024,2025,2026', JSON.stringify([geo.vis, tree.cols, liveTree.cols]));
  check(`the figures are tabular: ${geo.tabular}; "1111" is ${f1(geo.w1)} px, "0000" ${f1(geo.w0)} px and "8888" ${f1(geo.w8)} px wide`, /tabular-nums/.test(geo.tabular) && Math.abs(geo.w1 - geo.w0) < 0.05 && Math.abs(geo.w8 - geo.w0) < 0.05, JSON.stringify(geo));
  console.log(`tree (studio, 390 px):\n${tree.tree.split('\n').slice(0, 12).join('\n')}\n  ...`);
  await page.locator('#studio').screenshot({ path: `${SHOTS}quiet-390.png` });
  const big = await page.evaluate(() => { const h = document.querySelector('#bakery'); return { over: h.scrollWidth - h.clientWidth, tabindex: h.getAttribute('tabindex') }; });
  const bigWide = await sidewaysScroll(page, 390);
  check(`390, larger counts (1,250 and 12,500): the page scrolls ${bigWide.overflow} px sideways; the grid that needs the room scrolls inside its own box (${big.over} px, tabindex ${big.tabindex}) instead of squeezing numbers together`, bigWide.overflow === 0 && big.over > 0 && big.tabindex === '0', JSON.stringify([big, bigWide]));
  await page.locator('#bakery').screenshot({ path: `${SHOTS}quiet-390-bakery.png` });
  check('no console or page errors at 390 px', !errors.length, errors.join(' | '));
  await ctx.close();
}

// ── 3. 200% text: nothing overlaps, the page holds, a wide grid scrolls inside itself ──
{
  const probe = async (width, touch) => {
    const { ctx, page } = await load({ width, height: 1000, touch });
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await ready(page); await wait(page, 200);
    const wide = await sidewaysScroll(page, width);
    const m = await page.evaluate(() => {
      const host = document.querySelector('#bakery'), rows = [...host.querySelectorAll('tbody tr')], overlaps = [];
      const box = n => { const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(); return b; };
      rows.forEach((r, i) => { const tds = [...r.cells].filter(c => c.textContent.trim() && !c.classList.contains('sg-mg-blank')); for (let k = 1; k < tds.length; k++) { const a = box(tds[k - 1]), b = box(tds[k]); if (a.right > b.left + 0.5 && tds[k - 1].nextElementSibling === tds[k]) overlaps.push(`${i}:${k}`); } });
      const cut = [...host.querySelectorAll('td, th')].filter(c => c.scrollWidth > c.clientWidth + 1).length;
      const heads = [...host.querySelectorAll('thead th')].slice(1).map(x => [...x.querySelectorAll('[aria-hidden]')].filter(s => s.getClientRects().length).map(s => s.textContent).join(''));
      return { overlaps, cut, over: host.scrollWidth - host.clientWidth, tabindex: host.getAttribute('tabindex'), role: host.getAttribute('role'), name: host.getAttribute('aria-label'), fs: getComputedStyle(host.querySelector('td')).fontSize, heads: heads.join(' ') };
    });
    return { ctx, page, wide, m };
  };
  const a = await probe(1440, false);
  check(`200% text at 1440: cell text is ${a.m.fs}, no two neighbouring numbers overlap (${a.m.overlaps.length}), no cell cuts its words (${a.m.cut}), the page scrolls ${a.wide.overflow} px sideways, the grid ${a.m.over} px; headers ${a.m.heads}`, !a.m.overlaps.length && !a.m.cut && a.wide.overflow === 0 && a.m.over <= 0 && /Jan Feb/.test(a.m.heads), JSON.stringify([a.m, a.wide]));
  await a.ctx.close();
  const b = await probe(390, true);
  check(`200% text at 390: the page scrolls ${b.wide.overflow} px sideways; the grid is ${b.m.over} px wider than its box and scrolls inside itself (tabindex ${b.m.tabindex}); no two numbers overlap (${b.m.overlaps.length}); cell text ${b.m.fs}`, b.wide.overflow === 0 && b.m.over > 0 && b.m.tabindex === '0' && !b.m.overlaps.length, JSON.stringify([b.m, b.wide]));
  const focused = await (async () => {
    await b.page.evaluate(() => { document.querySelector('#bakery').scrollLeft = 0; });
    await b.page.locator('#bakery').focus();
    for (let i = 0; i < 6; i++) await b.page.keyboard.press('ArrowRight');
    await wait(b.page, 250);
    return b.page.evaluate(() => ({ left: document.querySelector('#bakery').scrollLeft, focused: document.activeElement === document.querySelector('#bakery') }));
  })();
  const end = await b.page.evaluate(() => { const host = document.querySelector('#bakery'); host.scrollLeft = host.scrollWidth; const hr = host.getBoundingClientRect(), last = host.querySelector('tbody tr td:last-child').getBoundingClientRect(); return { left: host.scrollLeft, lastIn: last.right <= hr.right + 0.5 && last.left >= hr.left - 0.5 }; });
  check(`200% at 390: the grid takes focus (${focused.focused}), six presses of the right arrow move it to ${focused.left} px, and scrolled to its end (${end.left} px) the last month is inside the box (${end.lastIn})`, focused.focused && focused.left > 0 && end.lastIn, JSON.stringify([focused, end]));
  await b.page.evaluate(() => { document.querySelector('#studio').scrollIntoView(); });
  await b.page.screenshot({ path: `${SHOTS}quiet-390-200pc.png` });
  const v = await axe(b.page);
  check('axe, 390 px, 200% text with the grid scrolling and focused: 0 violations', !v.length, v.join('; '));
  await b.ctx.close();
}

// ── 3b. text spacing (WCAG 1.4.12): line height 1.5, letter spacing 0.12 em, word spacing 0.16 em, applied to everything ──
{
  for (const [width, touch] of [[1440, false], [390, true]]) {
    const { ctx, page } = await load({ width, height: 1000, touch });
    await page.addStyleTag({ content: '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-block-end: 2em !important; }' });
    await ready(page); await wait(page, 200);
    const wide = await sidewaysScroll(page, width);
    const m = await page.evaluate(() => {
      const out = { overlaps: 0, cut: 0, over: [] };
      const box = n => { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect(); };
      for (const host of document.querySelectorAll('sg-month-grid')) {
        for (const r of host.querySelectorAll('tbody tr')) { const cs = [...r.cells].filter(c => c.textContent.trim() && !c.classList.contains('sg-mg-blank') && [...c.getClientRects()].length); for (let k = 1; k < cs.length; k++) if (box(cs[k - 1]).right > box(cs[k]).left + 0.5) out.overlaps++; }
        out.cut += [...host.querySelectorAll('td, th')].filter(c => c.scrollWidth > c.clientWidth + 1).length;
        out.over.push(host.scrollWidth - host.clientWidth);
      }
      return out;
    });
    check(`text spacing at ${width} px (line height 1.5, letters +0.12 em, words +0.16 em): no neighbouring numbers or years overlap (${m.overlaps}), no cell cuts its words (${m.cut}), the page scrolls ${wide.overflow} px sideways; the three grids need ${m.over.map(x => Math.max(0, x)).join(', ')} px of scrolling inside their own boxes`, !m.overlaps && !m.cut && wide.overflow === 0, JSON.stringify([m, wide]));
    if (width === 390) await page.locator('#studio').screenshot({ path: `${SHOTS}quiet-390-spacing.png` });
    await ctx.close();
  }
}

// ── 4. every register, palette and theme: AA on the painted colours, the head rule 3:1 ──
{
  const { ctx, page } = await load({ width: 1000, height: 1000 });
  const bad = []; let cells = 0, minText = 99, minRule = 99;
  for (const palette of palettes) for (const theme of themes) for (const register of registers) {
    await page.evaluate(([p, t, r]) => { const d = document.documentElement; d.dataset.palette = p; d.dataset.theme = t; d.dataset.register = r; }, [palette, theme, register]);
    await page.waitForFunction(r => document.querySelector('#studio').dataset.skin === r, register);
    await wait(page, 60);
    const c = await contrastReport(page, 'sg-month-grid', { floor: 4.5, skip: '[data-never]' });
    const rule = await page.evaluate(() => { const px = c => { const k = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); k.fillStyle = c; k.fillRect(0, 0, 1, 1); return [...k.getImageData(0, 0, 1, 1).data].slice(0, 3); }; const th = document.querySelector('#studio thead th + th'), cs = getComputedStyle(th); let n = document.querySelector('#studio'), bg = null; while (n && !bg) { const b = getComputedStyle(n).backgroundColor; if (!/rgba\(0, 0, 0, 0\)|transparent/.test(b)) bg = b; n = n.parentElement; } return { rule: px(cs.borderBlockEndColor), paper: px(bg ?? '#fff'), width: cs.borderBlockEndWidth }; });
    cells++;
    const tag = `${palette}/${theme}/${register}`;
    if (!c.checked) bad.push(`${tag}: no text read`);
    for (const f of c.failures) bad.push(`${tag}: "${f.text}" ${f.ratio}`);
    const rr = contrastRatio(rule.rule, rule.paper);
    minRule = Math.min(minRule, rr);
    if (rr < 3) bad.push(`${tag}: head rule ${rr.toFixed(2)}:1`);
    if (palette === 'susegad' && theme === 'dark' && register === 'playful') { await page.locator('#studio').screenshot({ path: `${SHOTS}playful-1000-dark.png` }); console.log(`playful dark: ${c.checked} text runs read, head rule ${rr.toFixed(2)}:1 (${rule.rule} on ${rule.paper})`); }
  }
  check(`AA on paper and on dark in ${cells} cells (4 palettes x 2 themes x 3 registers): every number, year and month header (the aria-hidden letters too) 4.5:1 on the painted colours, and the head rule 3:1 (lowest ${minRule.toFixed(2)}:1)`, !bad.length && cells === 24, bad.slice(0, 6).join(' | '));
  await ctx.close();
}

// ── 5. a quiet object: no radius, shadow, filter, transform, transition or animation, in any register; reduced motion ──
{
  const { ctx, page } = await load({ width: 1000, height: 1000 });
  const bad = [];
  for (const register of registers) {
    await page.evaluate(r => { document.documentElement.dataset.register = r; }, register);
    await page.waitForFunction(r => document.querySelector('#studio').dataset.skin === r, register);
    await wait(page);
    const r = await page.evaluate(() => {
      const out = [];
      for (const n of document.querySelectorAll('sg-month-grid, sg-month-grid *')) {
        const cs = getComputedStyle(n);
        if (cs.borderRadius !== '0px' || cs.boxShadow !== 'none' || cs.filter !== 'none' || cs.animationName !== 'none' || parseFloat(cs.transitionDuration) > 0 || cs.transform !== 'none') out.push(`${n.tagName.toLowerCase()}: ${cs.borderRadius} ${cs.boxShadow} ${cs.filter} ${cs.animationName} ${cs.transitionDuration}`);
      }
      return { out, anims: document.getAnimations().length };
    });
    if (r.out.length || r.anims) bad.push(`${register}: ${r.out.slice(0, 2).join(' / ')} ${r.anims} animations`);
  }
  check('no radius, shadow, filter, transform, transition or animation on the grid or anything in it, in quiet, warm and playful', !bad.length, bad.join(' | '));
  await ctx.close();
  const rm = await load({ width: 1000, height: 800, reduced: true }, 'register=playful');
  const still = await rm.page.evaluate(() => document.getAnimations().length);
  check(`reduced motion: ${still} animations running (a grid has none to still)`, still === 0);
  await rm.ctx.close();
}

// ── 6. JavaScript off: the table as written, readable at 390 px ──
{
  const { ctx, page } = await load({ width: 390, height: 900, js: false });
  const n = await page.evaluate(() => ({ defined: !!customElements.get('sg-month-grid'), rows: document.querySelectorAll('#studio tbody tr').length, cols: document.querySelectorAll('#studio thead th').length, skin: document.querySelector('#studio').dataset.skin ?? null, vis: [...document.querySelectorAll('#studio thead th')].slice(1).map(x => [...x.querySelectorAll('[aria-hidden]')].filter(s => s.getClientRects().length).map(s => s.textContent).join('')).join(''), first: [...document.querySelector('#studio tbody tr').cells].map(c => c.textContent.trim()).join(' '), pad: getComputedStyle(document.querySelector('#studio td')).fontSize }));
  const wide = await sidewaysScroll(page, 390);
  const tree = await readTree(page, '#studio');
  const ink = await contrastReport(page, 'sg-month-grid', { floor: 4.5, skip: '[data-never]' });
  check(`JavaScript off, 390 px: the table is on the page as written (${n.rows} year rows, ${n.cols} header cells, first row "${n.first}"), the months read ${n.vis}, the element is not defined (${!n.defined}) and the tree still names the full months (${tree.cols.length === 13 && tree.cols.slice(1).join() === MONTHS.join()}); nothing sideways (${wide.overflow})`,
    n.rows === 3 && n.cols === 13 && !n.defined && n.vis === 'JFMAMJJASOND' && tree.cols.slice(1).join() === MONTHS.join() && wide.overflow === 0 && /^2024 1 3 6 5 4 4 3 2 4 5 3 1/.test(n.first), JSON.stringify([n, wide, tree.cols]));
  check(`JavaScript off: ${ink.checked} text runs AA on paper (${ink.failures.length} below)`, ink.checked >= 40 && !ink.failures.length, JSON.stringify(ink.failures.slice(0, 2)));
  await page.locator('#studio').screenshot({ path: `${SHOTS}nojs-390.png` });
  await ctx.close();
  const v = await axeNoJs(DEMO);
  check('axe without JavaScript: 0 violations', !v.length, v.join('; '));
}

// ── 7. the element: data writes the server's markup, a refused grid says why, a wide grid is reachable ──
{
  const html = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Month grid hostile</title>
<script src="/tools/harness/demo.js"></script><link rel="stylesheet" href="/packages/tokens/tokens.css"><link rel="stylesheet" href="/packages/components/month-grid/month-grid.css"></head>
<body><main><h1>Month grid hostile</h1>
<sg-month-grid id="dat"></sg-month-grid>
<sg-month-grid id="bad"></sg-month-grid>
<sg-month-grid id="big" style="max-inline-size:360px"></sg-month-grid>
<script type="module">
  import '/packages/components/month-grid/month-grid.js';
  window.__invalid = []; document.addEventListener('sg-month-grid-invalid', e => window.__invalid.push(e.detail.reason));
  document.getElementById('dat').data = { label: 'Orders <b>by</b> month', years: [{ year: 2026, months: [12, 1250, null, 0] }] };
  document.getElementById('bad').data = { years: [{ year: 2026, months: ['3'] }] };
  document.getElementById('big').data = { label: 'Large counts', years: [{ year: 2026, months: [1234567, 2345678, 3456789, 4567890, 5678901, 6789012, 7890123, 8901234, 9012345, 1234567, 2345678, 3456789] }] };
  window.__done = true;
</script></main></body></html>`;
  const { ctx, page } = await h.openHtml('month-grid-hostile', html, { width: 800 });
  await page.waitForFunction(() => window.__done === true);
  await wait(page, 300);
  const r = await page.evaluate(() => ({ dat: document.getElementById('dat').innerHTML, bad: document.getElementById('bad').innerHTML, invalid: window.__invalid, big: { over: document.getElementById('big').scrollWidth - document.getElementById('big').clientWidth, tabindex: document.getElementById('big').getAttribute('tabindex'), role: document.getElementById('big').getAttribute('role'), name: document.getElementById('big').getAttribute('aria-label') } }));
  const expected = gridMarkup(gridModel({ label: 'Orders <b>by</b> month', years: [{ year: 2026, months: [12, 1250, null, 0] }] }));
  check('data writes exactly the server\'s markup, with the markup in the label escaped; a refused grid writes nothing and says why', r.dat === expected && !/<b>/.test(r.dat) && r.bad === '' && r.invalid.join() === 'bad-cell', JSON.stringify([r.dat.slice(0, 120), r.bad, r.invalid]));
  check(`a grid wider than its box (${r.big.over} px) is reachable: tabindex ${r.big.tabindex}, role ${r.big.role}, named "${r.big.name}"`, r.big.over > 0 && r.big.tabindex === '0' && r.big.role === 'region' && r.big.name === 'Large counts', JSON.stringify(r.big));
  await ctx.close();
}

// ── 8. axe on the closed page: 390 px playful dark, 1440 px quiet light ──
{
  const { ctx, page } = await load({ width: 390, height: 900, touch: true }, 'register=playful&theme=dark');
  await settle(page);
  const wide = await sidewaysScroll(page, 390);
  const v = await axe(page);
  check(`axe, 390 px, playful dark: 0 violations (nothing sideways: ${wide.overflow})`, !v.length && wide.overflow === 0, v.join('; '));
  await page.locator('#studio').screenshot({ path: `${SHOTS}playful-390-dark.png` });
  await ctx.close();
  const q = await load({ width: 1440, height: 1000 });
  const v2 = await axe(q.page);
  check('axe, 1440 px, quiet light: 0 violations', !v2.length, v2.join('; '));
  await q.page.locator('#studio').screenshot({ path: `${SHOTS}quiet-1440-light-axe.png` });
  await q.ctx.close();
}

if (BREAK && !broke) { console.error(`break "${BREAK}" was never served`); await h.done({ expectRed: true, exit: 2 }); }
await h.done(BREAK ? { expectRed: true } : {});
