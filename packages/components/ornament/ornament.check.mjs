// Browser checks for <sg-ornament>. Run by hand or with `npm run check`:
//
//   node packages/components/ornament/ornament.check.mjs
//   node packages/components/ornament/ornament.check.mjs --break=hairline|loop|second|count|reduced   (a planted fault; the named clauses must go red)
//
// What it proves in a real page: with no drawing the piece is a 1 px hairline in a token colour that holds 3:1 on every ground;
// a rule's motif sits on its hairline's centre; a border ends on whole tiles flush to both edges at 390 and 1440 px and refits
// when the width changes; a still draws once (at most 1.2 s), is then cancelled (no running animation 2 s later, nothing loops),
// a second still in the same view is static, a replaced still draws again, and under reduced motion (and in quiet) it is
// complete from the first frame with no animation ever started; the piece is aria-hidden with nothing focusable;
// the demo with JavaScript off still shows hairlines and marks; the demo's text is AA on paper and on dark; axe is clean
// closed, mid-reveal and with JavaScript off.

import sharp from 'sharp';
import { harness } from '../../../tools/lib/component-check.mjs';
import { sidewaysScroll } from '../../../tools/lib/overflow.mjs';
import { repeatPlan, MAX_REVEAL_MS } from './ornament.core.js';

const BREAK = (process.argv.find(a => a.startsWith('--break=')) ?? '').slice(8);
// A planted fault: [the file served, a literal needle in it, what replaces it]
const BREAKS = {
  hairline: ['ornament.css', '--ol-line: var(--sg-ornament-line, var(--sg-rule-strong));', '--ol-line: var(--sg-ornament-line, var(--sg-rule));'],
  loop: ['ornament.js', "const { delay, duration } = plan[i], opts = { delay, duration, easing: ease, fill: 'both' };", "const { delay, duration } = plan[i], opts = { delay, duration, easing: ease, fill: 'both', iterations: Infinity };"],
  second: ['ornament.js', "this.#claimed = kind === 'still' && gate.claim(this.#scope, this, o => o.isConnected);", "this.#claimed = kind === 'still';"],
  count: ['ornament.core.js', 'Math.floor((width + g) / (tile + g))', 'Math.ceil((width + g) / (tile + g))'],
  reduced: ['ornament.core.js', "if (drawn || motion === 'still' || !profile) return 'complete';", "if (drawn || !profile) return 'complete';"],
};
if (BREAK && !BREAKS[BREAK]) { console.error(`unknown --break=${BREAK}`); process.exit(2); }

const h = await harness();
const { check, axe, axeNoJs } = h;
const DEMO = '/packages/components/ornament/demo.html';
const palettes = ['susegad', 'casa', 'azulejo', 'haldi'], themes = ['light', 'dark'], registers = ['quiet', 'warm', 'playful'];
const wait = ms => new Promise(r => setTimeout(r, ms));

// A page with a spy installed before anything runs: every Element.animate call (which ornament it was for) and every
// data-state change on an ornament, with the time it happened.
async function openPage(path, { width = 1280, height = 900, reduced = false, js = true, spy = true } = {}) {
  const errors = [];
  const ctx = await h.context({ viewport: { width, height }, javaScriptEnabled: js, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  if (BREAK) {
    const [file, needle, repl] = BREAKS[BREAK];
    await ctx.route(`**/${file}`, async r => {
      const res = await r.fetch(), text = await res.text();
      if (!text.includes(needle)) { errors.push(`--break=${BREAK}: needle not found in ${file}`); return r.fulfill({ response: res, body: text }); }
      r.fulfill({ response: res, body: text.split(needle).join(repl) }); // every row's needle is a literal in BREAKS above (the mutant guard reads those)
    });
  }
  if (spy && js) await ctx.addInitScript(() => {
    window.__spy = { calls: [], states: [] };
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...a) { window.__spy.calls.push({ id: this.closest?.('sg-ornament')?.id ?? '', at: performance.now() }); return animate.apply(this, a); };
    new MutationObserver(list => { for (const m of list) if (m.target.localName === 'sg-ornament') window.__spy.states.push({ id: m.target.id, state: m.target.dataset.state ?? null, at: performance.now() }); })
      .observe(document, { subtree: true, attributes: true, attributeFilter: ['data-state'] });
  });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${h.server.url}${path}`);
  if (js) await page.waitForFunction(() => window.__ready !== false, null, { timeout: 10000 }).catch(() => errors.push('never ready'));
  return { ctx, page, errors };
}
const frames = (page, n = 2) => page.evaluate(n => new Promise(r => { const f = i => (i ? requestAnimationFrame(() => f(i - 1)) : r()); f(n); }), n);
const setView = (page, p, t, r) => page.evaluate(([p, t, r]) => { const d = document.documentElement; d.dataset.palette = p; d.dataset.theme = t; d.dataset.register = r; }, [p, t, r]);

// ── pixels: where a hairline really is ──
const rgbaOf = async buf => { const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true }); return { data, w: info.width, h: info.height, ch: info.channels }; };
/** The rows, in a column x of a clip, whose colour differs from the colour of the top-left pixel. */
const inkRows = ({ data, w, h: hh, ch }, x) => {
  const at = (px, py) => [0, 1, 2].map(k => data[(py * w + px) * ch + k]);
  const bg = at(x, 0), out = [];
  for (let y = 0; y < hh; y++) { const c = at(x, y); if (Math.abs(c[0] - bg[0]) + Math.abs(c[1] - bg[1]) + Math.abs(c[2] - bg[2]) > 24) out.push(y); }
  return out;
};
const clipOf = async (page, sel) => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: Math.floor(r.left), y: Math.floor(r.top + scrollY), width: Math.ceil(r.width), height: Math.ceil(r.height) }; }, sel);

// ── in-page measuring: text contrast (AA) and the hairline against its ground ──
const measure = () => {
  const px = c => { const k = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); k.clearRect(0, 0, 1, 1); k.fillStyle = c; k.fillRect(0, 0, 1, 1); const [r, g, b, a] = k.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const over = (top, under) => top.slice(0, 3).map((v, i) => v * top[3] + under[i] * (1 - top[3]));
  const ground = el => { const layers = []; let n = el; while (n && n.nodeType === 1) { const c = px(getComputedStyle(n).backgroundColor); if (c[3] > 0) layers.push(c); if (c[3] === 1) break; n = n.parentElement; } let base = [255, 255, 255]; for (const l of layers.reverse()) base = over(l, base); return base; };
  const text = [];
  const walker = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
  for (let t; (t = walker.nextNode());) {
    const el = t.parentElement;
    if (!el || !t.textContent.trim() || el.closest('[aria-hidden="true"]')) continue;
    const cs = getComputedStyle(el), bg = ground(el), ink = over(px(cs.color), bg);
    text.push({ text: t.textContent.trim().slice(0, 28), ratio: ratio(ink, bg) });
  }
  const lines = [];
  for (const el of document.querySelectorAll('sg-ornament[data-art="none"]')) {
    // a plain hairline is the host's own background, or (a still) the default mark's one stroked line
    const mark = el.querySelector('line'), cs = getComputedStyle(mark ?? el), bg = ground(el.parentElement), c = px(mark ? cs.stroke : cs.backgroundColor);
    lines.push({ id: el.id, ratio: ratio(c.slice(0, 3), bg), h: (mark ? mark.ownerSVGElement : el).getBoundingClientRect().height });
  }
  return { text, lines };
};

// ── 1. the default: a hairline, and the contract in the markup ──
{
  const { ctx, page, errors } = await openPage(`${DEMO}?register=quiet&theme=light`, { width: 1440 });
  const d = await page.evaluate(() => {
    const probe = document.createElement('i'); probe.style.color = 'var(--sg-rule-strong)'; document.body.append(probe);
    const token = getComputedStyle(probe).color; probe.remove();
    const el = document.getElementById('plain-rule'), cs = getComputedStyle(el), r = el.getBoundingClientRect();
    return { h: r.height, bg: cs.backgroundColor, token, kids: el.querySelectorAll('svg, img').length, hairVar: getComputedStyle(document.documentElement).getPropertyValue('--sg-hairline').trim() };
  });
  check('no artwork, quiet, light: the plain rule is a 1 px hairline in the rule-strong token colour', d.h === 1 && d.bg === d.token && d.kids === 0, JSON.stringify(d));
  const rows = inkRows(await rgbaOf(await page.screenshot({ clip: await clipOf(page, '#plain-rule') .then(c => ({ ...c, y: c.y - 8, height: c.height + 16 })) })), 80);
  check('no artwork, quiet, light: the screenshot shows exactly one inked row for the hairline', rows.length === 1, `rows ${rows}`);

  const a = await page.evaluate(() => {
    const all = [...document.querySelectorAll('sg-ornament')];
    const focusable = all.flatMap(o => [...o.querySelectorAll('a[href], button, input, select, textarea, [tabindex], [contenteditable]')]);
    return { n: all.length, hidden: all.every(o => o.getAttribute('aria-hidden') === 'true'), focusable: focusable.length, titles: all.flatMap(o => [...o.querySelectorAll('title, desc')]).length, roles: all.filter(o => o.hasAttribute('role') || o.hasAttribute('aria-label')).length };
  });
  check('every ornament is aria-hidden, with nothing focusable inside, no role, no label, no title', a.n >= 9 && a.hidden && a.focusable === 0 && a.titles === 0 && a.roles === 0, JSON.stringify(a));
  const before = await page.evaluate(() => document.activeElement?.localName);
  for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
  const landed = await page.evaluate(() => document.activeElement?.closest('sg-ornament')?.id ?? null);
  check(`Tab four times from ${before}: focus never lands in an ornament`, landed === null, String(landed));

  // the rule: the motif's box against the hairline's centre
  const clip = await clipOf(page, '#rule-sprig');
  const geo = await page.evaluate(() => { const host = document.getElementById('rule-sprig'), t = host.querySelector('.sg-ornament-tile'), hr = host.getBoundingClientRect(), tr = t.getBoundingClientRect(); return { top: tr.top - hr.top, h: tr.height, w: tr.width, hostH: hr.height, hostW: hr.width, left: tr.left - hr.left }; });
  const shot = await rgbaOf(await page.screenshot({ clip }));
  const lineRows = inkRows(shot, Math.round(geo.left / 2)); // a column inside the left hairline, clear of the motif
  const lineCentre = lineRows.length ? lineRows.reduce((s, y) => s + y + 0.5, 0) / lineRows.length : NaN;
  const offset = geo.top + geo.h / 2 - lineCentre;
  check(`rule, 1440 px: the motif's box (${geo.w.toFixed(1)} x ${geo.h.toFixed(1)}) is centred on the hairline: offset ${offset.toFixed(2)} px, hairline ${lineRows.length} px thick`, lineRows.length === 1 && Math.abs(offset) <= 0.6, JSON.stringify({ geo, lineRows }));
  const gaps = await page.evaluate(() => { const host = document.getElementById('rule-sprig'), t = host.querySelector('.sg-ornament-tile').getBoundingClientRect(), r = host.getBoundingClientRect(); return { left: t.left - r.left, right: r.right - t.right }; });
  check(`rule, 1440 px: the motif is horizontally centred (${gaps.left.toFixed(1)} px from the left, ${gaps.right.toFixed(1)} px from the right)`, Math.abs(gaps.left - gaps.right) <= 1, JSON.stringify(gaps));
  const src = await page.evaluate(() => { const i = document.querySelector('#rule-src img'); return { art: document.getElementById('rule-src').dataset.art, ok: !!i && i.naturalWidth > 0, alt: i?.getAttribute('alt') }; });
  check('rule with src: the file is drawn as an img with empty alt', src.art === 'src' && src.ok && src.alt === '', JSON.stringify(src));
  check('quiet: no console error or page error', errors.length === 0, errors.join('; '));
  await ctx.close();
}

// ── 2. the border: whole tiles, flush, at 1440 and 390 px; refit on resize ──
{
  const { ctx, page, errors } = await openPage(`${DEMO}?register=quiet`, { width: 1440 });
  const read = id => page.evaluate(id => {
    const host = document.getElementById(id), tiles = [...host.querySelectorAll('.sg-ornament-tile')].map(t => t.getBoundingClientRect()), hr = host.getBoundingClientRect();
    const track = host.querySelector('.sg-ornament-track');
    const gaps = tiles.slice(1).map((t, i) => t.left - tiles[i].right);
    return { width: host.clientWidth, count: tiles.length, tileW: tiles[0]?.width ?? 0, first: tiles[0] ? tiles[0].left - hr.left : null, last: tiles.length ? hr.right - tiles.at(-1).right : null, minGap: Math.min(...gaps), maxGap: Math.max(...gaps), inside: tiles.every(t => t.left >= hr.left - 0.01 && t.right <= hr.right + 0.01), declared: track.dataset.count, rem: parseFloat(getComputedStyle(document.documentElement).fontSize) };
  }, id);
  for (const [id, w] of [['border-dash', 1440], ['border-narrow', 1440]]) {
    const b = await read(id), plan = repeatPlan(b.width, b.tileW, 0.75 * b.rem);
    check(`border #${id} at ${w} px: ${b.count} whole tiles in ${b.width} px (tile ${b.tileW.toFixed(1)}), first flush (${b.first?.toFixed(2)}), last flush (${b.last?.toFixed(2)}), gaps ${b.minGap.toFixed(1)} to ${b.maxGap.toFixed(1)}`,
      b.count === plan.count && b.inside && Math.abs(b.first) < 0.6 && Math.abs(b.last) < 0.6 && b.minGap >= 0.75 * b.rem - 0.6 && b.maxGap - b.minGap < 0.6, JSON.stringify({ b, plan }));
  }
  const tiny = await read('border-tiny');
  check(`border in a 46 px box: ${tiny.count} tile, inside the box (never clipped)`, tiny.count === 1 && tiny.inside, JSON.stringify(tiny));
  const wide = await read('border-dash');
  // 390 px: the page itself narrows
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(n => document.getElementById('border-dash').querySelectorAll('.sg-ornament-tile').length !== n, wide.count, { timeout: 3000 }).catch(() => {});
  await frames(page);
  const nar = await read('border-dash'), planNar = repeatPlan(nar.width, nar.tileW, 0.75 * nar.rem);
  check(`border refits when the viewport goes from 1440 to 390 px: ${wide.count} tiles, then ${nar.count} (the plan says ${planNar.count}); last repeat ends whole and flush (${nar.last?.toFixed(2)} px from the edge)`,
    nar.count < wide.count && nar.count === planNar.count && nar.inside && Math.abs(nar.first) < 0.6 && Math.abs(nar.last) < 0.6, JSON.stringify(nar));
  const sw = await sidewaysScroll(page, 390);
  check('390 px: nothing sideways, the page has a viewport meta', sw.overflow === 0 && sw.metaViewport, JSON.stringify(sw));
  // 200% text: the root font size doubles, the tile (sized in rem) doubles, the repeat refits
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await page.waitForFunction(w => document.getElementById('border-dash').querySelector('.sg-ornament-tile').getBoundingClientRect().width > w * 1.5, nar.tileW, { timeout: 3000 }).catch(() => {});
  await frames(page);
  const big = await read('border-dash'), planBig = repeatPlan(big.width, big.tileW, 0.75 * big.rem);
  const swBig = await sidewaysScroll(page, 390);
  check(`border at 200% text: the tile goes from ${nar.tileW} to ${big.tileW} px and the repeat refits to ${big.count} whole tiles (the plan says ${planBig.count}), flush at both edges, nothing sideways`,
    big.tileW >= nar.tileW * 1.9 && big.count === planBig.count && big.count < nar.count && big.inside && Math.abs(big.first) < 0.6 && Math.abs(big.last) < 0.6 && swBig.overflow === 0, JSON.stringify({ big, planBig, swBig }));
  check('border: no console error or page error', errors.length === 0, errors.join('; '));
  await ctx.close();
}

// ── 3. the still: draws once, stops, never loops (warm, then the demo's own mark) ──
{
  const { ctx, page, errors } = await openPage(`${DEMO}?register=warm`, { width: 1100 });
  await page.waitForFunction(() => document.getElementById('first').dataset.state === 'complete', null, { timeout: 5000 }).catch(() => {});
  const spy = await page.evaluate(() => window.__spy);
  const of = id => spy.states.filter(s => s.id === id);
  const first = of('first'), seq = first.map(s => s.state);
  const drawing = first.find(s => s.state === 'drawing'), done = first.find(s => s.state === 'complete');
  const took = drawing && done ? done.at - drawing.at : NaN;
  check(`the first still goes waiting, drawing, complete (${seq.join(' > ')}) and the reveal took ${took.toFixed(0)} ms (at most ${MAX_REVEAL_MS} plus a frame)`, seq.join() === 'waiting,drawing,complete' && took > 300 && took <= MAX_REVEAL_MS + 80, JSON.stringify(first));
  const calls = spy.calls.filter(c => c.id === 'first').length;
  check(`the reveal is Web Animations: ${calls} animate() calls for the first still`, calls >= 5, String(calls));
  const during = await (async () => {
    // a fresh still in its own view, caught mid-reveal: what is running, how long each is, whether any repeats
    return page.evaluate(() => new Promise(resolve => {
      const view = document.createElement('div'); view.dataset.sgView = ''; document.body.prepend(view);
      view.innerHTML = '<sg-ornament id="fresh" kind="still" aria-hidden="true"><svg slot="art" viewBox="0 0 40 16" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round"><path d="M3 8h34"/><path d="M12 8c1-4 4-6 8-6"/><path d="M12 8c1 4 4 6 8 6"/></svg></sg-ornament>';
      const el = view.firstElementChild, t0 = performance.now(), out = { events: 0 };
      el.addEventListener('sg-ornament', () => { out.events++; out.tEvent = performance.now() - t0; });
      setTimeout(() => {
        const a = el.getAnimations({ subtree: true });
        // at progress 0 every stroke must sit wholly inside a gap of its dash pattern, or a piece of it shows early (a dot at the end of the stroke)
        const hidden = a.map(x => x.effect.getKeyframes()).filter(k => k[0].strokeDasharray).map(k => { const [d, g] = String(k[0].strokeDasharray).split(/[ ,]+/).map(parseFloat), off = parseFloat(k[0].strokeDashoffset), len = d; return off >= d - 1e-6 && off + len <= d + g + 1e-6; });
        out.mid = { hidden, n: a.length, state: el.dataset.state, iterations: a.map(x => x.effect.getComputedTiming().iterations), ends: a.map(x => x.effect.getComputedTiming().endTime), playing: a.every(x => x.playState === 'running') };
      }, 250);
      setTimeout(() => { const a = el.getAnimations({ subtree: true }); out.after2s = { n: a.length, state: el.dataset.state, drawn: el.drawn }; }, 2400);
      setTimeout(() => { out.after4s = { n: el.getAnimations({ subtree: true }).length, events: out.events }; resolve(out); }, 4200);
    }));
  })();
  const maxEnd = Math.max(...during.mid.ends);
  check(`mid-reveal: ${during.mid.n} animations running, none repeating (iterations ${[...new Set(during.mid.iterations)]}), the longest ends at ${maxEnd.toFixed(0)} ms`, during.mid.n >= 3 && during.mid.iterations.every(i => i === 1) && maxEnd <= MAX_REVEAL_MS && during.mid.state === 'drawing', JSON.stringify(during.mid));
  check(`before a stroke starts it is wholly hidden: ${during.mid.hidden.length} stroked paths, each inside a gap of its dash pattern (no dot at its far end)`, during.mid.hidden.length >= 3 && during.mid.hidden.every(Boolean), JSON.stringify(during.mid.hidden));
  check(`the drawn event fired once, ${(during.tEvent ?? NaN).toFixed(0)} ms after it was added; 2 s later ${during.after2s.n} animations are running; 4 s later ${during.after4s.n}`, during.events === 1 && during.after2s.n === 0 && during.after2s.state === 'complete' && during.after2s.drawn && during.after4s.n === 0, JSON.stringify({ during: [during.after2s, during.after4s] }));
  const settledFirst = await page.evaluate(() => { const el = document.getElementById('first'); const p = el.querySelector('path'); const cs = getComputedStyle(p); return { n: el.getAnimations({ subtree: true }).length, dash: cs.strokeDasharray, off: cs.strokeDashoffset, vis: getComputedStyle(el.querySelector('.sg-ornament-track')).visibility, w: p.getBoundingClientRect().width }; });
  check('the demo\'s first still 2 s on: nothing running, the stroke is plain (no dash), the mark is visible', settledFirst.n === 0 && settledFirst.dash === 'none' && settledFirst.vis === 'visible' && settledFirst.w > 10, JSON.stringify(settledFirst));

  // the second still in the same view is static
  const second = of('second').map(s => s.state), secondCalls = spy.calls.filter(c => c.id === 'second' || c.id === 'plain-still').length;
  const sec = await page.evaluate(() => { const e = document.getElementById('second'); return { state: e.dataset.state, n: e.getAnimations({ subtree: true }).length, vis: getComputedStyle(e.querySelector('.sg-ornament-track')).visibility, w: e.querySelector('path').getBoundingClientRect().width }; });
  check(`a second still in the same view is a plain static mark: states ${second.join('>') || 'static'}, ${secondCalls} animate() calls, visible at once`, sec.state === 'static' && secondCalls === 0 && sec.n === 0 && sec.vis === 'visible' && sec.w > 10 && !second.includes('waiting') && !second.includes('drawing'), JSON.stringify({ second, sec }));

  // a still in its own view draws, even though the document's first already has; a replaced still draws again
  check('a still inside its own [data-sg-view] draws, though the document already has a still (it ran above)', during.mid.state === 'drawing' && during.events === 1, JSON.stringify(during.mid.state));
  const replaced = await page.evaluate(() => new Promise(resolve => {
    document.getElementById('first').remove();
    const n = document.createElement('sg-ornament'); n.id = 'replacement'; n.setAttribute('kind', 'still'); n.setAttribute('aria-hidden', 'true');
    n.innerHTML = '<svg slot="art" viewBox="0 0 24 12" fill="none" stroke="currentColor"><path d="M1 6c2.5-4 5.500-4 8 0"/></svg>';
    document.querySelector('#loading').append(n);
    setTimeout(() => resolve({ state: n.dataset.state, n: n.getAnimations({ subtree: true }).length }), 300);
  }));
  check('when the still that owned the view is removed, a new one in the view draws', replaced.state === 'drawing' && replaced.n >= 1, JSON.stringify(replaced));

  // a src still reveals by wipe, then is cancelled
  const wipe = await page.evaluate(() => new Promise(resolve => {
    const view = document.createElement('div'); view.dataset.sgView = ''; document.body.prepend(view);
    const n = document.createElement('sg-ornament'); n.setAttribute('kind', 'still'); n.setAttribute('src', '/packages/components/ornament/fixtures/sprig.svg'); view.append(n);
    setTimeout(() => { const a = n.getAnimations({ subtree: true }); const kf = a[0]?.effect.getKeyframes()[0] ?? {}; resolve({ n: a.length, clip: kf.clipPath ?? null, state: n.dataset.state, setAfter: null }); }, 300);
    setTimeout(() => {}, 0);
  }));
  check('a still made from a src image is revealed by a wipe (clip-path), not a stroke', wipe.n === 1 && /inset/.test(wipe.clip ?? '') && wipe.state === 'drawing', JSON.stringify(wipe));

  // a missing file is a hairline again
  const missing = await page.evaluate(() => new Promise(resolve => {
    const n = document.createElement('sg-ornament'); n.setAttribute('src', '/packages/components/ornament/fixtures/does-not-exist.svg'); document.querySelector('main').append(n);
    const t = setInterval(() => { if (n.dataset.art === 'none') { clearInterval(t); const r = n.getBoundingClientRect(); resolve({ art: n.dataset.art, h: r.height, imgs: n.querySelectorAll('img').length }); } }, 50);
    setTimeout(() => { clearInterval(t); resolve({ art: n.dataset.art }); }, 3000);
  }));
  check('a src that does not load falls back to the plain hairline', missing.art === 'none' && missing.h === 1 && missing.imgs === 0, JSON.stringify(missing));
  check('still: no page error (a failed image request is expected above)', errors.every(e => /Failed to load resource|404/.test(e)), errors.join('; '));
  await ctx.close();
}

// ── 4. playful settles once, quiet shows it complete, reduced motion never moves ──
{
  const cases = [['playful', false], ['quiet', false], ['warm', true], ['playful', true]];
  for (const [register, reduced] of cases) {
    const { ctx, page } = await openPage(`${DEMO}?register=${register}`, { width: 1100, reduced });
    await wait(register === 'playful' && !reduced ? 1500 : 500);
    const spy = await page.evaluate(() => window.__spy);
    const seq = spy.states.filter(s => s.id === 'first').map(s => s.state), calls = spy.calls.filter(c => c.id === 'first').length;
    const s = await page.evaluate(() => { const el = document.getElementById('first'), p = el.querySelector('path'); return { state: el.dataset.state, n: el.getAnimations({ subtree: true }).length, dash: getComputedStyle(p).strokeDasharray, vis: getComputedStyle(el.querySelector('.sg-ornament-track')).visibility, w: p.getBoundingClientRect().width }; });
    if (register === 'playful' && !reduced) {
      check(`playful: one reveal, then done (${seq.join(' > ')}), ${calls} animate() calls including the settle, nothing running after`, seq.join() === 'waiting,drawing,complete' && calls >= 6 && s.n === 0 && s.state === 'complete', JSON.stringify({ seq, s }));
    } else {
      const label = reduced ? `reduced motion (${register})` : 'quiet';
      check(`${label}: the still is complete from the first state change (${seq.join(' > ') || 'never set to waiting'}), no animation was ever started, the mark is drawn`, !seq.includes('waiting') && !seq.includes('drawing') && calls === 0 && s.state === 'complete' && s.n === 0 && s.dash === 'none' && s.vis === 'visible' && s.w > 10, JSON.stringify({ seq, calls, s }));
    }
    await ctx.close();
  }
}

// ── 5. AA text and a visible hairline, on paper and on dark, in every register ──
{
  const { ctx, page } = await openPage(`${DEMO}`, { width: 1100, spy: false });
  let worstText = Infinity, worstTextAt = '', worstLine = Infinity, worstLineAt = '', lineHeights = new Set(), nLines = 0;
  for (const p of palettes) for (const t of themes) for (const r of registers) {
    await setView(page, p, t, r);
    await page.waitForFunction(r => [...document.querySelectorAll('sg-ornament')].every(s => s.dataset.skin === r), r);
    await frames(page);
    const m = await page.evaluate(measure);
    for (const x of m.text) if (x.ratio < worstText) { worstText = x.ratio; worstTextAt = `${p} ${t} ${r}: "${x.text}"`; }
    for (const x of m.lines) { nLines++; lineHeights.add(x.h); if (x.ratio < worstLine) { worstLine = x.ratio; worstLineAt = `${p} ${t} ${r}: #${x.id}`; } }
  }
  check(`demo text is AA on paper and on dark: ${worstText.toFixed(2)}:1 at the lowest (${worstTextAt}), 24 views`, worstText >= 4.5, worstTextAt);
  check(`the plain hairline is visible on paper and on dark: ${worstLine.toFixed(2)}:1 against its ground at the lowest (${worstLineAt}), ${nLines} readings, heights ${[...lineHeights]}`, worstLine >= 3 && nLines >= 72 && [...lineHeights].every(v => v === 1), worstLineAt);
  await ctx.close();
}

// ── 6. JavaScript off: hairlines and marks are still there ──
{
  const { ctx, page } = await openPage(DEMO, { width: 1100, js: false });
  await page.waitForLoadState('load');
  await page.evaluate(() => document.fonts.ready); // the fonts swap in after load and move everything: measure after them
  await wait(300); // no script runs here, so no requestAnimationFrame to wait on
  const o = await page.evaluate(() => {
    const box = id => { const r = document.getElementById(id).getBoundingClientRect(); return { w: r.width, h: r.height }; };
    const bg = id => getComputedStyle(document.getElementById(id)).backgroundColor;
    const art = id => { const s = document.querySelector(`#${id} svg, #${id} img`); const r = s?.getBoundingClientRect(); return r ? { w: r.width, h: r.height, vis: getComputedStyle(s).visibility } : null; };
    return {
      upgraded: !!customElements.get('sg-ornament'),
      plainRule: { ...box('plain-rule'), bg: bg('plain-rule') }, plainBorder: { ...box('plain-border'), bg: bg('plain-border') }, plainStill: { ...box('plain-still'), bg: bg('plain-still') },
      ruleArt: art('rule-sprig'), borderArt: art('border-dash'), stillArt: art('first'), stillState: document.getElementById('first').dataset.state ?? null,
      ruleFlex: getComputedStyle(document.getElementById('rule-sprig')).display,
    };
  });
  const seen = v => v && v.w > 1 && v.h >= 1;
  check('JavaScript off: the plain rule, border and still are hairlines (1 px, painted)', !o.upgraded && o.plainRule.h === 1 && o.plainBorder.h === 1 && o.plainStill.h === 1 && o.plainStill.w === 64 && [o.plainRule, o.plainBorder, o.plainStill].every(x => x.bg !== 'rgba(0, 0, 0, 0)'), JSON.stringify(o));
  check('JavaScript off: the rule keeps its drawing on a hairline, the border shows a tile, the still shows its mark complete', seen(o.ruleArt) && o.ruleFlex === 'flex' && seen(o.borderArt) && seen(o.stillArt) && o.stillArt.vis === 'visible' && o.stillState === null, JSON.stringify(o));
  const clip = await clipOf(page, '#rule-sprig');
  const rows = inkRows(await rgbaOf(await page.screenshot({ clip })), clip.width - 30);
  check(`JavaScript off: the screenshot shows the hairline right of the rule's motif (${rows.length} inked row at 30 px from the right edge)`, rows.length === 1, `rows ${rows}`);
  const v = await axeNoJs(DEMO, { width: 1100 });
  check('axe with JavaScript off: 0 violations', !v.length, v.join('; '));
  await ctx.close();
}

// ── 7. axe: closed, and mid-reveal ──
{
  const { ctx, page } = await openPage(`${DEMO}?register=warm`, { width: 1100 });
  await page.evaluate(() => {
    const view = document.createElement('div'); view.dataset.sgView = ''; document.querySelector('main').prepend(view);
    view.innerHTML = '<sg-ornament kind="still" aria-hidden="true"><svg slot="art" viewBox="0 0 40 16" fill="none" stroke="currentColor"><path d="M3 8h34"/></svg></sg-ornament>';
  });
  await wait(250);
  const mid = await page.evaluate(() => document.querySelector('[data-sg-view] sg-ornament').dataset.state);
  const v1 = await axe(page);
  check(`axe, warm, with a still mid-reveal (${mid}): 0 violations`, mid === 'drawing' && !v1.length, v1.join('; ') || mid);
  await wait(1500);
  await setView(page, 'susegad', 'dark', 'playful');
  await frames(page, 3);
  const v2 = await axe(page);
  check('axe, playful, dark, everything drawn: 0 violations', !v2.length, v2.join('; '));
  await ctx.close();
}

await h.done({ expectRed: !!BREAK });
