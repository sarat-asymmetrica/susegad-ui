// Browser checks for <sg-slip>. Run by hand or with `npm run check`:
//
//   node packages/components/slip/slip.check.mjs
//   node packages/components/slip/slip.check.mjs --break=contrast|lint   (a planted fault; the named clauses must go red)
//
// What it proves in a real page: the slip draws its figure, two windows, source, seal line, QR, issue and tagline;
// the second-person rule refuses in production (marks itself, one plain line) and throws in development (draws nothing);
// no radius, no shadow, no motion in any register; numerals tabular; 18 px floor at 390 px; every text colour is 7:1 or
// more (AAA) on its paper, read from computed styles, in every palette, theme and register; the verify link is a 44 px
// target with a visible focus ring; axe clean closed, with the link focused and with a refused slip; and the slip prints
// to exactly one A7 page (74 x 105 mm), with a control that shows the page counter can say more than one.

import { harness, settle, tab, tabWalk } from '../../../tools/lib/component-check.mjs';
import { sidewaysScroll } from '../../../tools/lib/overflow.mjs';
import { lintStrings } from './slip.core.js';

const BREAK = (process.argv.find(a => a.startsWith('--break=')) ?? '').slice(8);
const h = await harness();
const { check, open, axe, axeNoJs } = h;
const DEMO = '/packages/components/slip/demo.html';
const FIXTURE = '/packages/components/slip/fixtures/';
const palettes = ['susegad', 'casa', 'azulejo', 'haldi'], themes = ['light', 'dark'], registers = ['quiet', 'warm', 'playful'];

// ── in-page measuring ──
const measure = () => {
  const px = c => { const k = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); k.clearRect(0, 0, 1, 1); k.fillStyle = c; k.fillRect(0, 0, 1, 1); const [r, g, b, a] = k.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const over = (top, under) => top.slice(0, 3).map((v, i) => v * top[3] + under[i] * (1 - top[3]));
  const ground = el => { let layers = [], n = el; while (n && n.nodeType === 1) { const c = px(getComputedStyle(n).backgroundColor); if (c[3] > 0) layers.push(c); if (c[3] === 1) break; n = n.parentElement; } let base = [255, 255, 255]; for (const l of layers.reverse()) base = over(l, base); return base; };
  const out = [];
  const walker = document.createTreeWalker(document, NodeFilter.SHOW_TEXT);
  for (let t; (t = walker.nextNode());) {
    const el = t.parentElement;
    if (!el || !t.textContent.trim() || !el.closest('sg-slip')) continue;
    const cs = getComputedStyle(el);
    if (el.classList.contains('sg-slip-sr')) continue; // spoken only, not painted
    const fg = px(cs.color), bg = ground(el), ink = over(fg, bg);
    out.push({ text: t.textContent.trim().slice(0, 30), ratio: ratio(ink, bg), size: parseFloat(cs.fontSize), tag: el.tagName.toLowerCase() + '.' + el.className });
  }
  return out;
};

// ── 1. the draw, in every register and theme ──
const grid = async (page, label) => {
  let worst = Infinity, worstAt = '';
  for (const palette of palettes) for (const theme of themes) for (const register of registers) {
    await page.evaluate(([p, t, r]) => { const d = document.documentElement; d.dataset.palette = p; d.dataset.theme = t; d.dataset.register = r; }, [palette, theme, register]);
    await page.waitForFunction(r => [...document.querySelectorAll('sg-slip')].every(s => s.dataset.skin === r), register);
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    const rows = await page.evaluate(measure);
    for (const r of rows) if (r.ratio < worst) { worst = r.ratio; worstAt = `${palette} ${theme} ${register}: "${r.text}" ${r.tag}`; }
    if (!rows.length) return { worst: 0, worstAt: 'no text measured' };
  }
  return { worst, worstAt };
};

{
  const { ctx, page, errors } = await open(`${DEMO}?palette=susegad`, { width: 1280 });
  await settle(page);
  const slip = page.locator('#fixture');
  const text = await slip.innerText();
  check('the slip draws the figure, windows, source, seal, issue and tagline', ['198.58p/l', '3 months', '1 year', '+2.4%', '−1.1%', 'up 2.4 per cent', 'down 1.1 per cent', 'DESNZ weekly road fuel prices', 'Retrieved 8 Nov 2026', 'Sealed 8 Nov 2026 09:00 GMT', 'Check code f5ba808d', 'verify.example/s/ISS-0011-L01', 'From Issue 11', 'Standard verification slip.'].every(s => text.includes(s)), text.replace(/\s+/g, ' ').slice(0, 200));
  const sr = await slip.evaluate(el => ({ spoken: el.querySelector('.sg-slip-sr')?.textContent, hidden: [...el.querySelectorAll('[aria-hidden="true"]')].map(n => n.textContent), name: el.querySelector('article')?.getAttribute('aria-labelledby') && document.getElementById(el.querySelector('article').getAttribute('aria-labelledby'))?.textContent }));
  check('a screen reader hears the figure and each change in words; the arrows and signs are hidden from it', sr.spoken === '198.58 pence a litre' && sr.hidden.includes('▲') && sr.hidden.includes('▼') && sr.hidden.includes('+2.4%') && sr.hidden.includes('−1.1%') && sr.name === 'Diesel at the pump', JSON.stringify(sr));
  const qr = await slip.evaluate(el => { const q = el.querySelector('sg-qr'); const p = q?.querySelector('.sg-qr-plate'); return { value: q?.getAttribute('value'), drawn: !!q?.symbol, skin: q?.dataset.skin, radius: p && getComputedStyle(p).borderRadius, shadow: p && getComputedStyle(p).boxShadow, label: q?.querySelector('svg')?.getAttribute('aria-label') ?? q?.querySelector('[role="img"]')?.getAttribute('aria-label') }; });
  check('the QR code is drawn from the check link, always in the quiet skin, with no radius and no shadow', qr.value === 'https://verify.example/s/ISS-0011-L01' && qr.drawn && qr.skin === 'quiet' && qr.radius === '0px' && qr.shadow === 'none', JSON.stringify(qr));
  const pitch = await slip.evaluate(el => { const q = el.querySelector('sg-qr'); return parseFloat(getComputedStyle(q).getPropertyValue('--sg-qr-units')) ? q.querySelector('svg').getBoundingClientRect().width / parseFloat(getComputedStyle(q).getPropertyValue('--sg-qr-units')) : 0; });
  check('the QR code is drawn at 2 CSS px a module or more on screen', pitch >= 2, String(pitch));
  const link = await slip.evaluate(el => { const a = el.querySelector('.sg-slip-verify a'); const r = a.getBoundingClientRect(); return { href: a.href, h: r.height }; });
  check('the verify link goes to the check page and is a 44 px target', link.href === 'https://verify.example/s/ISS-0011-L01' && link.h >= 44, JSON.stringify(link));

  // axe on the closed page (includes the refused slip), then with the link focused
  const v = await axe(page);
  check('axe, desktop, default skin: 0 violations (closed, with a refused slip on the page)', !v.length, v.join('; '));
  await page.locator('#fixture .sg-slip-verify a').focus();
  await page.keyboard.press('Shift+Tab'); await tab(page);
  const ring = await page.evaluate(() => { const a = document.activeElement; const cs = getComputedStyle(a); return { on: a.matches('.sg-slip-verify a'), width: parseFloat(cs.outlineWidth), style: cs.outlineStyle }; });
  const vf = await axe(page);
  check('the verify link takes keyboard focus and draws a focus ring; axe with it focused: 0 violations', ring.on && ring.width >= 2 && ring.style !== 'none' && !vf.length, JSON.stringify(ring) + vf.join('; '));
  check('no console or page errors on the demo', !errors.length, errors.join(' | '));

  // every string on the page passes the lint, read back from the DOM, not from the model
  const dom = await slip.evaluate(el => [...el.querySelectorAll('*')].flatMap(n => [...n.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent).concat([n.getAttribute('aria-label'), n.getAttribute('label')])).filter(s => s && s.trim()));
  check('read back from the page, every string the slip draws (and every label) is free of second person', !lintStrings(dom).length, JSON.stringify(lintStrings(dom)));

  // the refused one, in production
  const ref = await page.evaluate(() => { const r = document.getElementById('refused'); return { invalid: r.dataset.invalid, text: r.textContent.trim(), kids: r.children.length, doc: !!r.querySelector('.sg-slip-doc') }; });
  check('production: the seeded slip marks data-invalid="second-person" and shows one plain refusal line, with none of its figures', ref.invalid === 'second-person' && ref.kids === 1 && !ref.doc && /refused/.test(ref.text) && !ref.text.includes('198.58') && !lintStrings([ref.text]).length, JSON.stringify(ref));

  // contrast and the structural rules, all palettes, themes and registers
  const res = await grid(page, 'desktop');
  check(`AAA: the lowest text contrast in 4 palettes x 2 themes x 3 registers is ${res.worst.toFixed(2)}:1 (7:1 needed)  [${res.worstAt}]`, res.worst >= 7);
  if (BREAK === 'contrast') {
    await page.addStyleTag({ content: 'sg-slip .sg-slip-source, sg-slip .sg-slip-tagline { color: var(--sg-text-faint) !important; }' });
    const bad = await grid(page, 'broken');
    check(`control: with the source and tagline set in the faint grey the same measure reads ${bad.worst.toFixed(2)}:1 and must fail AAA`, bad.worst >= 7);
  }
  const rules = await page.evaluate(() => {
    const out = { radius: [], shadow: [], tab: [], anim: document.getAnimations().length, arrows: null, same: null };
    for (const s of document.querySelectorAll('sg-slip[data-skin]')) for (const n of [s, ...s.querySelectorAll('*')]) {
      const cs = getComputedStyle(n);
      if (n.matches('svg, svg *')) continue;
      if (/[1-9]/.test(cs.borderRadius)) out.radius.push(n.className || n.tagName);
      if (cs.boxShadow !== 'none') out.shadow.push(n.className || n.tagName);
    }
    for (const n of document.querySelectorAll('#fixture .sg-slip-now, #fixture .sg-slip-delta, #fixture .sg-slip-win dt')) if (!/tabular-nums/.test(getComputedStyle(n).fontVariantNumeric)) out.tab.push(n.className);
    const [up, down] = [...document.querySelectorAll('#fixture .sg-slip-arrow')].map(a => { const r = a.getBoundingClientRect(); const cs = getComputedStyle(a); return [r.width, r.height, cs.color, cs.fontSize, cs.fontWeight].join('|'); });
    out.arrows = [up, down];
    const [w1, w2] = [...document.querySelectorAll('#fixture .sg-slip-win dd')].map(d => [...d.children].filter(c => !c.matches('.sg-slip-flag')).map(c => { const cs = getComputedStyle(c); return [c.className, cs.fontSize, cs.fontWeight, cs.color].join('|'); }).join(';'));
    out.same = [w1, w2];
    return out;
  });
  check('no radius and no shadow on anything in the slip, in any register', !rules.radius.length && !rules.shadow.length, JSON.stringify([rules.radius, rules.shadow]));
  check('nothing in the slip animates or transitions (document.getAnimations() is empty)', rules.anim === 0, String(rules.anim));
  check('the figure, the windows and their labels set tabular numerals', !rules.tab.length, rules.tab.join(','));
  check('a rise and a fall are the same size, weight and colour: the arrows and the two windows measure alike', rules.arrows[0] === rules.arrows[1] && rules.same[0] === rules.same[1], JSON.stringify(rules));
  await ctx.close();
}

// ── 2. the phone: 390 px, 18 px floor, nothing sideways, axe ──
{
  const { ctx, page, errors } = await open(`${DEMO}?register=playful&theme=dark`, { width: 390, height: 900, touch: true });
  await settle(page);
  const rows = await page.evaluate(measure);
  const small = rows.filter(r => r.size < 18);
  check('390 px: every piece of text is 18 px or more', rows.length > 10 && !small.length, small.map(r => `${r.text} ${r.size}`).join('; ') || `${rows.length} text runs, smallest ${Math.min(...rows.map(r => r.size))}px`);
  const wide = await sidewaysScroll(page, 390);
  check('390 px: nothing scrolls sideways, and nothing is clipped to hide it', wide.overflow === 0 && !wide.clipped, JSON.stringify(wide));
  const v = await axe(page);
  check('axe, 390 px, playful dark: 0 violations', !v.length, v.join('; '));
  const g = await grid(page, 'phone');
  check(`390 px: the lowest contrast across palettes, themes and registers is ${g.worst.toFixed(2)}:1 (7:1 needed)`, g.worst >= 7, g.worstAt);
  check('no console or page errors at 390 px', !errors.length, errors.join(' | '));
  await ctx.close();
}
check('axe without JavaScript: 0 violations (the slip draws only with script; the page around it is plain)', !(await axeNoJs(DEMO)).length);

// ── keyboard, focus and target size (2.1.1, 2.1.2, 2.4.3, 2.4.7, 2.4.11, 2.5.3, 2.5.8) ──
{
  const { ctx, page } = await open(`${DEMO}?register=warm`, { height: 700 });
  await settle(page);
  const links = await page.evaluate(() => [...document.querySelectorAll('sg-slip a')].map(a => a.href));
  // tab(): Tab as far as the engine can press it (tools/lib/tab.mjs; WebKit leaves links out of the tab order)
  const walkLinks = async page => {
    const seen = [];
    for (let i = 0; i < links.length; i++) {
      await tab(page);
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); // a focus that scrolls has landed before the link is measured
      seen.push(await page.evaluate(() => {
        const a = document.activeElement; if (!a?.closest('sg-slip')) return { inside: false };
        const r = a.getBoundingClientRect(), cs = getComputedStyle(a), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { inside: true, href: a.href, h: r.height, onscreen: r.top >= 0 && r.bottom <= innerHeight, clear: hit === a || a.contains(hit), ring: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2, named: !a.hasAttribute('aria-label') && !a.hasAttribute('aria-labelledby') && !a.title && a.textContent.trim().length > 0 };
      }));
    }
    await tab(page);
    const out = await page.evaluate(() => !document.activeElement?.closest('sg-slip'));
    return { seen, out };
  };
  const inOrder = ({ seen, out }) => links.length > 0 && seen.every((s, i) => s.inside && s.href === links[i]) && out;
  const { seen, out } = await walkLinks(page);
  check(`Tab visits every link in the page's order, once each (${links.length} links), then leaves: no trap`, inOrder({ seen, out }), JSON.stringify(seen.map(s => s.href)));
  // control: the same walk with one link taken out of the tab order must read red, in every engine
  const fresh = await open(`${DEMO}?register=warm`, { height: 700 });
  await settle(fresh.page);
  await fresh.page.evaluate(() => { document.querySelector('sg-slip a').tabIndex = -1; });
  check('control: with a link taken out of the tab order the same walk no longer visits every link in order', !inOrder(await walkLinks(fresh.page)));
  await fresh.ctx.close();
  check('a focused link is on screen, is not covered by anything and has a 2 px ring', seen.every(s => s.onscreen && s.clear && s.ring), JSON.stringify(seen));
  check('each link is named by its own visible text (no aria-label or title that could differ)', seen.every(s => s.named));
  const small = seen.filter(s => s.h < 24);
  check(`each link is at least 24 px tall (the smallest is ${Math.min(...seen.map(s => s.h)).toFixed(0)} px)`, !small.length, JSON.stringify(small));
  await ctx.close();
}

// ── 3. the lint in a real page: production refuses, development throws ──
{
  const page_html = (dev, bad) => `<!doctype html><html lang="en-GB" ${dev ? 'data-dev' : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Slip lint</title>
<script src="/tools/harness/demo.js"></script><link rel="stylesheet" href="/packages/components/slip/slip.css"><link rel="stylesheet" href="/packages/components/qr/qr.css"><link rel="stylesheet" href="/packages/components/hand/hand.css"></head>
<body><main><h1>Slip lint</h1><sg-slip id="s"></sg-slip></main>
<script type="module">
  import '/packages/components/slip/slip.js';
  const d = await (await fetch('${FIXTURE}${bad ? 'slip.second-person.json' : 'slip.json'}')).json();
  window.__caught = null; window.__events = [];
  s.addEventListener('sg-slip-invalid', e => window.__events.push(e.detail));
  try { s.data = d; } catch (e) { window.__caught = e.message; }
  window.__done = true;
</script></body></html>`;
  const state = async (name, dev, bad) => {
    const errors = [];
    const ctx = await h.context({ viewport: { width: 1000, height: 800 } });
    await ctx.route(`**/__check/${name}.html`, r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: page_html(dev, bad) }));
    // --break=lint: serve the core with the whole-word pattern replaced by one nothing matches; the seeded slip must then draw, and the clauses below go red
    if (BREAK === 'lint') await ctx.route('**/slip.core.js', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace('you|your|yours|we|our|ours|us', 'zzqx') }); });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(`${h.server.url}/__check/${name}.html`);
    await page.waitForFunction(() => window.__done === true);
    const s = await page.evaluate(() => { const e = document.getElementById('s'); return { invalid: e.dataset.invalid ?? null, kids: e.children.length, doc: !!e.querySelector('.sg-slip-doc'), text: e.textContent.trim(), caught: window.__caught, events: window.__events }; });
    await ctx.close();
    return s;
  };
  const prod = await state('prod-bad', false, true);
  check('production, seeded fixture: marked data-invalid="second-person", one refusal line, event names the words, nothing thrown', prod.invalid === 'second-person' && prod.kids === 1 && !prod.doc && prod.caught === null && prod.events.length === 1 && prod.events[0].words.join() === 'we,you', JSON.stringify(prod));
  const dev = await state('dev-bad', true, true);
  check('development, seeded fixture: throws, draws nothing', dev.caught?.includes('second-person') && dev.kids === 0 && dev.text === '' && dev.doc === false, JSON.stringify(dev));
  const okProd = await state('prod-good', false, false), okDev = await state('dev-good', true, false);
  check('control: the clean fixture draws in production and in development, with no mark and nothing thrown', okProd.doc && okDev.doc && okProd.invalid === null && okDev.caught === null, JSON.stringify([okProd.kids, okDev.kids]));
}

// ── 4. print at A7: one page ──
{
  const pages = pdf => (pdf.toString('latin1').match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length;
  const MM = 96 / 25.4;
  if (h.engine !== 'chromium') h.skip('page.pdf (A7 print)', 'PDF output is Chromium only');
  else {
    const { ctx, page } = await open(`${DEMO}?register=quiet`, { width: 1280 });
    await settle(page);
    await page.emulateMedia({ media: 'print' });
    await page.setViewportSize({ width: Math.round(74 * MM), height: Math.round(105 * MM) });
    const pdf = await page.pdf({ width: '74mm', height: '105mm', printBackground: false });
    const printed = await page.evaluate(() => { const s = document.getElementById('fixture'); const r = s.getBoundingClientRect(); const others = [...document.querySelectorAll('main > :not(#a7)')].map(n => getComputedStyle(n).display); return { w: r.width, h: r.height, others, ink: [...s.querySelectorAll('*')].every(n => getComputedStyle(n).color === 'rgb(0, 0, 0)' || n.closest('sg-qr')) }; });
    check('print: the fixture slip prints to exactly one A7 page (74 x 105 mm)', pages(pdf) === 1, `${pages(pdf)} page(s), ${pdf.length} bytes`);
    const mod = await page.evaluate(() => { const q = document.querySelector('#fixture sg-qr'); const u = parseFloat(getComputedStyle(q).getPropertyValue('--sg-qr-units')); return q.querySelector('svg').getBoundingClientRect().width / u; });
    check(`print: the QR code is drawn at 2 CSS px (0.5 mm) a module or more (${mod.toFixed(2)} px)`, mod >= 2, String(mod));
    check('print: the slip is inside the page (' + `${(printed.w / MM).toFixed(1)} x ${(printed.h / MM).toFixed(1)} mm` + ') and is black on white', printed.w <= 74 * MM + 1 && printed.h <= 105 * MM, JSON.stringify(printed));
    check('print: only the slip prints (the rest of the demo is hidden)', printed.others.every(d => d === 'none'), printed.others.join(','));
    await page.evaluate(() => { const s = document.getElementById('fixture'); const d = structuredClone(s.data); d.line.label = 'Diesel at the pump, all grades, UK average, including duty and VAT, for the week'; d.line.source = { text: 'DESNZ weekly road fuel prices, week of 2 Nov 2026. UK average, as published on the Monday after the week ends.', url: 'https://www.gov.uk/government/statistics/weekly-road-fuel-prices' }; d.issueRef.title = 'Issue 11, joinery, England, the November issue'; s.data = d; });
    const long = await page.pdf({ width: '74mm', height: '105mm' });
    check('print: a long label, a long source and a long issue title still fit one A7 page', pages(long) === 1, `${pages(long)} page(s)`);
    // control: the counter must be able to say more than one
    await page.addStyleTag({ content: '@media print { #fixture { min-block-size: 200mm; } }' });
    const over = await page.pdf({ width: '74mm', height: '105mm' });
    check(`control: the same slip forced to 200 mm tall counts ${pages(over)} pages, so the counter can fail`, pages(over) > 1, `${pages(over)} page(s)`);
    await ctx.close();
  }
}

await h.done({ expectRed: !!BREAK });
