// Browser checks for <sg-series-row>. Run by hand or with `npm run check`:
//
//   node packages/components/series-row/series-row.check.mjs
//
// What it proves in a real page: a row inside an <li> writes its label, value with unit, change with arrow, sign and
// words, "since", source with retrieval date and "follows" (or "no public line yet"); a server-written row is the same
// markup the element writes and reads in full with no script; a rise and a fall are the same size, weight and colour,
// in every register and theme (and the probe goes red when a colour is planted); numerals are tabular and the probe
// can tell; a hand on the value holds; every text is AA on its own ground and 18 px or more at 390 px; an undated
// change is withheld; an unsafe link is dropped; nothing moves; axe passes closed, in every register and theme, and without script.

import { harness, settle, tab, tabWalk } from '../../../tools/lib/component-check.mjs';
import { sidewaysScroll } from '../../../tools/lib/overflow.mjs';
import { rowHtml } from './series-row.core.js';

const { check, open, openHtml, axe, axeNoJs, done } = await harness();
const DEMO = '/packages/components/series-row/demo.html';
const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const wait = (page, ms = 60) => page.evaluate(t => new Promise(r => setTimeout(r, t)), ms);

const IN_PAGE = `
  window.__rgb = (css, under) => {
    const c = (window.__cv ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true }));
    c.clearRect(0, 0, 1, 1);
    if (under) { c.fillStyle = 'rgb(' + under.join(',') + ')'; c.fillRect(0, 0, 1, 1); }
    c.fillStyle = css; c.fillRect(0, 0, 1, 1);
    const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]];
  };
  window.__ground = el => {
    const chain = []; for (let e = el; e; e = e.parentElement) chain.unshift(getComputedStyle(e).backgroundColor);
    let under = [255, 255, 255]; for (const bg of chain) under = window.__rgb(bg, under); return under;
  };
  // how a change looks: everything a rise and a fall could differ in
  window.__look = row => {
    const pick = e => { const s = getComputedStyle(e); return { color: s.color, size: s.fontSize, weight: s.fontWeight, style: s.fontStyle, family: s.fontFamily, deco: s.textDecorationLine, bg: s.backgroundColor, opacity: s.opacity, tab: s.fontVariantNumeric }; };
    const ch = row.querySelector('[data-part=change]'), ar = row.querySelector('[data-part=arrow]'), since = row.querySelector('[data-part=since]');
    return { change: pick(ch), arrow: pick(ar), since: pick(since), arrowBox: [ar.getBoundingClientRect().width, ar.getBoundingClientRect().height], changeHeight: ch.getBoundingClientRect().height };
  };
`;
const prep = page => page.evaluate(IN_PAGE);
/** The ways a rise and a fall differ in how they look. Empty means they look alike. */
async function alike(page, upSel, downSel) {
  await prep(page);
  const [u, d] = await page.evaluate(([a, b]) => [window.__look(document.querySelector(a)), window.__look(document.querySelector(b))], [upSel, downSel]);
  const out = [];
  for (const part of ['change', 'arrow', 'since']) for (const k of Object.keys(u[part])) if (u[part][k] !== d[part][k]) out.push(`${part}.${k}`);
  if (Math.abs(u.arrowBox[0] - d.arrowBox[0]) > 0.5 || Math.abs(u.arrowBox[1] - d.arrowBox[1]) > 0.5) out.push('arrow-box');
  if (Math.abs(u.changeHeight - d.changeHeight) > 0.5) out.push('change-height');
  return out;
}
const pageOf = (rows, extraStyle = '', extraHead = '') => `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>t</title><link rel="stylesheet" href="/packages/tokens/fonts.css"><link rel="stylesheet" href="/packages/tokens/tokens.css"><link rel="stylesheet" href="/packages/components/hand/hand.css"><link rel="stylesheet" href="/packages/components/series-row/series-row.css">${extraHead}<style>body{background:var(--sg-surface);color:var(--sg-text);font:var(--sg-step-0)/1.5 var(--sg-font-body);margin:0} main{max-width:46rem;margin:0 auto;padding:16px} ul{list-style:none;margin:0;padding:0} ${extraStyle}</style></head><body><main><ul>${rows}</ul></main><script type="module" src="/packages/components/hand/hand.js"></script><script type="module" src="/packages/components/series-row/series-row.js"></script></body></html>`;
const li = h => `<li>${h}</li>`;
const fonts = page => page.evaluate(async () => { await document.fonts.load('500 1em ' + getComputedStyle(document.body).fontFamily); await document.fonts.ready; });

// ── 1. axe: closed, both themes and every register; no JavaScript ──
for (const theme of ['light', 'dark']) for (const register of ['quiet', 'warm', 'playful']) {
  const { ctx, page, errors } = await open(`${DEMO}?theme=${theme}&register=${register}`);
  await settle(page);
  const v = await axe(page);
  check(`axe, ${theme}, ${register}: 0 violations`, !v.length, v.join('; '));
  check(`${theme}, ${register}: no console or page errors`, !errors.length, errors.join(' | '));
  await ctx.close();
}
check('axe without JavaScript (the server-written rows): 0 violations', !(await axeNoJs(DEMO)).length);

// ── 2. a row in a list ──
{
  const { ctx, page } = await open(DEMO);
  await settle(page);
  const s = await page.evaluate(() => {
    const t = e => e?.textContent.replace(/\s+/g, ' ').trim();
    const row = document.getElementById('diesel'), parts = [...row.children].map(e => e.dataset.part);
    const links = [...row.querySelectorAll('a')].map(a => [a.textContent, a.href]);
    return {
      inLi: row.parentElement.localName === 'li' && row.parentElement.parentElement.localName === 'ul', lis: document.querySelectorAll('#list > li').length,
      id: row.id, parts, label: t(row.querySelector('[data-part=label]')), value: t(row.querySelector('[data-part=value]')),
      change: t(row.querySelector('[data-part=change] [aria-hidden]')), words: t(row.querySelector('[data-part=change] [data-vh]')), since: t(row.querySelector('[data-part=since]')), sinceIso: row.querySelector('[data-part=since] time').dateTime,
      source: t(row.querySelector('[data-part=source]')), retrieved: row.querySelector('[data-part=source] time').dateTime, links,
      follows: t(row.querySelector('[data-part=follows]')),
      none: t(document.querySelector('#insurance [data-part=follows]')), noneNoLink: !document.querySelector('#insurance [data-part=follows] a'),
      flat: t(document.querySelector('#insurance [data-part=change]')), flatArrow: !!document.querySelector('#insurance [data-part=arrow]'),
      noFollows: !document.querySelector('#rise [data-part=follows]'),
    };
  });
  check('a row sits in an <li> of a <ul>, and keeps its id', s.inLi && s.lis === 3 && s.id === 'diesel', JSON.stringify(s));
  check('it writes label, value, trend, source and follows, in that order', s.parts.join() === 'label,value,trend,source,follows', s.parts.join());
  check('value with unit: "198.58p/l"; change with arrow, sign and unit: "▼ −1.2p/l"; read as "down 1.2 pence a litre"', s.value.startsWith('198.58p/l') && s.change === '▼ −1.2p/l' && s.words === 'down 1.2 pence a litre', `${s.value} | ${s.change} | ${s.words}`);
  check('"since 5 Oct 2026" with a datetime; source and its retrieval date with a datetime', s.since === 'since 5 Oct 2026' && s.sinceIso === '2026-10-05' && s.source === 'Source: DESNZ weekly road fuel prices, retrieved 8 Nov 2026' && s.retrieved === '2026-11-08', `${s.since} | ${s.source}`);
  check('"follows: DESNZ diesel" is a link, and so is the source', s.follows === 'follows: DESNZ diesel' && s.links.length === 2 && s.links.every(([, h]) => h.startsWith('https://www.gov.uk/')), JSON.stringify(s.links));
  check('the fallback text: "No public source yet", with no link', s.none === 'No public source yet' && s.noneNoLink);
  check('no change is the words "no change", with no arrow', s.flat === 'no change' && !s.flatArrow, s.flat);
  check('a row with no "follows" shows no follows line at all', s.noFollows);
  await ctx.close();
}
{
  // what a server writes with no script is what the element writes
  const raw = await open(DEMO, { js: false });
  const before = await raw.page.evaluate(() => ['srv-diesel', 'srv-fixings'].map(i => document.getElementById(i).innerHTML));
  await raw.ctx.close();
  const { ctx, page } = await open(DEMO);
  await settle(page);
  const after = await page.evaluate(() => ['srv-diesel', 'srv-fixings'].map(i => document.getElementById(i).innerHTML));
  check('the server-written rows and the element-written ones are the same markup', before[0].length > 200 && before.join('\n') === after.join('\n'), `${before[0].length} chars`);
  check('and with no script the server-written row already reads in full', before[0].includes('198.58p/l') && before[0].includes('since <time datetime="2026-10-05">5 Oct 2026') && before[0].includes('retrieved <time datetime="2026-11-08">'));
  await ctx.close();
}

// ── 3. a rise and a fall are alike: every register, both themes, two widths; the probe can fail ──
for (const theme of ['light', 'dark']) for (const register of ['quiet', 'warm', 'playful']) for (const width of [1280, 390]) {
  const { ctx, page } = await open(`${DEMO}?theme=${theme}&register=${register}`, { width, height: 1500 });
  await settle(page);
  await fonts(page);
  const v = await alike(page, '#rise', '#fall');
  check(`${theme}, ${register}, ${width} px: a rise and a fall have the same size, weight, colour and arrow box (${v.length ? v.join(', ') : 'alike'})`, v.length === 0);
  await ctx.close();
}
{
  const plants = [
    ['a colour on the rising arrow', '#rise [data-part=arrow] { color: green }', ['arrow.color']],
    ['a colour on the falling change', '#fall [data-part=change] { color: red }', ['change.color']],
    ['a larger fall', '#fall [data-part=change] { font-size: 1.4em }', ['change.size']],
    ['a bold rise', '#rise [data-part=change] { font-weight: 700 }', ['change.weight']],
    ['a tinted fall', '#fall [data-part=change] { background: #fdd }', ['change.bg']],
  ];
  const rows = li(rowHtml({ id: 'rise', label: 'Rise', value: 6.63, unit: 'pct', change: 0.4, changeUnit: 'pt', since: '2026-05-01', source: 'S', retrieved: '2026-11-08' })) + li(rowHtml({ id: 'fall', label: 'Fall', value: 6.63, unit: 'pct', change: -0.4, changeUnit: 'pt', since: '2026-05-01', source: 'S', retrieved: '2026-11-08' }));
  for (const [name, style, expect] of [['clean (control)', '', []], ...plants]) {
    const { ctx, page } = await openHtml('sr-plant-' + Math.random().toString(36).slice(2), pageOf(rows, style));
    await page.waitForFunction(() => customElements.get('sg-series-row')); await wait(page); await fonts(page);
    const v = await alike(page, '#rise', '#fall');
    check(`probe ${expect.length ? 'goes red' : 'is green'}: ${name}`, expect.length ? expect.every(c => v.includes(c)) : v.length === 0, v.join(', ') || 'alike');
    await ctx.close();
  }
}

// ── 4. tabular numerals, and the probe can tell ──
{
  const { ctx, page } = await open(DEMO);
  await settle(page); await fonts(page);
  const w = (id, part) => page.evaluate(([i, p]) => { const r = document.createRange(); r.selectNodeContents(document.querySelector(`#${i} [data-part=${p}]`)); return r.getBoundingClientRect().width; }, [id, part]);
  const [a, b] = [await w('ones', 'value'), await w('zeros', 'value')];
  const fv = await page.evaluate(() => getComputedStyle(document.querySelector('#ones [data-part=value]')).fontVariantNumeric);
  check(`tabular numerals: 111.11p/l and 100.00p/l are the same width (${a.toFixed(2)} and ${b.toFixed(2)} px)`, Math.abs(a - b) < 0.01 && fv.includes('tabular-nums'), fv);
  await page.addStyleTag({ content: 'sg-series-row [data-part=value] { font-variant-numeric: normal !important; }' });
  const [c, d] = [await w('ones', 'value'), await w('zeros', 'value')];
  check(`control: with tabular numerals off the same two differ (${c.toFixed(2)} and ${d.toFixed(2)} px), so the probe can fail`, Math.abs(c - d) > 1);
  await ctx.close();
}

// ── 5. the leader is warm only ──
for (const [register, want] of [['quiet', 'none'], ['warm', 'dotted'], ['playful', 'none']]) {
  const { ctx, page } = await open(`${DEMO}?register=${register}`);
  await settle(page);
  const s = await page.evaluate(() => getComputedStyle(document.querySelector('#diesel [data-part=label]'), '::after').borderBlockEndStyle);
  check(`${register}: the dotted leader from label to value is ${want === 'dotted' ? 'drawn' : 'absent'}`, s === want, s);
  await ctx.close();
}

// ── 6. the value may carry a hand; an undated change is withheld; an unsafe link is dropped; hand-written rows stay ──
{
  const rows = [
    li(rowHtml({ id: 'hp', label: 'Printed', value: 5, unit: 'index', valueHand: 'printed' })),
    li(rowHtml({ id: 'hn', label: 'Pencil', value: 5, unit: 'index', valueHand: 'pencil' })),
    li(rowHtml({ id: 'hi', label: 'Ink', value: 5, unit: 'index', valueHand: 'ink' })),
    li(rowHtml({ id: 'h0', label: 'None', value: 5, unit: 'index' })),
    li('<sg-series-row id="undated" label="Undated" value="5" unit="index" change="2" source="S" retrieved="2026-11-08"></sg-series-row>'),
    li('<sg-series-row id="unsafe" label="Unsafe" value="5" unit="index" source="S" source-href="javascript:alert(1)" retrieved="2026-11-08" follows="X" follows-href="data:text/html,x"></sg-series-row>'),
    li('<sg-series-row id="bad" label="Bad" value="lots" unit="index"></sg-series-row>'),
    li('<sg-series-row id="written"><span data-part="label">By hand</span><span data-part="value">£9</span></sg-series-row>'),
  ].join('');
  const warnings = [];
  const { ctx, page } = await openHtml('sr-hands', pageOf(rows));
  page.on('console', m => { if (m.type() === 'warning') warnings.push(m.text()); });
  await page.reload();
  await page.waitForFunction(() => customElements.get('sg-series-row')); await wait(page, 120); await fonts(page);
  const s = await page.evaluate(() => {
    const st = id => { const e = document.querySelector(`#${id} [data-part=value]`), c = getComputedStyle(e); return { hand: e.getAttribute('hand'), style: c.fontStyle, weight: c.fontWeight, color: c.color }; };
    return {
      p: st('hp'), n: st('hn'), i: st('hi'), z: st('h0'),
      undated: { text: document.getElementById('undated').textContent, issue: document.getElementById('undated').dataset.issue },
      unsafe: { links: document.querySelectorAll('#unsafe a').length, text: document.getElementById('unsafe').textContent.replace(/\s+/g, ' ') },
      bad: { inv: document.getElementById('bad').dataset.invalid, text: document.getElementById('bad').textContent.trim() },
      written: document.getElementById('written').innerHTML,
    };
  });
  check('a hand on the value holds: pencil is italic, ink is heavier, printed and ink differ in colour', s.n.style === 'italic' && s.p.style === 'normal' && Number(s.i.weight) > Number(s.p.weight) && s.p.color !== s.i.color && s.n.hand === 'pencil', JSON.stringify([s.p, s.n, s.i]));
  check('a value with no hand carries none', s.z.hand === null && s.z.style === 'normal');
  check('a change with no "since" is withheld, never printed undated, and the row says why (data-issue)', !/2/.test(s.undated.text.replace(/Undated|Source|retrieved|8 Nov 2026|S\b/g, '')) && /change-needs-since/.test(s.undated.issue), JSON.stringify(s.undated));
  check('a javascript: or data: link is dropped and its words stay', s.unsafe.links === 0 && /Source: S/.test(s.unsafe.text) && /follows: X/.test(s.unsafe.text), JSON.stringify(s.unsafe));
  check('a bad value is refused in one plain line, never "NaN"', s.bad.inv === 'bad-value' && s.bad.text === 'Row unavailable.', JSON.stringify(s.bad));
  check('a row with no value attribute keeps the text it was written with', s.written === '<span data-part="label">By hand</span><span data-part="value">£9</span>');
  check('each problem was said once in the console', warnings.filter(w => /change-needs-since/.test(w)).length === 1, warnings.join(' | '));
  await ctx.close();
}

// ── 7. AA on every text on its own ground; 18 px at 390 ──
for (const theme of ['light', 'dark']) for (const register of ['quiet', 'warm', 'playful']) for (const width of [1280, 390]) {
  const { ctx, page } = await open(`${DEMO}?theme=${theme}&register=${register}`, { width, height: 1500 });
  await settle(page); await prep(page);
  const r = await page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll('sg-series-row *')) {
      if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
      const cs = getComputedStyle(el), bg = window.__ground(el), fg = window.__rgb(cs.color, bg);
      out.push({ part: el.dataset.part ?? el.localName, fg, bg, size: parseFloat(cs.fontSize) });
    }
    return out;
  });
  const worst = r.map(o => ({ ...o, c: ratio(o.fg, o.bg) })).sort((a, b) => a.c - b.c)[0];
  check(`${theme}, ${register}, ${width} px: every text is AA on its own ground (lowest ${worst.c.toFixed(2)}:1, ${worst.part}, ${r.length} texts)`, worst.c >= 4.5);
  const min = Math.min(...r.map(o => o.size));
  if (width === 390) check(`${theme}, ${register}, 390 px: every text is 18 px or more (smallest ${min.toFixed(1)} px)`, min >= 18);
  await ctx.close();
}

// ── 8. the links are reachable and show focus ──
{
  const { ctx, page } = await open(`${DEMO}?register=warm`);
  await settle(page);
  const read = a => { const cs = getComputedStyle(a); return { tag: a.localName, text: a.textContent.slice(0, 14), outline: cs.outlineStyle, w: parseFloat(cs.outlineWidth) }; };
  const seen = await tabWalk(page, 4, read);
  check('Tab reaches the source and follows links in order, each with a visible outline', seen.every(s => s.tag === 'a' && s.outline !== 'none' && s.w >= 2), JSON.stringify(seen));
  // control: with the first link taken out of the tab order the same walk must read red, in every engine
  const fresh = await open(`${DEMO}?register=warm`);
  await settle(fresh.page);
  await fresh.page.evaluate(() => { document.querySelector('sg-series-row a').tabIndex = -1; });
  const first = await tabWalk(fresh.page, 1, read);
  await fresh.ctx.close();
  check('control: a link with tabindex -1 is not the first stop of the same walk', first[0].text !== seen[0].text, JSON.stringify(first));
  await ctx.close();
}

// ── keyboard, focus and target size (2.1.1, 2.1.2, 2.4.3, 2.4.7, 2.4.11, 2.5.3, 2.5.8) ──
{
  const { ctx, page } = await open(`${DEMO}?register=warm`, { height: 700 });
  await settle(page);
  const links = await page.evaluate(() => [...document.querySelectorAll('sg-series-row a')].map(a => a.href));
  // tab(): Tab as far as the engine can press it (tools/lib/tab.mjs; WebKit leaves links out of the tab order)
  const walkLinks = async page => {
    const seen = [];
    for (let i = 0; i < links.length; i++) {
      await tab(page);
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); // a focus that scrolls has landed before the link is measured
      seen.push(await page.evaluate(() => {
        const a = document.activeElement; if (!a?.closest('sg-series-row')) return { inside: false };
        const r = a.getBoundingClientRect(), cs = getComputedStyle(a), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { inside: true, href: a.href, h: r.height, onscreen: r.top >= 0 && r.bottom <= innerHeight, clear: hit === a || a.contains(hit), ring: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2, named: !a.hasAttribute('aria-label') && !a.hasAttribute('aria-labelledby') && !a.title && a.textContent.trim().length > 0 };
      }));
    }
    await tab(page);
    const out = await page.evaluate(() => !document.activeElement?.closest('sg-series-row'));
    return { seen, out };
  };
  const inOrder = ({ seen, out }) => links.length > 0 && seen.every((s, i) => s.inside && s.href === links[i]) && out;
  const { seen, out } = await walkLinks(page);
  check(`Tab visits every link in the page's order, once each (${links.length} links), then leaves: no trap`, inOrder({ seen, out }), JSON.stringify(seen.map(s => s.href)));
  // control: the same walk with one link taken out of the tab order must read red, in every engine
  const fresh = await open(`${DEMO}?register=warm`, { height: 700 });
  await settle(fresh.page);
  await fresh.page.evaluate(() => { document.querySelector('sg-series-row a').tabIndex = -1; });
  check('control: with a link taken out of the tab order the same walk no longer visits every link in order', !inOrder(await walkLinks(fresh.page)));
  await fresh.ctx.close();
  check('a focused link is on screen, is not covered by anything and has a 2 px ring', seen.every(s => s.onscreen && s.clear && s.ring), JSON.stringify(seen));
  check('each link is named by its own visible text (no aria-label or title that could differ)', seen.every(s => s.named));
  const small = seen.filter(s => s.h < 24);
  check(`each link is at least 24 px tall (the smallest is ${Math.min(...seen.map(s => s.h)).toFixed(0)} px)`, !small.length, JSON.stringify(small));
  await ctx.close();
}

// ── 9. nothing moves; phone width ──
for (const reduced of [false, true]) {
  const { ctx, page } = await open(`${DEMO}?register=playful`, { reduced });
  await settle(page);
  const n = await page.evaluate(() => document.getAnimations().length + [...document.querySelectorAll('sg-series-row, sg-series-row *')].filter(e => { const cs = getComputedStyle(e); return cs.transitionDuration.split(',').some(d => parseFloat(d) > 0) || cs.animationName !== 'none'; }).length);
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
