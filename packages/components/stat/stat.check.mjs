// Browser checks for <sg-stat> and <sg-stat-pair>. Run by hand or with `npm run check`:
//
//   node packages/components/stat/stat.check.mjs
//
// What it proves in a real page: a stat writes its figure, unit, label and date and keeps its id; text written by a
// server reads the same with no script; numerals are tabular (and the probe can tell); every text is 18 px or more at 390 px
// and AA on its own ground; nothing moves. And the pair rule, which is the point of the piece: nothing between the two
// stats (no element, no text, no generated content, no rule or fill in the gap, measured in the pixels), no delta,
// arrow or comparative word anywhere in the pair, one colour and one size for both values, equal widths, in every
// register and theme, side by side and stacked. The audit that proves it is pointed at planted pairs first, and
// must go red on each: a delta between them, an arrow in a label, a colour, a size, a rule, a third figure.

import { harness, settle } from '../../../tools/lib/component-check.mjs';
import { sidewaysScroll } from '../../../tools/lib/overflow.mjs';
import { statHtml, lintPairText } from './stat.core.js';

const { check, open, openHtml, axe, axeNoJs, done } = await harness();
const DEMO = '/packages/components/stat/demo.html';

const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// ── in-page helpers, passed as source so they run in the page ──
const IN_PAGE = `
  window.__rgb = (css, under) => {
    const c = (window.__cv ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true }));
    c.clearRect(0, 0, 1, 1);
    if (under) { c.fillStyle = 'rgb(' + under.join(',') + ')'; c.fillRect(0, 0, 1, 1); }
    c.fillStyle = css; c.fillRect(0, 0, 1, 1);
    const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]];
  };
  // the colour behind an element: every ancestor's background laid over the one above it
  window.__ground = el => {
    const chain = []; for (let e = el; e; e = e.parentElement) chain.unshift(getComputedStyle(e).backgroundColor);
    let under = [255, 255, 255]; for (const bg of chain) under = window.__rgb(bg, under); return under;
  };
  window.__pairAudit = pair => {
    const out = [];
    const stats = [...pair.children].filter(e => e.localName === 'sg-stat');
    const between = [...pair.childNodes].filter(n => !(n.nodeType === 3 && !n.textContent.trim()) && n.nodeType !== 8 && !(n.nodeType === 1 && n.localName === 'sg-stat'));
    if (between.length) out.push('something-besides-two-stats');
    if (stats.length !== 2) out.push('not-two-stats');
    const a = stats[0], b = stats[1];
    const texts = [...pair.querySelectorAll('*')].filter(e => !e.children.length).map(e => e.textContent).concat([...pair.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent));
    if (a && b) {
      const va = a.querySelector('[data-part=value]'), vb = b.querySelector('[data-part=value]');
      const key = e => { const s = getComputedStyle(e); return [s.color, s.fontSize, s.fontWeight, s.fontStyle, s.fontFamily, s.fontVariantNumeric].join('|'); };
      if (va && vb && key(va) !== key(vb)) out.push('values-differ');
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      if (Math.abs(ra.width - rb.width) > 1) out.push('widths-differ');
      for (const el of [pair, a, b, ...pair.querySelectorAll('*')]) for (const p of ['::before', '::after']) {
        const c = getComputedStyle(el, p).content; if (c && c !== 'none' && c !== 'normal') { out.push('generated-content'); break; }
      }
    }
    const ps = getComputedStyle(pair);
    if (ps.columnRuleStyle !== 'none' && parseFloat(ps.columnRuleWidth) > 0) out.push('column-rule');
    if (['borderTopStyle', 'borderLeftStyle', 'outlineStyle'].some(k => ps[k] !== 'none') || ps.boxShadow !== 'none') out.push('pair-drawn');
    return { out, texts, side: a && b ? Math.abs(a.getBoundingClientRect().top - b.getBoundingClientRect().top) < 2 : null,
      gap: a && b ? (() => { const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); const side = Math.abs(ra.top - rb.top) < 2;
        return side ? { x: ra.right, y: Math.min(ra.top, rb.top), w: rb.left - ra.right, h: Math.max(ra.height, rb.height) } : { x: Math.min(ra.left, rb.left), y: ra.bottom, w: Math.max(ra.width, rb.width), h: rb.top - ra.bottom }; })() : null };
  };
  window.__tones = async b64 => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data; const set = new Set(); for (let i = 0; i < d.length; i += 4) set.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); return set.size;
  };
`;
const prep = page => page.evaluate(IN_PAGE);

/** The full audit of one pair: structure in the page, text through the library's own lint, the gap in the pixels. Returns violation codes. */
async function audit(page, sel = '#pair') {
  await prep(page);
  const r = await page.evaluate(s => window.__pairAudit(document.querySelector(s)), sel);
  const out = [...r.out];
  if (lintPairText(r.texts).length) out.push('comparing-text');
  if (r.gap && r.gap.w > 0 && r.gap.h > 0) {
    // inset by 2 px: a hairline that ends at the gap's edge leaves one antialiased pixel on its boundary
    const i = Math.min(2, Math.floor(Math.min(r.gap.w, r.gap.h) / 4));
    const shot = await page.screenshot({ clip: { x: r.gap.x + i, y: r.gap.y + i, width: Math.max(1, r.gap.w - 2 * i), height: Math.max(1, r.gap.h - 2 * i) } });
    if ((await page.evaluate(b64 => window.__tones(b64), shot.toString('base64'))) > 1) out.push('something-drawn-in-the-gap');
  }
  return out;
}

// ── 1. axe: closed, both themes and every register; no JavaScript ──
for (const theme of ['light', 'dark']) for (const register of ['quiet', 'warm', 'playful']) {
  const { ctx, page, errors } = await open(`${DEMO}?theme=${theme}&register=${register}`);
  await settle(page);
  const v = await axe(page);
  check(`axe, ${theme}, ${register}: 0 violations`, !v.length, v.join('; '));
  check(`${theme}, ${register}: no console or page errors`, !errors.length, errors.join(' | '));
  await ctx.close();
}
check('axe without JavaScript (the server-written stats): 0 violations', !(await axeNoJs(DEMO)).length);

// ── 2. a stat: figure, unit, label, date; id kept; attribute changes re-render ──
{
  const { ctx, page } = await open(DEMO);
  await settle(page);
  const s = await page.evaluate(() => {
    const h = document.getElementById('hero'), t = e => e?.textContent.replace(/\s+/g, ' ').trim();
    const parts = [...h.querySelectorAll('[data-part]')].map(e => e.dataset.part);
    return { tag: h.localName, id: h.id, parts, label: t(h.querySelector('[data-part=label]')), value: t(h.querySelector('[data-part=value]')), asAt: t(h.querySelector('[data-part=as-at]')), time: h.querySelector('time')?.getAttribute('datetime'),
      ppl: t(document.querySelector('#diesel [data-part=value]')), pplSpoken: t(document.querySelector('#diesel [data-vh]')), pplHidden: document.querySelector('#diesel [data-part=value] > span')?.getAttribute('aria-hidden'),
      undated: document.getElementById('undated').hasAttribute('data-undated'), undatedAsAt: document.querySelector('#undated [data-part=as-at]') === null };
  });
  check('a stat writes its label, value, unit and as-at date, in that order, and keeps its id', s.id === 'hero' && s.parts.join() === 'label,value,as-at' && s.label === 'Cost of a working day' && s.value === '£384' && s.asAt === 'as at 8 Nov 2026' && s.time === '2026-11-08', JSON.stringify(s));
  check('pence a litre: the symbol is hidden from a screen reader and the words are read ("198.58 pence a litre")', s.ppl.startsWith('198.58p/l') && s.pplSpoken === '198.58 pence a litre' && s.pplHidden === 'true', JSON.stringify(s));
  check('a stat with no date says so (data-undated) and invents none', s.undated && s.undatedAsAt);
  await page.evaluate(() => { const h = document.getElementById('hero'); h.setAttribute('value', '401.5'); h.setAttribute('as-at', '2026-12-01'); });
  await page.evaluate(() => new Promise(r => setTimeout(r, 40)));
  const t = await page.evaluate(() => { const w = document.createTreeWalker(document.getElementById('hero'), NodeFilter.SHOW_TEXT), o = []; for (let n = w.nextNode(); n; n = w.nextNode()) if (n.textContent.trim()) o.push(n.textContent.trim()); return o.join(' '); });
  check('changing value and as-at re-renders the text', t === 'Cost of a working day £401.50 as at 1 Dec 2026', t);
  await page.evaluate(() => document.getElementById('hero').setAttribute('value', 'lots'));
  const bad = await page.evaluate(() => { const h = document.getElementById('hero'); return { inv: h.dataset.invalid, text: h.textContent.trim() }; });
  check('a bad value is refused in one plain line, never printed as NaN', bad.inv === 'bad-value' && bad.text === 'Figure unavailable.', JSON.stringify(bad));
  await ctx.close();
}
{
  // a stat without a value attribute (hand-written) is left exactly as written
  const { ctx, page } = await openHtml('stat-handwritten', `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>t</title><link rel="stylesheet" href="/packages/tokens/tokens.css"><link rel="stylesheet" href="/packages/components/stat/stat.css"></head><body><main><sg-stat id="w"><span data-part="label">Mine</span><span data-part="value">£9</span></sg-stat><script type="module" src="/packages/components/stat/stat.js"></script></main></body></html>`);
  await page.waitForFunction(() => customElements.get('sg-stat'));
  await page.evaluate(() => new Promise(r => setTimeout(r, 80)));
  check('a stat with no value attribute keeps the text it was written with', (await page.evaluate(() => document.getElementById('w').innerHTML)) === '<span data-part="label">Mine</span><span data-part="value">£9</span>');
  await ctx.close();
}
{
  // what a server writes with no script is what the element writes: same children, same text
  const raw = await open(DEMO, { js: false });
  const before = await raw.page.evaluate(() => ['srv-a', 'srv-b'].map(i => document.getElementById(i).innerHTML));
  await raw.ctx.close();
  const { ctx, page } = await open(DEMO);
  await settle(page);
  const after = await page.evaluate(() => ['srv-a', 'srv-b'].map(i => document.getElementById(i).innerHTML));
  check('the server-written stats and the element-written ones are the same markup', before[0].length > 40 && before.join('\n') === after.join('\n'), before[0].slice(0, 60));
  const rendered = await page.evaluate(() => document.getElementById('srv-a').outerHTML.replace(/<sg-stat[^>]*>/, '<sg-stat>'));
  check('and with no script the server-written stat already reads in full', before[0].includes('£420') && before[0].includes('as at <time datetime="2026-11-08">8 Nov 2026'), rendered.slice(0, 40));
  await ctx.close();
}

// ── 3. numerals are tabular, and the probe can tell ──
{
  const { ctx, page } = await openHtml('stat-digits', `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>t</title><link rel="stylesheet" href="/packages/tokens/fonts.css"><link rel="stylesheet" href="/packages/tokens/tokens.css"><link rel="stylesheet" href="/packages/components/stat/stat.css"></head><body style="background:var(--sg-surface);font:var(--sg-step-0)/1.5 var(--sg-font-body)"><main>
    <sg-stat id="ones" label="Ones" value="111.11" unit="index" dp="2" as-at="2026-11-08"></sg-stat>
    <sg-stat id="zeros" label="Zeros" value="100.00" unit="index" dp="2" as-at="2026-11-08"></sg-stat>
    <script type="module" src="/packages/components/stat/stat.js"></script></main></body></html>`);
  await page.waitForFunction(() => document.querySelector('#ones [data-part=value]'));
  await page.evaluate(async () => { await document.fonts.load('500 1em ' + getComputedStyle(document.body).fontFamily); await document.fonts.ready; });
  const widths = () => page.evaluate(() => ['ones', 'zeros'].map(id => { const r = document.createRange(); r.selectNodeContents(document.querySelector(`#${id} [data-part=value]`)); return r.getBoundingClientRect().width; }));
  const [w1, w0] = await widths();
  const fv = await page.evaluate(() => getComputedStyle(document.querySelector('#ones [data-part=value]')).fontVariantNumeric);
  check(`tabular numerals: 111.11 and 100.00 are the same width (${w1.toFixed(2)} and ${w0.toFixed(2)} px) and the value says tabular-nums`, Math.abs(w1 - w0) < 0.01 && fv.includes('tabular-nums'), fv);
  await page.addStyleTag({ content: 'sg-stat [data-part=value] { font-variant-numeric: normal !important; }' });
  const [p1, p0] = await widths();
  check(`control: with tabular numerals off the same two are different widths (${p1.toFixed(2)} and ${p0.toFixed(2)} px), so the probe can fail`, Math.abs(p1 - p0) > 1, `${p1} ${p0}`);
  await ctx.close();
}

// ── 4. the pair rule: the audit goes red on every plant, then green on the real thing ──
{
  const pairHtml = (inside, style = '', pairAttrs = '') => `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>t</title><link rel="stylesheet" href="/packages/tokens/fonts.css"><link rel="stylesheet" href="/packages/tokens/tokens.css"><link rel="stylesheet" href="/packages/components/stat/stat.css"><style>body{background:var(--sg-surface);color:var(--sg-text);font:var(--sg-step-0)/1.5 var(--sg-font-body)} ${style}</style></head><body><main style="max-width:46rem;margin:0 auto;padding:16px"><sg-stat-pair id="pair" ${pairAttrs}>${inside}</sg-stat-pair></main></body></html>`;
  const A = { value: 412, unit: 'gbp', label: 'Takings per working day', asAt: '2026-11-08', id: 'a' };
  const B = { value: 384, unit: 'gbp', label: 'Cost of a working day', asAt: '2026-11-08', id: 'b' };
  const clean = [statHtml(A), statHtml(B)].join('\n');
  const plants = [
    ['a clean pair (control)', clean, '', []],
    ['an element between the stats', [statHtml(A), '<p>£28 more</p>', statHtml(B)].join(''), '', ['something-besides-two-stats', 'not-two-stats']],
    ['words between the stats', [statHtml(A), ' difference ', statHtml(B)].join(''), '', ['something-besides-two-stats', 'comparing-text']],
    ['an arrow in a label', [statHtml(A), statHtml({ ...B, label: '▲ ' + B.label })].join(''), '', ['comparing-text']],
    ['a comparative word in a label', [statHtml({ ...A, label: 'Higher than a working day' }), statHtml(B)].join(''), '', ['comparing-text']],
    ['a signed figure in a label', [statHtml(A), statHtml({ ...B, label: B.label + ' (+£28)' })].join(''), '', ['comparing-text']],
    ['a third stat', [statHtml(A), statHtml(B), statHtml({ ...B, id: 'c' })].join(''), '', ['not-two-stats']],
    ['one value in another colour', clean, '#b [data-part=value]{ color: red }', ['values-differ']],
    ['one value a size larger', clean, '#b [data-part=value]{ font-size: 3.4rem }', ['values-differ']],
    ['one value in another weight', clean, '#a [data-part=value]{ font-weight: 700 }', ['values-differ']],
    ['one stat wider than the other', clean, '#a{ grid-column: 1 / -1 }', ['widths-differ']],
    ['a rule between them (column-rule)', clean, 'sg-stat-pair{ column-rule: 3px solid red }', ['column-rule', 'something-drawn-in-the-gap']],
    ['generated text between them', clean, 'sg-stat-pair::after{ content: "vs" }', ['generated-content']],
    ['a divider drawn in the gap', clean, 'sg-stat-pair{ background: linear-gradient(90deg, transparent calc(50% - 2px), red calc(50% - 2px), red calc(50% + 2px), transparent calc(50% + 2px)) }', ['something-drawn-in-the-gap', 'pair-drawn']],
  ];
  for (const [name, inside, style, expect] of plants) {
    // js off: the plant reaches the audit as written, with nothing refusing it first
    const { ctx, page } = await openHtml('stat-plant-' + Math.random().toString(36).slice(2), pairHtml(inside, style), { js: false });
    await page.waitForLoadState('load');
    await page.evaluate(() => document.fonts.ready);
    const got = await audit(page);
    const ok = expect.length ? expect.some(c => got.includes(c)) : got.length === 0;
    check(`audit ${expect.length ? 'goes red' : 'is green'}: ${name}`, ok, got.join(', ') || 'no violations');
    await ctx.close();
  }
}

// ── 5. the pair, real, in every register and theme, side by side and stacked ──
for (const theme of ['light', 'dark']) for (const register of ['quiet', 'warm', 'playful']) for (const width of [1280, 390]) {
  const { ctx, page } = await open(`${DEMO}?theme=${theme}&register=${register}`, { width, height: 1400 });
  await settle(page);
  for (const sel of ['#pair', '#rates', '#server-pair']) {
    const v = await audit(page, sel);
    const r = await page.evaluate(s => { const p = window.__pairAudit(document.querySelector(s)); return p.side; }, sel);
    check(`${theme}, ${register}, ${width} px, ${sel}: nothing between, one colour, one size, equal widths, ${r ? 'side by side' : 'stacked'} (${v.length ? v.join(', ') : 'clean'})`, v.length === 0 && r === (width === 1280));
  }
  await ctx.close();
}

// ── 6. the element refuses a pair that is changed to compare ──
for (const plant of ['delta', 'arrow', 'between', 'third', 'words']) {
  const errors = [];
  const { ctx, page } = await open(`${DEMO}?plant=${plant}`, { errors });
  await settle(page);
  await page.evaluate(() => new Promise(r => setTimeout(r, 60)));
  const s = await page.evaluate(() => {
    const p = document.getElementById('pair'), line = p.querySelector('[data-refusal]');
    return { invalid: p.dataset.invalid, hidden: [...p.querySelectorAll('sg-stat')].every(e => getComputedStyle(e).display === 'none'), line: line?.textContent, lineShown: line ? getComputedStyle(line).display !== 'none' : false };
  });
  const expected = { delta: 'not-two-stats', arrow: 'compares', between: 'not-two-stats', third: 'not-two-stats', words: 'compares' }[plant];
  check(`planted ${plant}: the pair is refused (${expected}), both figures hidden, one plain line shown, one console error`, s.invalid === expected && s.hidden && s.lineShown && /Pair (requires|rejected|unavailable)/.test(s.line) && errors.filter(e => /sg-stat-pair: refused/.test(e)).length === 1, JSON.stringify({ ...s, errors: errors.length }));
  if (plant === 'delta') { const v = await axe(page); check('axe on the refused pair: 0 violations', !v.length, v.join('; ')); }
  await ctx.close();
}
{
  // and a pair put right again shows its figures again
  const { ctx, page } = await open(`${DEMO}?plant=arrow`, { errors: [] });
  await settle(page);
  await page.evaluate(() => document.getElementById('cost').setAttribute('label', 'Cost of a working day'));
  await page.evaluate(() => new Promise(r => setTimeout(r, 60)));
  const s = await page.evaluate(() => ({ invalid: document.getElementById('pair').hasAttribute('data-invalid'), line: !!document.querySelector('#pair [data-refusal]'), shown: getComputedStyle(document.getElementById('took')).display }));
  check('a pair put right is shown again, with no refusal line left', !s.invalid && !s.line && s.shown === 'block', JSON.stringify(s));
  await ctx.close();
}

// ── 7. AA on every text, on its own ground; 18 px at 390 ──
for (const theme of ['light', 'dark']) for (const register of ['quiet', 'warm', 'playful']) for (const width of [1280, 390]) {
  const { ctx, page } = await open(`${DEMO}?theme=${theme}&register=${register}`, { width, height: 1400 });
  await settle(page);
  await prep(page);
  const r = await page.evaluate(() => {
    const out = [], small = [];
    for (const el of document.querySelectorAll('sg-stat *')) {
      if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
      const cs = getComputedStyle(el), bg = window.__ground(el), fg = window.__rgb(cs.color, bg);
      out.push({ part: el.dataset.part ?? el.localName, fg, bg, size: parseFloat(cs.fontSize) });
      small.push(parseFloat(cs.fontSize));
    }
    return { out, min: Math.min(...small) };
  });
  const worst = r.out.map(o => ({ ...o, c: ratio(o.fg, o.bg) })).sort((a, b) => a.c - b.c)[0];
  check(`${theme}, ${register}, ${width} px: every text is AA on its own ground (lowest ${worst.c.toFixed(2)}:1, ${worst.part})`, worst.c >= 4.5);
  if (width === 390) check(`${theme}, ${register}, 390 px: every text is 18 px or more (smallest ${r.min.toFixed(1)} px)`, r.min >= 18);
  await ctx.close();
}

// ── 8. nothing moves; phone width ──
for (const reduced of [false, true]) {
  const { ctx, page } = await open(`${DEMO}?register=playful`, { reduced });
  await settle(page);
  const n = await page.evaluate(() => document.getAnimations().length + [...document.querySelectorAll('sg-stat, sg-stat *, sg-stat-pair')].filter(e => { const cs = getComputedStyle(e); return cs.transitionDuration.split(',').some(d => parseFloat(d) > 0) || cs.animationName !== 'none'; }).length);
  check(`playful${reduced ? ', reduced motion' : ''}: nothing animates or transitions`, n === 0, String(n));
  await ctx.close();
}
for (const width of [320, 390]) for (const register of ['quiet', 'warm', 'playful']) {
  const { ctx, page } = await open(`${DEMO}?register=${register}`, { width });
  await settle(page);
  const o = await sidewaysScroll(page, width);
  check(`${register} at ${width} px: the page does not scroll sideways`, o.scrollWidth <= width, String(o.scrollWidth));
  await ctx.close();
}

await done();
