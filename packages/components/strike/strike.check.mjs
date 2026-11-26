// Browser checks for <sg-strike>. Run by hand or with `npm run check`:
//
//   node packages/components/strike/strike.check.mjs
//
// What it proves in a real page: the old text is struck and still legible (4.5:1 read from the painted pixels, in every
// palette, theme and register, with a planted pale grey as the control that must fail); the new text carries its date;
// a screen reader hears "struck: ..." then "replaced by: ..." (read from the accessibility tree); a missing date marks
// the element invalid with a visible line; markup in the text stays text; nothing can be edited in it; nothing
// animates; 390 px does not scroll sideways; axe is clean, with and without JavaScript.

import { harness, settle } from '../../../tools/lib/component-check.mjs';
import { sidewaysScroll } from '../../../tools/lib/overflow.mjs';

const { check, open, axe, axeNoJs, done } = await harness();
const DEMO = '/packages/components/strike/demo.html';
const palettes = ['susegad', 'casa', 'azulejo', 'haldi'], themes = ['light', 'dark'], registers = ['quiet', 'warm', 'playful'];

// colours resolved to the pixel the browser paints (oklch, color-mix and the rest come out as rgb)
const PAINT = () => {
  const c = document.createElement('canvas'); c.width = c.height = 1;
  const g = c.getContext('2d', { willReadFrequently: true });
  const rgb = css => { g.clearRect(0, 0, 1, 1); g.fillStyle = '#000'; g.fillStyle = css; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data]; };
  const lum = ([r, g2, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g2) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const ground = n => { for (let e = n; e; e = e.parentElement) { const p = rgb(getComputedStyle(e).backgroundColor); if (p[3] > 250) return p; } return rgb(getComputedStyle(document.body).backgroundColor); };
  return [...document.querySelectorAll('#basic del, #basic ins, #basic .sg-strike-date, #long del, #long ins, #long .sg-strike-date')].map(n => {
    const fg = rgb(getComputedStyle(n).color), bg = ground(n);
    return { cls: n.tagName === 'TIME' ? 'date' : n.tagName.toLowerCase(), ratio: ratio(fg, bg) };
  });
};

// ── 1. contrast on the painted pixels, every palette, theme and register ──
{
  let worst = { ratio: 99, at: '' }, runs = 0;
  for (const palette of palettes) for (const theme of themes) for (const register of registers) {
    const { ctx, page } = await open(`${DEMO}?palette=${palette}&theme=${theme}&register=${register}`);
    await settle(page);
    for (const r of await page.evaluate(PAINT)) { runs++; if (r.ratio < worst.ratio) worst = { ratio: r.ratio, at: `${palette}/${theme}/${register} ${r.cls}` }; }
    await ctx.close();
  }
  check(`struck text, new text and date: the lowest of ${runs} measured is ${worst.ratio.toFixed(2)}:1 (4.5:1 needed) at ${worst.at}`, runs === 4 * 2 * 3 * 6 && worst.ratio >= 4.5);
  // control: a pale grey planted on the struck text must read below 4.5
  const { ctx, page } = await open(`${DEMO}?theme=light`);
  await settle(page);
  await page.addStyleTag({ content: 'sg-strike del { color: #a9a9a9 !important }' });
  const planted = (await page.evaluate(PAINT)).filter(r => r.cls === 'del');
  const low = Math.min(...planted.map(r => r.ratio));
  check(`control: a pale grey planted on the struck text reads ${low.toFixed(2)}:1, so the measurement can fail`, planted.length === 2 && low < 4.5);
  await ctx.close();
}

// ── 2. what it is and what it says ──
{
  const { ctx, page, errors } = await open(DEMO);
  await settle(page);
  const snap = await page.locator('#basic').ariaSnapshot();
  check('a screen reader hears "Previous: ..." and then "Corrected: ..." (accessibility tree)', /Previous: Reception opens at 9 am\./.test(snap) && /Corrected: Reception opens at 10 am\./.test(snap) && snap.indexOf('Previous:') < snap.indexOf('Corrected:'), snap);
  console.log('    tree:', snap.replace(/\n\s*/g, ' | '));
  const s = await page.evaluate(() => {
    const b = document.getElementById('basic'), old = b.querySelector('del'), ins = b.querySelector('ins'), t = b.querySelector('time');
    return { line: getComputedStyle(old).textDecorationLine, dateText: t.textContent, dt: t.getAttribute('datetime'), insDt: ins.getAttribute('datetime'),
      oldBottom: old.getBoundingClientRect().bottom, newTop: ins.getBoundingClientRect().top, oldVisible: old.getBoundingClientRect().width > 50,
      editable: !!b.querySelector('[contenteditable], input, textarea, select') || b.isContentEditable, invalid: b.dataset.invalid ?? null };
  });
  check('the old text has a line through it and is on screen; the new text sits beneath it', s.line === 'line-through' && s.oldVisible && s.newTop >= s.oldBottom - 1, JSON.stringify(s));
  check('the new text carries its date as a <time> in en-GB ("Corrected 8 Nov 2026"), machine-readable', s.dateText === 'Corrected 8 Nov 2026' && s.dt === '2026-11-08' && s.insDt === '2026-11-08', JSON.stringify(s));
  check('it never edits in place: no contenteditable, input, textarea or select', !s.editable);
  check('a dated strike is not marked invalid', s.invalid === null);
  const h = await page.evaluate(() => { const e = document.getElementById('hostile'); return { imgs: e.querySelectorAll('img').length, a: e.querySelectorAll('a').length, text: e.textContent, invalid: e.dataset.invalid ?? null }; });
  check('hostile strings render as text: no <img>, no link, the characters are there', h.imgs === 0 && h.a === 0 && h.text.includes('<img src=x onerror=alert(1)>') && h.text.includes('javascript:alert(1)') && !h.invalid, JSON.stringify(h));
  const n = await page.evaluate(() => { const e = document.getElementById('nodate'); const p = e.querySelector('.sg-strike-refusal'); const r = p?.getBoundingClientRect(); return { invalid: e.dataset.invalid, line: p?.textContent, w: r?.width, h: r?.height, struck: !!e.querySelector('del'), text: e.textContent }; });
  check('no date: data-invalid="no-date" and a visible line, with both texts still shown as written, none struck', n.invalid === 'no-date' && /Missing correction date/.test(n.line ?? '') && n.w > 100 && n.h > 10 && !n.struck && n.text.includes('Rooms are 4.') && n.text.includes('Rooms are 5.'), JSON.stringify(n));
  const anim = await page.evaluate(() => document.getAnimations().length);
  check('nothing animates or transitions', anim === 0, String(anim));
  check('no console or page errors', !errors.length, errors.join(' | '));
  await ctx.close();
}

// ── 3. document rules in every register ──
for (const register of registers) {
  const { ctx, page } = await open(`${DEMO}?register=${register}`);
  await settle(page);
  const r = await page.evaluate(() => { const bad = []; for (const s of document.querySelectorAll('sg-strike')) for (const n of [s, ...s.querySelectorAll('*')]) { const cs = getComputedStyle(n); if (/[1-9]/.test(cs.borderRadius) || cs.boxShadow !== 'none') bad.push(n.className || n.tagName); } return bad; });
  check(`${register}: no radius and no shadow on anything`, !r.length, r.join(','));
  await ctx.close();
}

// ── 4. axe, the phone, JavaScript off ──
for (const theme of themes) for (const register of registers) {
  const { ctx, page } = await open(`${DEMO}?theme=${theme}&register=${register}`);
  await settle(page);
  const v = await axe(page);
  check(`axe, ${theme}, ${register}: 0 violations`, !v.length, v.join('; '));
  await ctx.close();
}
{
  const { ctx, page } = await open(`${DEMO}?register=playful&theme=dark`, { width: 390, height: 900, touch: true });
  await settle(page);
  const wide = await sidewaysScroll(page, 390);
  check('390 px: nothing scrolls sideways, nothing clipped to hide it', wide.overflow === 0 && !wide.clipped, JSON.stringify(wide));
  const size = await page.evaluate(() => Math.min(...[...document.querySelectorAll('sg-strike del, sg-strike ins')].map(n => parseFloat(getComputedStyle(n).fontSize))));
  check(`390 px: the text is ${size}px (16 px or more)`, size >= 16);
  const v = await axe(page);
  check('axe, 390 px, playful dark: 0 violations', !v.length, v.join('; '));
  await ctx.close();
}
{
  const v = await axeNoJs(DEMO);
  check('axe without JavaScript: 0 violations', !v.length, v.join('; '));
}

await done();
