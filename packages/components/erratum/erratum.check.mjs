// Browser checks for <sg-erratum>. Run by hand or with `npm run check`:
//
//   node packages/components/erratum/erratum.check.mjs
//
// What it proves in a real page: Read unpins the slip and the original page content (the same node) and the six fields
// stay in the page; Pin brings it back; role=status on the slip and one announcement however often it is reconnected or
// redrawn (a control shows the counter can reach two); the public variant has no button, is not announced and stays
// pinned; the warm and playful tilt is a still transform, the same under reduced motion, and flat in quiet, after Read
// and in print; no radius, no shadow, nothing animates; markup in a field stays text; a correction missing a field is
// marked and says so; with JavaScript off the authored fields read in place; text is 4.5:1 on its painted ground in every
// palette, theme and register; the Read button is a 44 px target with a visible focus ring; 390 px does not scroll
// sideways; axe is clean closed, read, public, at 390 px and without JavaScript.

import { harness, settle } from '../../../tools/lib/component-check.mjs';
import { sidewaysScroll } from '../../../tools/lib/overflow.mjs';

const h = await harness();
const { check, open, axe, axeNoJs } = h;
const DEMO = '/packages/components/erratum/demo.html';
const palettes = ['susegad', 'casa', 'azulejo', 'haldi'], themes = ['light', 'dark'], registers = ['quiet', 'warm', 'playful'];
const wait = (page, ms = 120) => page.evaluate(t => new Promise(r => setTimeout(r, t)), ms);

// ── colours as painted ──
const PAINT = () => {
  const c = document.createElement('canvas'); c.width = c.height = 1;
  const g = c.getContext('2d', { willReadFrequently: true });
  const rgb = css => { g.clearRect(0, 0, 1, 1); g.fillStyle = '#000'; g.fillStyle = css; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data]; };
  const lum = ([r, g2, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g2) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const ground = n => { for (let e = n; e; e = e.parentElement) { const p = rgb(getComputedStyle(e).backgroundColor); if (p[3] > 250) return p; } return rgb(getComputedStyle(document.body).backgroundColor); };
  const seen = [];
  for (const root of document.querySelectorAll('#page, #public, #already')) for (const n of root.querySelectorAll('.sg-erratum-head, .sg-erratum-label, dd, .sg-erratum-by, .sg-erratum-compact, .sg-erratum-read')) {
    if (n.closest('[hidden]')) continue;
    seen.push({ cls: n.className || n.tagName.toLowerCase(), ratio: ratio(rgb(getComputedStyle(n).color), ground(n)) });
  }
  return seen;
};

// ── 1. contrast on the painted pixels ──
{
  let worst = { ratio: 99, at: '' }, runs = 0;
  for (const palette of palettes) for (const theme of themes) for (const register of registers) {
    const { ctx, page } = await open(`${DEMO}?palette=${palette}&theme=${theme}&register=${register}`);
    await settle(page);
    for (const r of await page.evaluate(PAINT)) { runs++; if (r.ratio < worst.ratio) worst = { ratio: r.ratio, at: `${palette}/${theme}/${register} ${r.cls}` }; }
    await ctx.close();
  }
  check(`text, labels, byline, compact line and button: the lowest of ${runs} measured is ${worst.ratio.toFixed(2)}:1 (4.5:1 needed) at ${worst.at}`, runs >= 4 * 2 * 3 * 20 && worst.ratio >= 4.5);
  const { ctx, page } = await open(`${DEMO}?theme=light`);
  await settle(page);
  await page.addStyleTag({ content: 'sg-erratum .sg-erratum-label { color: #a9a9a9 !important }' });
  const low = Math.min(...(await page.evaluate(PAINT)).filter(r => /label/.test(r.cls)).map(r => r.ratio));
  check(`control: a pale grey planted on the labels reads ${low.toFixed(2)}:1, so the measurement can fail`, low < 4.5);
  await ctx.close();
}

// ── 2. Read unpins; the original stays ──
{
  const { ctx, page, errors } = await open(`${DEMO}?register=warm`);
  await settle(page);
  await page.evaluate(() => { window.__orig = document.getElementById('original'); window.__origText = window.__orig.textContent; });
  const before = await page.evaluate(() => { const b = document.querySelector('#page .sg-erratum-read'), r = b.getBoundingClientRect(); return { label: b.textContent, pinned: document.getElementById('page').dataset.pinned, w: r.width, h: r.height, role: document.querySelector('#page .sg-erratum-note').getAttribute('role') }; });
  check('before Read: pinned, the button says Mark as read, the slip is role=status, the button is a 44 px target', before.pinned === 'true' && before.label === 'Mark as read' && before.role === 'status' && before.w >= 44 && before.h >= 44, JSON.stringify(before));
  await page.focus('#page .sg-erratum-read');
  const ring = await page.keyboard.press('Tab').then(() => page.keyboard.press('Shift+Tab')).then(() => page.evaluate(() => { const cs = getComputedStyle(document.querySelector('#page .sg-erratum-read')); return { style: cs.outlineStyle, w: parseFloat(cs.outlineWidth), focused: document.activeElement?.className }; }));
  check('the focused Read button has a visible focus ring (2 px outline)', ring.style !== 'none' && ring.w >= 2 && /sg-erratum-read/.test(ring.focused), JSON.stringify(ring));
  await page.keyboard.press('Enter');
  await wait(page, 60);
  const after = await page.evaluate(() => {
    const e = document.getElementById('page'), o = document.getElementById('original');
    const rect = n => { const r = n.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; };
    const said = e.querySelector('[data-field="said"] dd');
    return { same: o === window.__orig, inPage: e.contains(o), origText: o.textContent === window.__origText, origRect: rect(o), pinned: e.dataset.pinned, readAttr: e.hasAttribute('read'),
      noteHidden: e.querySelector('.sg-erratum-note').hidden, compact: e.querySelector('.sg-erratum-compact').hidden ? null : e.querySelector('.sg-erratum-compact').textContent,
      said: said?.textContent ?? null, fields: e.querySelectorAll('.sg-erratum-row').length, label: e.querySelector('.sg-erratum-read').textContent,
      focus: document.activeElement === e.querySelector('.sg-erratum-read'), transform: getComputedStyle(e.querySelector('.sg-erratum-slip')).transform };
  });
  check('after Read: the original is still in the page (same node, same text, drawn, ' + `${after.origRect.w} x ${after.origRect.h} px` + ') and the correction is still in the DOM, all four fields, the said text included', after.same && after.inPage && after.origText && after.origRect.h > 20 && after.said === 'Reception opens at 9 am.' && after.fields === 4, JSON.stringify(after));
  check('after Read: unpinned (data-pinned=false, read attribute), one compact line with the true text and the date, the button now says "Show the correction", focus stayed on it, tilt gone', after.pinned === 'false' && after.readAttr && after.noteHidden && after.compact === 'Correction, 8 Nov 2026: Reception opens at 10 am.' && after.label === 'Show the correction' && after.focus && after.transform === 'none', JSON.stringify(after));
  const v = await axe(page);
  check('axe with the correction read: 0 violations', !v.length, v.join('; '));
  await page.keyboard.press('Enter');
  await wait(page, 60);
  const again = await page.evaluate(() => { const e = document.getElementById('page'); const n = e.querySelector('.sg-erratum-note'); const r = n.getBoundingClientRect(); return { pinned: e.dataset.pinned, hidden: n.hidden, h: r.height, label: e.querySelector('.sg-erratum-read').textContent, read: e.hasAttribute('read') }; });
  check('Show the correction pins it again: the whole slip is back and the button says Mark as read', again.pinned === 'true' && !again.hidden && again.h > 100 && again.label === 'Mark as read' && !again.read, JSON.stringify(again));
  const pre = await page.evaluate(() => { const e = document.getElementById('already'); return { pinned: e.dataset.pinned, compact: !e.querySelector('.sg-erratum-compact').hidden, note: e.querySelector('.sg-erratum-note').hidden, label: e.querySelector('.sg-erratum-read').textContent }; });
  check('a correction rendered with the read attribute starts unpinned', pre.pinned === 'false' && pre.compact && pre.note && pre.label === 'Show the correction', JSON.stringify(pre));
  check('no console or page errors', !errors.length, errors.join(' | '));
  await ctx.close();
}

// ── 3. the public variant ──
{
  const { ctx, page } = await open(`${DEMO}?register=playful`);
  await settle(page);
  const p = await page.evaluate(() => { const e = document.getElementById('public'); return { button: e.querySelectorAll('button').length, role: e.querySelector('.sg-erratum-note').getAttribute('role'), pinned: e.dataset.pinned, noteVisible: e.querySelector('.sg-erratum-note').getBoundingClientRect().height > 100, unpin: (e.unpin(), e.dataset.pinned) }; });
  check('public: no button, role=note (printed, not an event), always pinned and visible; unpin() changes nothing', p.button === 0 && p.role === 'note' && p.pinned === 'true' && p.noteVisible && p.unpin === 'true', JSON.stringify(p));
  const v = await axe(page);
  check('axe, playful, with the public variant on the page: 0 violations', !v.length, v.join('; '));
  await ctx.close();
}

// ── 4. announced once ──
{
  const html = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Erratum announce</title>
<script src="/tools/harness/demo.js"></script><link rel="stylesheet" href="/packages/components/erratum/erratum.css"></head>
<body><main><h1>Erratum announce</h1><div id="holder"><sg-erratum id="e"><dl>
<dt>What was said</dt><dd data-field="said">Reception opens at 9 am.</dd><dt>What is true</dt><dd data-field="true">Reception opens at 10 am.</dd>
<dt>Why</dt><dd data-field="why">The winter timetable started.</dd><dt>What it changes</dt><dd data-field="changes">Early arrivals wait outside.</dd>
<dt>Written by</dt><dd data-field="by">Asha</dd><dt>Written on</dt><dd data-field="date"><time datetime="2026-11-08">8 Nov 2026</time></dd></dl></sg-erratum>
<sg-erratum id="p" variant="public"><dl><dt>What was said</dt><dd data-field="said">A</dd><dt>What is true</dt><dd data-field="true">B</dd><dt>Why</dt><dd data-field="why">C</dd><dt>What it changes</dt><dd data-field="changes">D</dd><dt>Written by</dt><dd data-field="by">E</dd><dt>Written on</dt><dd data-field="date"><time datetime="2026-11-08">8 Nov 2026</time></dd></dl></sg-erratum></div></main>
<script type="module">import '/packages/components/erratum/erratum.js'; window.__done = true;</script></body></html>`;
  const run = async (stub, broken = false) => {
    const ctx = await h.context({ viewport: { width: 1000, height: 800 } });
    await ctx.route('**/__check/announce.html', r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
    // broken: serve the core with the once-rule removed; the same manipulations must then say it again (the control)
    if (broken) await ctx.route('**/erratum.core.js', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace('if (told.has(key)) return false;', '') }); });
    await ctx.addInitScript(({ stub }) => {
      window.__said = [];
      if (stub) { const say = function (t) { window.__said.push(t); }; document.ariaNotify = say; Element.prototype.ariaNotify = say; }
      else { delete Document.prototype.ariaNotify; delete Element.prototype.ariaNotify; }
      // region path: record every non-empty text a live region gets
      new MutationObserver(() => { for (const r of document.querySelectorAll('[data-sg-announcer]')) if (r.textContent && window.__last !== r.textContent) { window.__last = r.textContent; window.__said.push('region:' + r.textContent); } }).observe(document, { childList: true, subtree: true, characterData: true });
    }, { stub });
    const page = await ctx.newPage();
    await page.goto(`${h.server.url}/__check/announce.html`);
    await page.waitForFunction(() => window.__done === true);
    await wait(page, 400);
    const first = await page.evaluate(() => window.__said.length);
    await wait(page, 2300); // past the announcer's own 2 s repeat window, so only the element's rule can hold the count at one
    await page.evaluate(() => { const e = document.getElementById('e'); const parent = e.parentElement; for (let i = 0; i < 3; i++) { e.remove(); parent.prepend(e); } });
    await wait(page, 400);
    await page.evaluate(() => { const e = document.getElementById('e'); e.data = structuredClone(e.data); e.data = { ...e.data }; e.setAttribute('variant', 'page'); e.setAttribute('register', 'warm'); });
    await wait(page, 400);
    await page.click('#e .sg-erratum-read'); await wait(page, 100); await page.click('#e .sg-erratum-read'); await wait(page, 400);
    const same = await page.evaluate(() => [...window.__said]);
    await page.evaluate(() => { const e = document.getElementById('e'); e.data = { ...e.data, true: 'Reception opens at 11 am.' }; });
    await wait(page, 400);
    const changed = await page.evaluate(() => [...window.__said]);
    await ctx.close();
    return { first, same, changed };
  };
  const mutant = await run(true, true);
  check(`control: with the once-rule removed the same manipulations say it ${mutant.same.length} times, so the count can fail`, mutant.same.length > 1, JSON.stringify(mutant.same));
  for (const [name, stub] of [['ariaNotify', true], ['live region', false]]) {
    const r = await run(stub);
    const mine = a => a.filter(s => /Reception opens at 10 am/.test(s));
    check(`announced once (${name}): one sentence at load, still one after 3 reconnects, 2 redraws, 2 attribute changes and Read twice; the public slip said nothing`,
      r.first === 1 && mine(r.same).length === 1 && r.same.length === 1, JSON.stringify(r.same));
    check(`control (${name}): a different correction is a second announcement, so the counter can reach two`, r.changed.length === 2 && /11 am/.test(r.changed[1]), JSON.stringify(r.changed));
  }
}

// ── 5. the tilt is still, and flat where it should be ──
{
  const probe = () => ['page', 'public'].map(id => { const s = document.querySelector(`#${id} .sg-erratum-slip`); return [id, getComputedStyle(s).transform, getComputedStyle(s, '::before').content]; });
  const angle = m => { if (m === 'none') return 0; const [a, b] = m.match(/matrix\(([^)]+)\)/)[1].split(',').map(Number); return +(Math.atan2(b, a) * 180 / Math.PI).toFixed(2); };
  const got = {};
  for (const register of registers) for (const reduced of [false, true]) {
    const ctx = await h.context({ viewport: { width: 1000, height: 800 }, reducedMotion: reduced ? 'reduce' : 'no-preference' });
    const page = await ctx.newPage();
    await page.goto(`${h.server.url}${DEMO}?register=${register}`);
    await page.waitForFunction(() => window.__ready === true);
    const [pg, pub] = await page.evaluate(probe);
    const anim = await page.evaluate(() => document.getAnimations().length);
    got[`${register}${reduced ? '/reduced' : ''}`] = { page: angle(pg[1]), pub: angle(pub[1]), pin: pg[2], anim };
    await ctx.close();
  }
  const g = got;
  check('quiet: no tilt, no pin, a ruled slip', g.quiet.page === 0 && g.quiet.pin === 'none' && g.quiet['quiet/reduced']?.page === undefined && g['quiet/reduced'].page === 0, JSON.stringify(g));
  check(`warm: a slight pin tilt (${g.warm.page} deg), the same under reduced motion (${g['warm/reduced'].page} deg), a pin drawn`, g.warm.page !== 0 && Math.abs(g.warm.page) <= 1 && g.warm.page === g['warm/reduced'].page && g.warm.pin !== 'none', JSON.stringify(g));
  check(`playful: a tilt of ${g.playful.page} deg, the same under reduced motion, a pin drawn`, g.playful.page !== 0 && Math.abs(g.playful.page) <= 2 && g.playful.page === g['playful/reduced'].page && g.playful.pin !== 'none', JSON.stringify(g));
  check('nothing animates in any register, with or without reduced motion (document.getAnimations() is empty)', Object.values(g).every(x => x.anim === 0), JSON.stringify(g));
  check('the public slip is flat in every register (a printed correction does not tilt), while the pinned page slip is not', Object.values(g).every(x => x.pub === 0) && g.warm.page !== 0, JSON.stringify(g));
}

// ── 6. document rules ──
for (const register of registers) {
  const { ctx, page } = await open(`${DEMO}?register=${register}`);
  await settle(page);
  const r = await page.evaluate(() => { const bad = []; for (const s of document.querySelectorAll('sg-erratum')) for (const n of [s, ...s.querySelectorAll('*')]) for (const pe of [null, '::before']) { const cs = getComputedStyle(n, pe); if (/[1-9]/.test(cs.borderRadius) || cs.boxShadow !== 'none') bad.push(n.className || n.tagName); } return bad; });
  check(`${register}: no radius and no shadow on anything, pin included`, !r.length, r.join(','));
  await ctx.close();
}

// ── 7. text is data; an incomplete correction says so ──
{
  const { ctx, page } = await open(DEMO);
  await settle(page);
  const x = await page.evaluate(() => { const e = document.getElementById('hostile'); return { imgs: e.querySelectorAll('img').length, scripts: e.querySelectorAll('script, b, a').length, text: e.textContent, invalid: e.dataset.invalid ?? null }; });
  check('hostile strings render as text in every field: no img, script, b or link; the characters are there', x.imgs === 0 && x.scripts === 0 && x.text.includes('<img src=x onerror=alert(1)>') && x.text.includes('javascript:alert(1)') && x.text.includes('<b>bold</b>') && x.text.includes('<script>alert(2)</script>') && !x.invalid, JSON.stringify(x));
  const i = await page.evaluate(() => { const e = document.getElementById('incomplete'); const p = e.querySelector('.sg-erratum-refusal'); const r = p?.getBoundingClientRect(); return { invalid: e.dataset.invalid, line: p?.textContent, w: r?.width, h: r?.height, buttons: e.querySelectorAll('button').length, status: e.querySelectorAll('[role=status]').length, text: e.textContent }; });
  check('a correction missing fields: data-invalid="incomplete", a visible line, what it has shown as written, no button, not role=status', i.invalid === 'incomplete' && /incomplete/.test(i.line ?? '') && i.w > 100 && i.h > 10 && i.buttons === 0 && i.status === 0 && i.text.includes('Rooms are 4.'), JSON.stringify(i));
  await ctx.close();
}

// ── 8. JavaScript off: the authored fields read in place ──
{
  const ctx = await h.context({ viewport: { width: 1000, height: 800 }, javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(`${h.server.url}${DEMO}`);
  const r = await page.evaluate(() => { const e = document.getElementById('page'); const dds = [...e.querySelectorAll('dd[data-field]')]; return { n: dds.length, shown: dds.every(d => d.getBoundingClientRect().height > 10), order: dds.map(d => d.getAttribute('data-field')).join(), text: e.innerText.replace(/\s+/g, ' ').trim(), orig: document.getElementById('original').getBoundingClientRect().height > 20 }; });
  check('JavaScript off: the six fields and the original page content are on screen, in order, with their labels', r.n === 6 && r.shown && r.order === 'said,true,why,changes,by,date' && /Previously stated Reception opens at 9 am\. Corrected to Reception opens at 10 am\./.test(r.text) && r.orig, JSON.stringify(r));
  await ctx.close();
  const v = await axeNoJs(DEMO);
  check('axe without JavaScript: 0 violations', !v.length, v.join('; '));
}

// ── 9. print ──
if (h.engine !== 'chromium') h.skip('print emulation', 'Chromium only here');
else {
  const { ctx, page } = await open(`${DEMO}?register=playful`);
  await settle(page);
  await page.emulateMedia({ media: 'print' });
  const r = await page.evaluate(() => ({ transform: getComputedStyle(document.querySelector('#page .sg-erratum-slip')).transform, button: getComputedStyle(document.querySelector('#page .sg-erratum-read')).display, pin: getComputedStyle(document.querySelector('#page .sg-erratum-slip'), '::before').display, pub: document.querySelector('#public .sg-erratum-note').getBoundingClientRect().height > 100, color: getComputedStyle(document.querySelector('#public dd')).color }));
  check('print: flat (no tilt, no pin), the Read button does not print, the public correction does, in black', r.transform === 'none' && r.button === 'none' && r.pin === 'none' && r.pub && r.color === 'rgb(0, 0, 0)', JSON.stringify(r));
  await ctx.close();
}

// ── 10. the phone and axe ──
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
  check('390 px, playful (the most tilt): nothing scrolls sideways, nothing clipped to hide it', wide.overflow === 0 && !wide.clipped, JSON.stringify(wide));
  const small = await page.evaluate(() => Math.min(...[...document.querySelectorAll('sg-erratum dd, sg-erratum .sg-erratum-label, sg-erratum .sg-erratum-by')].map(n => parseFloat(getComputedStyle(n).fontSize))));
  check(`390 px: the smallest text is ${small.toFixed(1)}px (15 px or more)`, small >= 15);
  const tap = await page.evaluate(() => { const r = document.querySelector('#page .sg-erratum-read').getBoundingClientRect(); return [r.width, r.height]; });
  check(`390 px: the Read button is ${tap.map(Math.round).join(' x ')} px (44 or more each way)`, tap[0] >= 44 && tap[1] >= 44);
  const v = await axe(page);
  check('axe, 390 px, playful dark: 0 violations', !v.length, v.join('; '));
  await ctx.close();
}

await h.done();
