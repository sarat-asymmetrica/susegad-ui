// Browser checks for <sg-notice>. Run by hand or with `npm run check`:
//
//   node packages/components/notice/notice.check.mjs
//   node packages/components/notice/notice.check.mjs --engine=webkit
//
// What it proves in a real page, with the controls that let each clause fail:
//  - a tray draws four slips newest first, and the withdrawn slip sits directly beneath its correction at the same width and
//    left edge, at 1440 px and at 390 px (the boxes and the gap are in the clause);
//  - the withdrawn slip is never hidden: struck words (line-through, 4.5:1), the stamp saying Withdrawn and the date, its reasons
//    and source, and the stamp covers no word;
//  - the perforation is drawn (dashes read back from the painted pixels, 3:1 against the paper and the stub);
//  - announced once: 0 at load, 0 after attribute changes and redraws, 1 for a new notice, 2 with a correction, still 2 after a
//    redraw, 3 for a slip swapped into the markup, 3 when the same slip is swapped again, in both announcement paths; the stamp's
//    own landing is cancelled in the task it starts in;
//  - paper: no radius, shadow, filter, transition or animation in any register; AA on paper and on dark in 4 palettes x 2 themes x
//    3 registers on the painted pixels, struck words and stamp included;
//  - JavaScript off at 390 px: both slips, correction above, struck, stamped; text is data; an incomplete notice is one plain line;
//  - 390 px: nothing sideways, 200% text and the 1.4.12 spacing hold; a source link is a 44 px target with a ring; axe closed,
//    with a link focused, dark playful and with JavaScript off (the piece has no open state: nothing opens).

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { harness, settle, tabTo } from '../../../tools/lib/component-check.mjs';
import { sidewaysScroll } from '../../../tools/lib/overflow.mjs';
import { contrastReport, ratio as contrastRatio } from '../../../tools/lib/contrast.mjs';

const h = await harness();
const { check, open, axe, axeNoJs } = h;
const DEMO = '/packages/components/notice/demo.html';
const FIX = '/packages/components/notice/fixtures/';
const here = new URL('./', import.meta.url);
const fixture = JSON.parse(readFileSync(fileURLToPath(new URL('fixtures/notices.json', here)), 'utf8'));
const palettes = ['susegad', 'casa', 'azulejo', 'haldi'], themes = ['light', 'dark'], registers = ['quiet', 'warm', 'playful'];
const wait = (page, ms = 120) => page.evaluate(t => new Promise(r => setTimeout(r, t)), ms);
const TITLES = ['Checkout is at 11 am from 1 December', 'Checkout is at 10 am from 1 December', 'The water tank is cleaned on 14 November', 'The ferry timetable changes on 20 November'];
const dims = r => `${r.w} x ${r.h}`;

// ── the pair: where the correction and the withdrawn slip are, in numbers ──
const pairProbe = (sel = '#tray') => {
  const rect = n => { const r = n.getBoundingClientRect(); return { x: +r.left.toFixed(1), y: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), bottom: +r.bottom.toFixed(1) }; };
  const slips = [...document.querySelectorAll(`${sel} article.sg-notice-slip`)];
  const row = slips.find(s => s.hasAttribute('data-correction'))?.closest('li');
  const cor = row?.querySelector('article[data-correction]'), wd = row?.querySelector('article[data-status="withdrawn"]');
  const visible = n => { const cs = getComputedStyle(n), r = n.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity === 1 && r.width > 50 && r.height > 50 && !n.closest('[hidden]'); };
  return {
    titles: slips.map(s => s.querySelector('.sg-notice-title')?.textContent.trim()),
    all: slips.map(visible),
    cor: cor && rect(cor), wd: wd && rect(wd),
    adjacent: !!cor && cor.nextElementSibling === wd,
    gap: cor && wd ? +(wd.getBoundingClientRect().top - cor.getBoundingClientRect().bottom).toFixed(1) : null,
  };
};
const pairOk = p => !!p.cor && !!p.wd && p.adjacent && p.gap >= 0 && p.gap < 40 && Math.abs(p.cor.w - p.wd.w) < 0.5 && Math.abs(p.cor.x - p.wd.x) < 0.5 && p.all.every(Boolean)
  && JSON.stringify(p.titles) === JSON.stringify(TITLES);
const pairText = p => `correction ${dims(p.cor ?? {})} at y ${p.cor?.y}, withdrawn ${dims(p.wd ?? {})} at y ${p.wd?.y}, gap ${p.gap} px, widths ${p.cor?.w} / ${p.wd?.w}, left ${p.cor?.x} / ${p.wd?.x}`;

// ── the withdrawn slip: strike, stamp, and whether the stamp covers a word ──
const withdrawnProbe = () => {
  const wd = document.querySelector('#tray article[data-status="withdrawn"]');
  const del = wd.querySelector('.sg-notice-title del'), cs = getComputedStyle(del);
  const stamp = wd.querySelector('sg-stamp'), sr = stamp.getBoundingClientRect(), head = wd.querySelector('.sg-notice-head').getBoundingClientRect();
  const hit = [];
  const walker = document.createTreeWalker(wd, NodeFilter.SHOW_TEXT);
  for (let t; (t = walker.nextNode());) {
    if (!t.textContent.trim() || stamp.contains(t)) continue;
    const range = document.createRange(); range.selectNodeContents(t);
    for (const r of range.getClientRects()) if (r.width && r.height && r.left < sr.right && r.right > sr.left && r.top < sr.bottom && r.bottom > sr.top) hit.push(t.textContent.trim().slice(0, 24));
  }
  return {
    line: cs.textDecorationLine, thickness: cs.textDecorationThickness, bodyLine: getComputedStyle(wd.querySelector('.sg-notice-text del')).textDecorationLine,
    struckTitle: del.textContent, stamp: stamp.textContent.replace(/\s+/g, ' ').trim(), stampBox: { x: +sr.left.toFixed(1), y: +sr.top.toFixed(1), w: +sr.width.toFixed(1), h: +sr.height.toFixed(1) },
    inHead: sr.left >= head.left - 0.5 && sr.right <= head.right + 0.5 && sr.top >= head.top - 0.5 && sr.bottom <= head.bottom + 0.5, covers: hit,
    parts: ['.sg-notice-text', '.sg-notice-source a', '.sg-notice-replaced', '.sg-notice-why-head', '.sg-notice-why-list li'].map(q => !!wd.querySelector(q)),
    role: stamp.getAttribute('role'), live: wd.querySelectorAll('[role="status"], [aria-live]').length,
  };
};

// ── the perforation, read from painted pixels: dashes along one row, and their contrast ──
async function perforation(page, sel = '#tray li:first-child article:first-child') {
  const slip = page.locator(sel);
  await slip.scrollIntoViewIfNeeded();
  const at = await slip.evaluate(s => ({ y: s.querySelector('.sg-notice-why').getBoundingClientRect().top - s.getBoundingClientRect().top, css: getComputedStyle(s.querySelector('.sg-notice-why'), '::before').backgroundImage, h: getComputedStyle(s.querySelector('.sg-notice-why'), '::before').height }));
  const { data, info } = await sharp(await slip.screenshot()).raw().toBuffer({ resolveWithObject: true });
  const px = (x, y) => { const i = (y * info.width + x) * info.channels; return [data[i], data[i + 1], data[i + 2]]; };
  const best = { runs: 0, ratio: 1, row: -1, dash: 0 };
  for (let y = Math.max(0, Math.round(at.y) - 3); y < Math.min(info.height, Math.round(at.y) + 3); y++) {
    const xs = [...Array(Math.min(info.width, 400) - 24).keys()].map(i => i + 12);
    const cols = xs.map(x => px(x, y));
    const count = new Map(); for (const c of cols) count.set(c.join(), (count.get(c.join()) ?? 0) + 1);
    const paper = [...count.entries()].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number);
    const d = c => Math.abs(c[0] - paper[0]) + Math.abs(c[1] - paper[1]) + Math.abs(c[2] - paper[2]);
    const ink = cols.reduce((m, c) => (d(c) > d(m) ? c : m), cols[0]);
    let runs = 0, run = 0, longest = 0;
    for (const c of cols) { if (d(c) > d(ink) / 2) { run++; longest = Math.max(longest, run); } else { if (run) runs++; run = 0; } }
    if (run) runs++;
    const r = contrastRatio(ink, paper);
    if (runs > best.runs || (runs === best.runs && r > best.ratio)) Object.assign(best, { runs, ratio: +r.toFixed(2), row: y, dash: longest });
  }
  return { ...best, css: at.css.includes('repeating-linear-gradient'), h: at.h };
}

// ── 1. 1440 px, quiet, light ──
{
  const { ctx, page, errors } = await open(`${DEMO}?register=quiet&theme=light&palette=susegad`, { width: 1440, height: 1000 });
  await settle(page);
  const p = await page.evaluate(pairProbe);
  check(`1440 px quiet light: four slips newest first, the withdrawn slip directly beneath its correction at the same width and left edge: ${pairText(p)}`, pairOk(p), JSON.stringify(p));
  const plant = css => page.evaluate(t => { document.head.append(Object.assign(document.createElement('style'), { id: 'plant', textContent: t })); }, css);
  const unplant = () => page.evaluate(() => document.getElementById('plant')?.remove());
  await plant('sg-notice article[data-status="withdrawn"] { inline-size: 80%; }');
  const squeezed = await page.evaluate(pairProbe);
  await unplant();
  check(`control: a withdrawn slip squeezed to 80% reads ${squeezed.wd.w} against ${squeezed.cor.w} px and fails the same-size clause`, !pairOk(squeezed), pairText(squeezed));
  await plant('sg-notice article[data-status="withdrawn"] { display: none; }');
  const hidden = await page.evaluate(pairProbe);
  await unplant();
  check('control: a withdrawn slip hidden by a stylesheet fails the never-hidden clause', !pairOk(hidden), JSON.stringify(hidden.all));
  const w = await page.evaluate(withdrawnProbe);
  check(`the withdrawn slip: title and text struck (${w.line} ${w.thickness}), stamp reads "${w.stamp}", reasons, source and the replaced line kept`,
    w.line === 'line-through' && w.bodyLine === 'line-through' && w.struckTitle === TITLES[1] && w.stamp === 'Withdrawn 9 Nov 2026' && w.parts.every(Boolean), JSON.stringify(w));
  check(`the stamp sits in the head (${w.stampBox.x},${w.stampBox.y} ${w.stampBox.w} x ${w.stampBox.h}) and covers no word (${w.covers.length} words under it); it is not a live region`, w.inHead && !w.covers.length && w.role === 'none' && w.live === 0, JSON.stringify(w));
  await plant('sg-notice article[data-status="withdrawn"] { position: relative; } sg-notice article[data-status="withdrawn"] sg-stamp { position: absolute; inset-inline-start: 24px; inset-block-start: 70px; }');
  const over = await page.evaluate(withdrawnProbe);
  await unplant();
  check(`control: the stamp laid over the title covers ${over.covers.length} word(s) and fails the covers-no-word clause`, over.covers.length > 0 && !over.inHead);
  const perf = await perforation(page);
  check(`the perforation is drawn: ${perf.runs} dashes of ${perf.dash} px along a ${perf.h} line (row ${perf.row}), ink ${perf.ratio}:1 against the paper (3:1 needed)`, perf.css && perf.runs >= 8 && perf.dash >= 4 && perf.ratio >= 3, JSON.stringify(perf));
  await plant('sg-notice .sg-notice-why::before { display: none; }');
  const none = await perforation(page);
  await unplant();
  check(`control: with the perforation switched off the same read finds ${none.runs} dash(es), so it can fail`, !(none.runs >= 8 && none.ratio >= 3), JSON.stringify(none));

  const ink = await contrastReport(page, 'sg-notice', { floor: 4.5 });
  check(`1440 px quiet light: ${ink.checked} text runs measured on painted colours, ${ink.failures.length} below AA, ${ink.skipped.length} skipped`, ink.checked > 40 && !ink.failures.length && !ink.skipped.length, JSON.stringify(ink.failures.slice(0, 3)) + JSON.stringify(ink.skipped.slice(0, 3)));
  await plant('sg-notice article[data-status="withdrawn"] .sg-notice-text { color: #b4b4b4 !important; }');
  const faint = await contrastReport(page, 'sg-notice', { floor: 4.5 });
  await unplant();
  check(`control: the struck text set in a pale grey reads ${faint.failures[0]?.ratio}:1 and fails AA`, faint.failures.length > 0, JSON.stringify(faint.failures.slice(0, 2)));

  // keyboard: Tab reaches each source link in order, with a ring and a 44 px target
  const links = await page.evaluate(() => [...document.querySelectorAll('#tray .sg-notice-source a')].map(a => a.href));
  const seen = [];
  for (let i = 0; i < links.length; i++) {
    const n = await tabTo(page, '#tray .sg-notice-source a', 12);
    if (!n) break;
    seen.push(await page.evaluate(() => { const a = document.activeElement, r = a.getBoundingClientRect(), cs = getComputedStyle(a), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { href: a.href, h: Math.round(r.height), w: Math.round(r.width), ring: parseFloat(cs.outlineWidth), style: cs.outlineStyle, clear: hit === a || a.contains(hit), name: a.textContent.trim() }; }));
  }
  check(`Tab reaches all ${links.length} source links in order (${seen.map(s => s.name).join(', ')}), each with a ${seen[0]?.ring} px ring, clear of anything over it, and a ${Math.min(...seen.map(s => s.h))} px tall target`,
    links.length === 3 && seen.length === 3 && seen.every((s, i) => s.href === links[i] && s.ring >= 2 && s.style !== 'none' && s.clear && s.h >= 44 && s.w >= 24), JSON.stringify(seen));
  const v = await axe(page);
  check('axe, 1440 px, quiet light, with a source link focused: 0 violations (nothing opens in this piece, so there is no open state)', !v.length, v.join('; '));
  check('no console or page errors on the demo', !errors.length, errors.join(' | '));
  await ctx.close();
}

// ── 2. the phone: 390 px ──
{
  const { ctx, page, errors } = await open(`${DEMO}?register=quiet&theme=light`, { width: 390, height: 900, touch: true });
  await settle(page);
  const p = await page.evaluate(pairProbe);
  check(`390 px quiet light: the withdrawn slip beneath its correction at the same width and left edge: ${pairText(p)}`, pairOk(p), JSON.stringify(p));
  const wide = await sidewaysScroll(page, 390);
  check('390 px: nothing scrolls sideways, nothing clipped to hide it', wide.overflow === 0 && !wide.clipped, JSON.stringify(wide));
  const size = await page.evaluate(() => Math.min(...[...document.querySelectorAll('sg-notice *')].filter(n => [...n.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())).map(n => parseFloat(getComputedStyle(n).fontSize))));
  check(`390 px: the smallest text is ${size.toFixed(1)} px (15 or more)`, size >= 15);
  const w = await page.evaluate(withdrawnProbe);
  check(`390 px: the stamp (${w.stampBox.w} x ${w.stampBox.h}) is in the head and covers no word`, w.inHead && !w.covers.length, JSON.stringify(w));
  // 200% text, then the 1.4.12 spacing: nothing sideways, nothing cut
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await wait(page, 100);
  const big = await sidewaysScroll(page, 390);
  const cut = await page.evaluate(() => [...document.querySelectorAll('sg-notice article, sg-notice .sg-stamp-words')].filter(n => n.scrollWidth > n.clientWidth + 1).map(n => n.className || n.localName));
  check('390 px at 200% text: nothing scrolls sideways and no slip or stamp is wider than its box', big.overflow === 0 && !cut.length, JSON.stringify([big, cut]));
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; document.head.append(Object.assign(document.createElement('style'), { textContent: 'sg-notice * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } sg-notice p { margin-block-end: 2em !important; }' })); });
  await wait(page, 100);
  const spaced = await sidewaysScroll(page, 390);
  const cut2 = await page.evaluate(() => [...document.querySelectorAll('sg-notice article, sg-notice .sg-stamp-words')].filter(n => n.scrollWidth > n.clientWidth + 1).map(n => n.className || n.localName));
  check('390 px with the 1.4.12 text spacing applied: nothing scrolls sideways and nothing is cut', spaced.overflow === 0 && !cut2.length, JSON.stringify([spaced, cut2]));
  check('no console or page errors at 390 px', !errors.length, errors.join(' | '));
  await ctx.close();
}
{
  const { ctx, page } = await open(`${DEMO}?register=playful&theme=dark`, { width: 390, height: 900, touch: true });
  await settle(page);
  const p = await page.evaluate(pairProbe);
  check(`390 px playful dark: the pair still stacks at one width: ${pairText(p)}`, pairOk(p), JSON.stringify(p));
  const v = await axe(page);
  check('axe, 390 px, playful dark: 0 violations', !v.length, v.join('; '));
  const perf = await perforation(page);
  check(`playful dark: the perforation reads ${perf.runs} dashes, ink ${perf.ratio}:1 against the paper`, perf.runs >= 8 && perf.ratio >= 3, JSON.stringify(perf));
  await ctx.close();
}

// ── 3. JavaScript off at 390 px ──
{
  const ctx = await h.context({ viewport: { width: 390, height: 900 }, javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(`${h.server.url}${DEMO}`);
  await page.waitForLoadState('load');
  const p = await page.evaluate(pairProbe);
  const w = await page.evaluate(withdrawnProbe);
  const n = await page.evaluate(() => ({ slips: document.querySelectorAll('article.sg-notice-slip').length, whys: [...document.querySelectorAll('.sg-notice-why-head')].map(x => x.textContent), perf: getComputedStyle(document.querySelector('.sg-notice-why'), '::before').backgroundImage.includes('repeating-linear-gradient'), skinned: document.querySelectorAll('[data-skin]').length }));
  check(`JavaScript off, 390 px: both slips are there, the correction above the struck one at one width: ${pairText(p)}; ${n.slips} slips in the page`, pairOk(p) && n.slips === 5, JSON.stringify([p, n]));
  check(`JavaScript off: the withdrawn slip is struck (${w.line}), stamped "${w.stamp}", the stamp covers ${w.covers.length} words, every slip says "${n.whys[0]}", the perforation is drawn`, w.line === 'line-through' && w.stamp === 'Withdrawn 9 Nov 2026' && !w.covers.length && n.whys.length === 5 && n.whys.every(t => t === 'Why you are seeing this') && n.perf && n.skinned === 0, JSON.stringify([w, n]));
  const wide = await sidewaysScroll(page, 390);
  const ink = await contrastReport(page, 'sg-notice', { floor: 4.5 });
  check(`JavaScript off: nothing sideways, and ${ink.checked} text runs are AA on paper (${ink.failures.length} below)`, wide.overflow === 0 && ink.checked > 40 && !ink.failures.length, JSON.stringify([wide, ink.failures.slice(0, 2)]));
  await ctx.close();
  const v = await axeNoJs(DEMO);
  check('axe without JavaScript: 0 violations', !v.length, v.join('; '));
}

// ── 4. every register, palette and theme: AA on the painted pixels, and the paper rules ──
{
  const { ctx, page } = await open(`${DEMO}?palette=susegad`, { width: 1000, height: 1000 });
  await settle(page);
  let worst = { ratio: 99, at: '' }, runs = 0, bad = [];
  const rules = [];
  for (const palette of palettes) for (const theme of themes) for (const register of registers) {
    await page.evaluate(([p, t, r]) => { const d = document.documentElement; d.dataset.palette = p; d.dataset.theme = t; d.dataset.register = r; }, [palette, theme, register]);
    await page.waitForFunction(r => [...document.querySelectorAll('sg-notice, sg-stamp')].every(s => s.dataset.skin === r), register);
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    const c = await contrastReport(page, 'sg-notice', { floor: 4.5 });
    runs += c.checked;
    if (c.skipped.length) bad.push(`${palette}/${theme}/${register}: ${c.skipped.length} skipped`);
    for (const f of c.failures) bad.push(`${palette}/${theme}/${register}: "${f.text}" ${f.ratio}`);
    if (register === 'quiet' || palette === 'susegad') {
      const r = await page.evaluate(() => {
        const out = { radius: [], shadow: [], filter: [], trans: [], anim: document.getAnimations().length };
        for (const s of document.querySelectorAll('sg-notice')) for (const n of [s, ...s.querySelectorAll('*')]) for (const pe of [null, '::before', '::after']) {
          const cs = getComputedStyle(n, pe);
          if (pe && cs.content === 'none') continue;
          if (cs.display === 'none') continue;
          const tag = (n.className || n.localName) + (pe ?? '');
          if (/[1-9]/.test(cs.borderRadius)) out.radius.push(tag);
          if (cs.boxShadow !== 'none') out.shadow.push(tag);
          if (cs.filter !== 'none') out.filter.push(tag);
          if (/[1-9]/.test(cs.transitionDuration.replace(/0s|0ms|,|\s|\./g, '')) || (cs.animationName !== 'none')) out.trans.push(tag);
        }
        return out;
      });
      rules.push({ palette, theme, register, ...r });
    }
  }
  // the lowest ratio, read separately so the clause can quote it
  const lows = [];
  for (const [palette, theme, register] of [['susegad', 'light', 'quiet'], ['susegad', 'dark', 'playful'], ['haldi', 'dark', 'warm'], ['casa', 'light', 'playful']]) {
    await page.evaluate(([p, t, r]) => { const d = document.documentElement; d.dataset.palette = p; d.dataset.theme = t; d.dataset.register = r; }, [palette, theme, register]);
    await page.waitForFunction(r => [...document.querySelectorAll('sg-notice, sg-stamp')].every(s => s.dataset.skin === r), register);
    const m = await page.evaluate(() => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 1; const g = cv.getContext('2d', { willReadFrequently: true });
      const rgb = c => { g.clearRect(0, 0, 1, 1); g.fillStyle = '#000'; g.fillStyle = c; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data]; };
      const lum = ([r, g2, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g2) + 0.0722 * f(b); };
      const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
      const ground = n => { for (let e = n; e; e = e.parentElement) { const p = rgb(getComputedStyle(e).backgroundColor); if (p[3] > 250) return p; } return rgb(getComputedStyle(document.body).backgroundColor); };
      const out = [];
      for (const q of ['.sg-notice-title del', '.sg-notice-text del', 'sg-stamp .sg-stamp-words > strong', 'sg-stamp .sg-stamp-words > span', '.sg-notice-head', '.sg-notice-source', '.sg-notice-why-head', '.sg-notice-why-list li', '.sg-notice-note p']) for (const n of document.querySelectorAll(`sg-notice ${q}`)) out.push({ q, r: ratio(rgb(getComputedStyle(n).color), ground(n)) });
      return out;
    });
    for (const x of m) lows.push({ ...x, at: `${palette}/${theme}/${register}` });
  }
  const low = lows.reduce((a, b) => (b.r < a.r ? b : a));
  check(`AA on paper and on dark: ${runs} text runs on painted colours in 4 palettes x 2 themes x 3 registers, struck words and the stamp included, none below 4.5:1 (lowest ${low.r.toFixed(2)}:1, ${low.q}, ${low.at})`, runs > 24 * 40 && !bad.length && low.r >= 4.5, bad.slice(0, 4).join('; '));
  check(`paper in every register and theme: no radius, shadow, filter, transition or animation on anything or any pseudo-element, and document.getAnimations() is ${Math.max(...rules.map(r => r.anim))}`,
    rules.every(r => !r.radius.length && !r.shadow.length && !r.filter.length && !r.trans.length && r.anim === 0), JSON.stringify(rules.filter(r => r.radius.length || r.shadow.length || r.filter.length || r.trans.length || r.anim).slice(0, 2)));
  await ctx.close();
}

// ── 5. announced once, in both announcement paths, in each register ──
{
  const html = register => `<!doctype html><html lang="en-GB" data-register="${register}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Notice announce</title>
<script src="/tools/harness/demo.js"></script><link rel="stylesheet" href="/packages/components/stamp/stamp.css"><link rel="stylesheet" href="/packages/components/notice/notice.css"></head>
<body><main><h1>Notice announce</h1><sg-notice id="t" label="New notices"></sg-notice>
<script type="module">
  import '/packages/components/notice/notice.js';
  const f = await (await fetch('${FIX}arriving.json')).json();
  window.__f = f; window.__core = await import('/packages/components/notice/notice.core.js');
  document.getElementById('t').data = f.start;
  window.__done = true;
</script></main></body></html>`;
  const run = async ({ stub, register = 'quiet', broken = false }) => {
    const ctx = await h.context({ viewport: { width: 1000, height: 800 } });
    await ctx.route('**/__check/notice-announce.html', r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html(register) }));
    // broken: the once-rule removed from the core, and the stamp's landing left running; the same moves must then say it more than once and leave an animation going
    if (broken) {
      await ctx.route('**/notice.core.js', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace('for (const i of fresh) told.add(i.key);', '') }); });
      await ctx.route('**/notice/notice.js', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace("s.addEventListener('sg-skin', stop);", '').replace("s.addEventListener('sg-stamp', stop);", '') }); });
    }
    await ctx.addInitScript(({ stub }) => {
      window.__said = []; window.__anims = [];
      if (stub) { const say = function (t) { window.__said.push(t); }; document.ariaNotify = say; Element.prototype.ariaNotify = say; }
      else { delete Document.prototype.ariaNotify; delete Element.prototype.ariaNotify; }
      new MutationObserver(() => { for (const r of document.querySelectorAll('[data-sg-announcer]')) if (r.textContent && window.__last !== r.textContent) { window.__last = r.textContent; window.__said.push('region:' + r.textContent); } }).observe(document, { childList: true, subtree: true, characterData: true });
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (...a) {
        const x = animate.apply(this, a);
        if (this.localName === 'sg-stamp') {
          // the first cancel() call, and whether it came in the task the animation started in (no frame can be painted between: the task is not preempted by load)
          const rec = { anim: x, task: true, sameTask: null }, cancel = x.cancel.bind(x);
          setTimeout(() => { rec.task = false; }, 0);
          x.cancel = () => { if (rec.sameTask === null) rec.sameTask = rec.task; return cancel(); };
          window.__anims.push(rec);
        }
        return x;
      };
    }, { stub });
    const page = await ctx.newPage();
    await page.goto(`${h.server.url}/__check/notice-announce.html`);
    await page.waitForFunction(() => window.__done === true && document.readyState === 'complete');
    await wait(page, 500);
    const n = {};
    const count = () => page.evaluate(() => window.__said.length);
    n.load = await count();
    // attribute changes, reconnects and a redraw of the same notices
    await page.evaluate(() => {
      const t = document.getElementById('t'), f = window.__f;
      for (const [k, v] of [['register', 'warm'], ['label', 'Other name'], ['level', '2'], ['zone', 'Asia/Kolkata'], ['register', 'playful'], ['level', '4']]) t.setAttribute(k, v);
      const parent = t.parentElement;
      for (let i = 0; i < 3; i++) { t.remove(); parent.append(t); }
      t.data = structuredClone(f.start); t.data = structuredClone(f.start);
    });
    await wait(page, 400);
    n.attr = await count();
    await page.evaluate(() => { document.getElementById('t').setAttribute('register', 'quiet'); document.getElementById('t').setAttribute('level', '3'); document.getElementById('t').setAttribute('zone', 'UTC'); });
    await page.evaluate(() => { const t = document.getElementById('t'), f = window.__f; t.data = [f.next, ...f.start]; });
    await wait(page, 400);
    n.notice = await count();
    const afterNotice = await page.evaluate(() => [...window.__said]);
    await page.evaluate(() => { const t = document.getElementById('t'), f = window.__f; t.data = [f.wrong, f.next, { ...f.start[0], status: 'withdrawn', correctedBy: f.wrong.id }]; });
    await wait(page, 600);
    n.correction = await count();
    const anims = await page.evaluate(() => ({ n: window.__anims.length, idle: window.__anims.filter(a => a.anim.playState === 'idle').length, quick: window.__anims.filter(a => a.sameTask === true).length, opacity: getComputedStyle(document.querySelector('#t sg-stamp')).opacity, running: document.getAnimations().length }));
    const afterCorrection = await page.evaluate(() => [...window.__said]);
    if (broken) await wait(page, 2300); // past the announcer's own 2 s repeat window, so only the once-rule could hold the count
    await page.evaluate(() => { const t = document.getElementById('t'); t.data = [...t.data]; t.data = [...t.data]; });
    await wait(page, 400);
    n.redraw = await count();
    // a swap that adds a slip to the markup (the server's own markup)
    const swap = () => page.evaluate(() => {
      const t = document.getElementById('t'), c = window.__core;
      const extra = { id: 'ntc_extra', issued: '2026-11-12', inForceFrom: '2026-11-13', title: 'The bar opens at noon', body: 'The terrace bar opens at noon from 13 November.', source: { name: 'Property manager', date: '2026-11-12' }, why: ['You asked about the bar.'], status: 'live' };
      const li = c.trayMarkup(c.arrange([extra]), { idPrefix: 'x' + Math.random().toString(36).slice(2) + '-' }).match(/<li[\s\S]*<\/li>/)[0];
      t.querySelector('.sg-notice-tray').insertAdjacentHTML('afterbegin', li);
    });
    await swap(); await wait(page, 400);
    n.swap = await count();
    await swap(); await wait(page, 400);
    n.swapAgain = await count();
    // a tray added after load: its notices are the page (silent), unless it says `arrival`
    await page.evaluate(() => {
      const c = window.__core, mk = (id, arrival) => { const el = document.createElement('sg-notice'); if (arrival) el.setAttribute('arrival', ''); el.innerHTML = c.trayMarkup(c.arrange([{ id, issued: '2026-11-12', title: 'Title ' + id, body: 'Body.', source: { name: 'S', date: '2026-11-12' }, why: ['Because.'], status: 'live' }])); document.querySelector('main').append(el); };
      mk('ntc_plain', false);
    });
    await wait(page, 400);
    n.trayAdded = await count();
    await page.evaluate(() => {
      const c = window.__core, el = document.createElement('sg-notice'); el.setAttribute('arrival', '');
      el.innerHTML = c.trayMarkup(c.arrange([{ id: 'ntc_marked', issued: '2026-11-12', title: 'Title marked', body: 'Body.', source: { name: 'S', date: '2026-11-12' }, why: ['Because.'], status: 'live' }]));
      document.querySelector('main').append(el);
    });
    await wait(page, 400);
    n.arrivalTray = await count();
    const said = await page.evaluate(() => [...window.__said]);
    await ctx.close();
    return { n, said, afterNotice, afterCorrection, anims };
  };
  const mutant = await run({ stub: true, broken: true });
  check(`control: with the once-rule removed and the stamp's landing left running, the same moves count ${JSON.stringify(mutant.n)} and ${mutant.anims.n - mutant.anims.quick} of the stamp's ${mutant.anims.n} animation(s) are left to play out instead of being cancelled in their own task, so both can fail`,
    mutant.n.redraw > mutant.n.correction && mutant.n.swapAgain > mutant.n.swap && mutant.anims.quick < mutant.anims.n, JSON.stringify(mutant));
  for (const [name, stub] of [['ariaNotify', true], ['live region', false]]) {
    const r = await run({ stub });
    const n = r.n;
    check(`announced once (${name}): ${n.load} at load, ${n.attr} after 6 attribute changes, 3 reconnects and 2 redraws, ${n.notice} after a new notice, ${n.correction} after a correction lands, ${n.redraw} after redrawing the same notices, ${n.swap} for a slip swapped into the markup, ${n.swapAgain} when it is swapped again`,
      n.load === 0 && n.attr === 0 && n.notice === 1 && n.correction === 2 && n.redraw === 2 && n.swap === 3 && n.swapAgain === 3, JSON.stringify(r.said));
    check(`announced once (${name}): a tray added after load says ${n.trayAdded - n.swapAgain} (its notices are the page), one marked arrival says ${n.arrivalTray - n.trayAdded}`, n.trayAdded === 3 && n.arrivalTray === 4, JSON.stringify(n));
    check(`announced once (${name}): the new notice is one sentence about the notice, and the correction names the notice it withdraws, and not its body`,
      /New notice: The pool closes for repair on 12 November\. In force from 12 Nov 2026\./.test(r.afterNotice[0] ?? '') && r.afterNotice.length === 1
      && /Correction: Fresh towels are left every third day\. It withdraws the notice of 6 Nov 2026\./.test(r.afterCorrection[1] ?? '') && r.afterCorrection.length === 2, JSON.stringify(r.afterCorrection));
  }
  for (const register of registers) {
    const r = await run({ stub: true, register });
    check(`${register}: the stamp that lands with a correction starts ${r.anims.n} animation(s), all ${r.anims.idle} cancelled, ${r.anims.quick} of them in the task they started in (so no frame is painted mid-landing), none running, opacity ${r.anims.opacity}`,
      r.anims.n >= 1 && r.anims.idle === r.anims.n && r.anims.quick === r.anims.n && r.anims.running === 0 && r.anims.opacity === '1', JSON.stringify(r.anims));
  }
}

// ── 6. a tray read as the server wrote it: the markup is adopted, and nothing is announced for the page ──
{
  const { ctx, page } = await open(`${DEMO}?register=warm`);
  await settle(page);
  const r = await page.evaluate(() => ({ slips: document.querySelectorAll('#tray article').length, status: document.querySelectorAll('#tray [role="status"]').length, regions: document.querySelectorAll('[data-sg-announcer]').length, said: [...document.querySelectorAll('[data-sg-announcer]')].map(n => n.textContent) }));
  check('the demo\'s two trays are adopted as written: no announcement at load, no role=status on a slip', r.slips === 4 && r.status === 0 && r.said.every(t => !t), JSON.stringify(r));
  await page.click('#add'); await wait(page, 500);
  const log = await page.evaluate(() => document.getElementById('log').textContent);
  check('the demo\'s Add a notice button adds one slip to a tray that is showing and the tray says it once', /^Told once: New notice: The pool closes for repair/.test(log), log);
  await page.click('#correct'); await wait(page, 500);
  const after = await page.evaluate(() => ({ log: document.getElementById('log').textContent, p: (() => { const slips = [...document.querySelectorAll('#live article')]; return slips.map(s => `${s.dataset.status}:${s.querySelector('.sg-notice-title').textContent.trim()}`); })() }));
  check('Add a correction puts the correction above the slip it withdraws, struck beneath it, and says so once', /Correction: Fresh towels are left every third day/.test(after.log) && after.p.join('|').startsWith('live:Fresh towels are left every third day|withdrawn:Fresh towels are left every second day|live:The pool'), JSON.stringify(after));
  await ctx.close();
}

// ── 7. text is data; an incomplete notice is one plain line; a correction without its note says so in the console ──
{
  const html = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Notice hostile</title>
<script src="/tools/harness/demo.js"></script><link rel="stylesheet" href="/packages/components/stamp/stamp.css"><link rel="stylesheet" href="/packages/components/notice/notice.css"></head>
<body><main><h1>Notice hostile</h1><sg-notice id="t"></sg-notice>
<script type="module">
  import '/packages/components/notice/notice.js';
  const evil = '<img src=x onerror=alert(1)>';
  window.__warn = []; const w = console.warn; console.warn = (...a) => { window.__warn.push(a.join(' ')); };
  document.getElementById('t').data = [
    { id: 'e1', issued: '2026-11-09', title: evil, body: '<b>bold</b> and "quotes"', source: { name: evil, date: '2026-11-01', url: 'javascript:alert(1)' }, why: [evil], status: 'live' },
    { id: 'e2', title: 'No date' },
    { id: 'e3', issued: '2026-11-09', title: 'Too long', body: 'x'.repeat(900), source: { name: 'S', date: '2026-11-01' }, why: ['Because.'], status: 'live' },
    { id: 'e4', issued: '2026-11-08', title: 'A correction with no note', body: 'Body.', source: { name: 'S', date: '2026-11-01' }, why: ['Because.'], status: 'live', correctionOf: 'e5' },
    { id: 'e5', issued: '2026-11-07', title: 'What it corrects', body: 'Body.', source: { name: 'S', date: '2026-11-01' }, why: ['Because.'], status: 'withdrawn', correctedBy: 'e4' },
  ];
  window.__done = true;
</script></main></body></html>`;
  const { ctx, page } = await h.openHtml('notice-hostile', html, { width: 800 });
  await page.waitForFunction(() => window.__done === true);
  const r = await page.evaluate(() => { const t = document.getElementById('t'); return {
    imgs: t.querySelectorAll('img, script, b').length, links: [...t.querySelectorAll('a')].map(a => a.href), text: t.textContent,
    invalid: [...t.querySelectorAll('.sg-notice-invalid')].map(p => [p.dataset.invalid, p.textContent]), slips: t.querySelectorAll('article').length, warn: window.__warn,
  }; });
  check('hostile strings render as text: no img, script or b; the characters are there; the javascript: address is not a link', r.imgs === 0 && r.text.includes('<img src=x onerror=alert(1)>') && r.text.includes('<b>bold</b>') && !r.links.some(l => l.startsWith('javascript')), JSON.stringify(r.links));
  check('an incomplete notice and a too-long one are each one plain line in the tray, naming no field and none of their words; the others are drawn', r.invalid.length === 2 && r.invalid[0][0] === 'incomplete' && r.invalid[1][0] === 'too-long' && !r.invalid.some(i => /No date|Too long|xxx/.test(i[1])) && r.slips === 3, JSON.stringify(r.invalid));
  check('a correction without its note is drawn, and the console says what is missing once', r.warn.length === 1 && /no correctionNote/.test(r.warn[0]), JSON.stringify(r.warn));
  await ctx.close();
}

// ── 8. print: the strike and the stamp survive ──
if (h.engine !== 'chromium') h.skip('print emulation', 'Chromium only here');
else {
  const { ctx, page } = await open(`${DEMO}?register=playful&theme=dark`);
  await settle(page);
  await page.emulateMedia({ media: 'print' });
  const r = await page.evaluate(() => { const wd = document.querySelector('#tray article[data-status="withdrawn"]'); return { line: getComputedStyle(wd.querySelector('del')).textDecorationLine, color: getComputedStyle(wd.querySelector('.sg-notice-text')).color, bg: getComputedStyle(wd).backgroundColor, stamp: wd.querySelector('sg-stamp').textContent.replace(/\s+/g, ' ').trim(), shown: wd.getBoundingClientRect().height > 100 }; });
  check('print: the withdrawn slip keeps its strike, its stamp and its size, in black on white', r.line === 'line-through' && r.color === 'rgb(0, 0, 0)' && /255, 255, 255|0, 0, 0, 0/.test(r.bg) && r.stamp === 'Withdrawn 9 Nov 2026' && r.shown, JSON.stringify(r));
  await ctx.close();
}

await h.done();
