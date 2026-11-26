// Browser checks for the three hands and <sg-hand-line>. Run by hand or with `npm run check`:
//
//   node packages/components/hand/hand.check.mjs
//
// What it proves in a real page: the signature is real text and survives being removed, emptied or hidden; a line
// that mixes hands is marked and says so once; only pencil can be rubbed out; the grain is warm and playful only
// and sits on pencil only; the hands differ by more than colour; each hand's computed colour meets 4.5:1 on its
// computed ground in both themes; nothing animates; axe passes closed, after a rub-out and with a refused line.

import { harness, settle, tabWalk } from '../../../tools/lib/component-check.mjs';
import { sidewaysScroll } from '../../../tools/lib/overflow.mjs';

const h = await harness();
const { check, open, axe, axeNoJs, done } = h;
const DEMO = '/packages/components/hand/demo.html';
const wait = (page, ms = 60) => page.evaluate(t => new Promise(r => setTimeout(r, t)), ms);

// WCAG relative luminance and ratio, for colours the page resolved to rgb
const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// ── 1. axe, closed, both themes and every register ──
for (const theme of ['light', 'dark']) for (const register of ['quiet', 'warm', 'playful']) {
  const { ctx, page, errors } = await open(`${DEMO}?theme=${theme}&register=${register}`);
  await settle(page);
  const v = await axe(page);
  check(`axe, ${theme}, ${register}: 0 violations`, !v.length, v.join('; '));
  check(`${theme}, ${register}: no console or page errors`, !errors.length, errors.join(' | '));
  await ctx.close();
}
check('axe without JavaScript (the bare attribute): 0 violations', !(await axeNoJs(DEMO)).length);

// ── 2. the signature ──
{
  const { ctx, page } = await open(DEMO);
  await settle(page);
  const sigs = () => page.evaluate(() => Object.fromEntries(['pencil', 'default-sig', 'empty-sig', 'printed', 'own'].map(id => [id, document.querySelector(`#${id} > .sg-hand-sig`)?.textContent ?? null])));
  const s = await sigs();
  check('a pencil line shows `signed` as real text; empty or spaces fall back to (AI); printed and ink carry none',
    s.pencil === 'Almanac (AI)' && s['default-sig'] === '(AI)' && s['empty-sig'] === '(AI)' && s.printed === null && s.own === null, JSON.stringify(s));
  const spoken = await page.evaluate(() => document.querySelector('#default-sig').innerText.replace(/\s+/g, ' ').trim());
  check("the signature is in what is read and copied: the line's text ends with it", spoken.endsWith('(AI)'), spoken);

  // taking it away: delete the node, empty it, hide it with every trick a stylesheet has
  await page.evaluate(() => document.querySelector('#pencil > .sg-hand-sig').remove());
  await wait(page, 40);
  check('the signature is put back when its node is removed', (await sigs()).pencil === 'Almanac (AI)');
  await page.evaluate(() => { document.querySelector('#pencil > .sg-hand-sig').textContent = ''; });
  await wait(page, 40);
  check('and when its text is emptied', (await sigs()).pencil === 'Almanac (AI)');
  await page.evaluate(() => { const e = document.querySelector('#pencil > .sg-hand-sig'); e.hidden = true; e.setAttribute('aria-hidden', 'true'); e.style.display = 'none'; });
  await wait(page, 40);
  const shown = await page.evaluate(() => { const e = document.querySelector('#pencil > .sg-hand-sig'); const r = e.getBoundingClientRect(); return { display: getComputedStyle(e).display, aria: e.getAttribute('aria-hidden'), hidden: e.hidden, w: r.width }; });
  check('and when it is hidden by attribute, aria-hidden or inline style', shown.display === 'inline' && shown.aria === null && !shown.hidden && shown.w > 10, JSON.stringify(shown));
  await page.addStyleTag({ content: '.sg-hand-sig { display: none; visibility: hidden; opacity: 0 }' });
  const css = await page.evaluate(() => { const cs = getComputedStyle(document.querySelector('#pencil > .sg-hand-sig')); return { display: cs.display, visibility: cs.visibility, opacity: cs.opacity }; });
  check('and when a consumer stylesheet tries to hide it', css.display === 'inline' && css.visibility === 'visible' && css.opacity === '1', JSON.stringify(css));
  // control: the same stylesheet does hide an ordinary span, so the probe above could have failed
  const control = await page.evaluate(() => { const s = document.createElement('span'); s.className = 'sg-hand-sig'; s.textContent = 'x'; document.body.append(s); return getComputedStyle(s).display; });
  check('control: that stylesheet hides a signature-class span outside sg-hand-line', control === 'none', control);
  // changing `signed` re-signs; blanking it returns to (AI)
  await page.evaluate(() => document.querySelector('#pencil').setAttribute('signed', 'Casa helper (AI)'));
  await wait(page, 40);
  const changed = (await sigs()).pencil;
  await page.evaluate(() => document.querySelector('#pencil').setAttribute('signed', ' '));
  await wait(page, 40);
  check('changing `signed` changes the signature; blanking it returns to (AI)', changed === 'Casa helper (AI)' && (await sigs()).pencil === '(AI)', changed);
  // the joiners that words are made of survive into the page: the text node holds them, and a signature of only joiners falls back
  const joined = await page.evaluate(async () => {
    const el = document.querySelector('#pencil'), sig = () => el.querySelector(':scope > .sg-hand-sig')?.textContent;
    const out = {};
    for (const [k, v] of Object.entries({ devanagari: 'क्ष\u200Dत्र', persian: 'می\u200Cخواهم', malayalam: 'അവന്\u200D', emoji: '👨\u200D👩\u200D👧', bare: '\u200D\u200C \u200D' })) {
      el.setAttribute('signed', v); await new Promise(r => setTimeout(r, 40)); out[k] = [sig() === v, sig()];
    }
    el.setAttribute('signed', ' '); await new Promise(r => setTimeout(r, 40));
    return out;
  });
  check('a signature keeps the joiners of Devanagari, Persian, Malayalam and emoji words, and a signature of only joiners falls back to (AI)', joined.devanagari[0] && joined.persian[0] && joined.malayalam[0] && joined.emoji[0] && joined.bare[1] === '(AI)', JSON.stringify(Object.fromEntries(Object.entries(joined).map(([k, v]) => [k, v[0]]))));
  // a line that stops being pencil loses it; one that becomes pencil gains it
  const flip = await page.evaluate(async () => {
    const el = document.querySelector('#own'); el.setAttribute('hand', 'pencil'); await new Promise(r => setTimeout(r, 40));
    const gained = el.querySelector(':scope > .sg-hand-sig')?.textContent; el.setAttribute('hand', 'ink'); await new Promise(r => setTimeout(r, 40));
    return { gained, lost: el.querySelector(':scope > .sg-hand-sig') === null };
  });
  check('ink becomes pencil: gains "(AI)"; back to ink: loses it', flip.gained === '(AI)' && flip.lost, JSON.stringify(flip));
  // the bare attribute without the element: the generated signature
  const bare = await page.evaluate(() => [...document.querySelectorAll('li[hand="pencil"]')].map(li => getComputedStyle(li, '::after').content));
  check('a bare [hand="pencil"] element still wears its signature (generated text)', bare.length === 1 && bare[0].includes('Almanac (AI)'), bare.join('|'));
  // a table row: the signature goes inside its last cell, never as a bare child of the row (that makes a stray cell)
  const row = await page.evaluate(() => {
    const tr = document.querySelector('tbody tr[hand="pencil"]');
    return { own: getComputedStyle(tr, '::after').content, last: getComputedStyle(tr.lastElementChild, '::after').content };
  });
  check('a bare pencil table row signs inside its last cell, with no stray cell after it', (row.own === 'none' || row.own === 'normal') && row.last.includes('(AI)'), JSON.stringify(row));
  // a row that carries its own signature span (for a signature other than "(AI)") signs exactly once
  const once = await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<table><tbody><tr hand="pencil" signed="Casa (AI)" id="own-sig"><td>Rate</td><td>12.00 <span class="sg-hand-sig">Casa (AI)</span></td></tr></tbody></table>');
    const tr = document.querySelector('#own-sig'), cell = tr.lastElementChild;
    const generated = getComputedStyle(cell, '::after').content;
    return { spans: cell.querySelectorAll('.sg-hand-sig').length, generated, shown: (cell.textContent + (generated === 'none' || generated === 'normal' ? '' : generated)).split('(AI)').length - 1 };
  });
  check('a pencil row with its own signature span shows one signature, not two', once.spans === 1 && once.shown === 1, JSON.stringify(once));
  await ctx.close();
}

// ── 2b. every ordinary way of hiding the signature from a stylesheet ──
// Each rule below is the kind a consumer might write, !important included; the signature must still be on the pixels.
const TRICKS = {
  'colour: transparent': '.sg-hand-sig { color: transparent !important }',
  'text fill transparent': '.sg-hand-sig { -webkit-text-fill-color: transparent !important }',
  'font-size: 0': '.sg-hand-sig { font-size: 0 !important }',
  'off the screen (position + left)': '.sg-hand-sig { position: absolute !important; left: -9999px !important }',
  'width 0 with overflow hidden': '.sg-hand-sig { display: inline-block !important; width: 0 !important; overflow: hidden !important }',
  'text-indent: -999px': '.sg-hand-sig { display: inline-block !important; text-indent: -999px !important; width: 1px !important; overflow: hidden !important }',
  'filter: opacity(0)': '.sg-hand-sig { filter: opacity(0) !important }',
  'content-visibility: hidden': '.sg-hand-sig { content-visibility: hidden !important }',
  'clip-path: inset(100%)': '.sg-hand-sig { clip-path: inset(100%) !important }',
  'transform: scale(0)': '.sg-hand-sig { display: inline-block !important; transform: scale(0) !important }',
  'height 0 with overflow hidden': '.sg-hand-sig { display: inline-block !important; height: 0 !important; overflow: hidden !important }',
  'margin-left: -9999px': '.sg-hand-sig { margin-left: -9999px !important }',
  'background: currentcolor': '.sg-hand-sig { background: currentcolor !important }',
  'zoom: 0.01': '.sg-hand-sig { zoom: 0.01 !important }',
  'font-size-adjust: 0.0001': '.sg-hand-sig { font-size-adjust: 0.0001 !important }',
  'a thick text stroke in the ground colour': '.sg-hand-sig { -webkit-text-stroke: 8px var(--sg-surface) !important; paint-order: stroke fill !important }',
  'max-width 0': '.sg-hand-sig { display: inline-block !important; max-width: 0 !important; overflow: hidden !important }',
  'display: none, more specific, !important': 'body sg-hand-line#pencil span.sg-hand-sig { display: none !important }',
  'visibility: hidden, more specific, !important': 'html body sg-hand-line#pencil > span.sg-hand-sig { visibility: hidden !important; opacity: 0 !important }',
};
{
  const { ctx, page } = await open(`${DEMO}?theme=light&register=quiet`);
  await settle(page);
  // the signature as the reader would have it: on the pixels (more than one tone in its box), inside the page, and not scaled, clipped or empty
  const shown = async () => {
    const box = await page.evaluate(() => { const e = document.querySelector('#pencil > .sg-hand-sig'); if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { x: r.x, y: r.y + scrollY, w: r.width, h: r.height, fs: parseFloat(cs.fontSize), left: r.left, text: e.textContent }; });
    if (!box || box.w < 10 || box.h < 8 || box.fs < 8 || box.left < 0 || box.text !== 'Almanac (AI)') return { ok: false, box };
    const shot = await page.screenshot({ fullPage: true, clip: { x: box.x, y: box.y, width: Math.ceil(box.w), height: Math.ceil(box.h) } });
    const tones = await page.evaluate(async b64 => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data; const set = new Set(); for (let i = 0; i < d.length; i += 4) set.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); return set.size;
    }, shot.toString('base64'));
    return { ok: tones >= 4, box, tones };
  };
  const base = await shown();
  check('the signature is on the pixels before any trick (the probe can see it)', base.ok, JSON.stringify(base));
  for (const [name, rule] of Object.entries(TRICKS)) {
    await page.evaluate(css => { const s = document.createElement('style'); s.id = 'trick'; s.textContent = css; document.head.append(s); }, rule);
    await wait(page, 50);
    const r = await shown();
    check(`a consumer stylesheet cannot hide the signature: ${name}`, r.ok, JSON.stringify(r));
    await page.evaluate(() => document.querySelector('#trick').remove());
  }
  // an inline !important written by a script is removed by the element within a frame; this goes red if the element stops watching style
  await page.evaluate(() => { document.querySelector('#pencil > .sg-hand-sig').style.setProperty('color', 'transparent', 'important'); });
  await wait(page, 80);
  const inlineTrick = await shown();
  check('an inline style !important set by a script on the signature is removed, and the signature shows', inlineTrick.ok, JSON.stringify(inlineTrick));
  await ctx.close();
}
{
  // control for the probe itself: an ordinary span hidden the same way reads as not shown
  const { ctx, page } = await open(`${DEMO}?theme=light&register=quiet`);
  await settle(page);
  const tones = await page.evaluate(async () => {
    const s = document.createElement('span'); s.textContent = 'Almanac (AI)'; s.style.cssText = 'position:fixed;left:20px;top:20px;color:transparent;font-size:16px'; document.body.append(s);
    return s.getBoundingClientRect().width;
  });
  const shot = await page.screenshot({ clip: { x: 20, y: 20, width: Math.ceil(tones), height: 20 } });
  const n = await page.evaluate(async b64 => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data; const set = new Set(); for (let i = 0; i < d.length; i += 4) set.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); return set.size;
  }, shot.toString('base64'));
  check('control: the pixel probe counts one tone for text that really is transparent', n === 1, `${n} tones`);
  await ctx.close();
}

// ── 2c. the source link is a native link: keyboard, focus, name, target ──
{
  const { ctx, page } = await open(`${DEMO}?theme=light&register=quiet`);
  await settle(page);
  const walk = await tabWalk(page, 3, e => e.localName === 'a' ? 'a:' + e.textContent.trim() : e.localName === 'button' ? 'button' : e.localName);
  check('Tab visits the source link, then the demo button, then leaves the hands; one stop each, in page order', walk[0] === 'a:Bank of England' && walk[1] === 'button' && !walk[2].startsWith('a:'), walk.join(' | '));
  const link = await page.evaluate(() => { const a = document.querySelector('#printed [slot=source] a'); return { tabindex: a.getAttribute('tabindex'), label: a.getAttribute('aria-label'), title: a.getAttribute('title'), display: getComputedStyle(a).display, inLine: a.parentElement.textContent.trim().length > a.textContent.trim().length }; });
  check('the link has no tabindex, aria-label or title, and sits inline in its own line of text (the inline target-size exception)', link.tabindex === null && link.label === null && link.title === null && link.display === 'inline' && link.inLine, JSON.stringify(link));
  await page.reload(); await settle(page);
  await tabWalk(page, 1, () => 0); // the first stop is the source link, reached the way the engine reaches links
  const ring = await page.evaluate(() => {
    const a = document.querySelector('#printed [slot=source] a'), cs = getComputedStyle(a), r = a.getBoundingClientRect();
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return { focused: document.activeElement === a, width: cs.outlineWidth, style: cs.outlineStyle, covered: top !== a && !a.contains(top), onScreen: r.top >= 0 && r.bottom <= innerHeight };
  });
  check('a focused source link has a 2 px ring, is on screen and nothing covers it', ring.focused && ring.width === '2px' && ring.style === 'solid' && !ring.covered, JSON.stringify(ring));
  await ctx.close();
}

// ── 3. a line never mixes hands ──
{
  const { ctx, page } = await open(DEMO);
  await settle(page);
  const r = await page.evaluate(async () => {
    const pause = ms => new Promise(res => setTimeout(res, ms));
    const warns = []; const w = console.warn; console.warn = (...a) => { warns.push(a.join(' ')); };
    const ok = document.createElement('sg-hand-line'); ok.setAttribute('hand', 'pencil'); ok.innerHTML = 'Same hand <span hand="pencil">inside</span>.';
    const bad = document.createElement('sg-hand-line'); bad.setAttribute('hand', 'printed'); bad.innerHTML = 'Printed with <span hand="ink">ink</span> inside.<small slot="source">Series</small>';
    document.querySelector('#lines').append(ok, bad);
    await pause(80);
    const first = { ok: ok.dataset.invalid ?? null, bad: bad.dataset.invalid ?? null, warns: warns.length };
    // churn the line: more mutations must not repeat the console message
    for (let i = 0; i < 5; i++) { bad.append(' more'); bad.querySelector('span').setAttribute('hand', i % 2 ? 'pencil' : 'ink'); await pause(20); }
    bad.querySelector('span').setAttribute('hand', 'printed'); await pause(60);
    const fixed = bad.dataset.invalid ?? null;
    bad.querySelector('span').setAttribute('hand', 'ink'); await pause(60);
    console.warn = w;
    return { first, fixed, again: bad.dataset.invalid ?? null, warnsAfter: warns.length, text: bad.textContent.includes('ink inside'), msg: warns[0] };
  });
  check('same hand inside a line is valid; another hand marks it data-invalid="mixed-hands"', r.first.ok === null && r.first.bad === 'mixed-hands', JSON.stringify(r.first));
  check('the console says so once, however often the line changes', r.first.warns === 1 && r.warnsAfter === 1, `${r.warnsAfter}: ${r.msg}`);
  check('the mark goes when the mix is fixed and returns when it is broken again; the words stay', r.fixed === null && r.again === 'mixed-hands' && r.text);
  // the refused line is visible to its author and to axe
  await page.evaluate(() => { document.querySelector('#lines').insertAdjacentHTML('beforeend', '<sg-hand-line hand="pencil" id="refused">Pencil <span hand="ink">with ink</span>.</sg-hand-line>'); });
  await wait(page, 80);
  const v = await axe(page);
  check('axe with a refused (mixed) line on the page: 0 violations', !v.length, v.join('; '));
  const outline = await page.evaluate(() => getComputedStyle(document.querySelector('#refused')).outlineStyle);
  check('a refused line wears a dashed outline', outline === 'dashed', outline);
  await ctx.close();
}

// ── 4. rub-out: pencil only ──
{
  const { ctx, page } = await open(DEMO);
  await settle(page);
  const before = await page.evaluate(() => document.querySelectorAll('sg-hand-line').length);
  const r = await page.evaluate(() => ({ printed: document.querySelector('#printed').rubOut(), own: document.querySelector('#own').rubOut(), after: document.querySelectorAll('sg-hand-line').length }));
  check('printed and ink lines refuse to be rubbed out', !r.printed && !r.own && r.after === before, JSON.stringify(r));
  await page.click('#rub');
  const gone = await page.evaluate(() => ({ line: !!document.querySelector('#pencil'), n: document.querySelectorAll('sg-hand-line').length }));
  check("a pencil line is rubbed out (the consumer's button), and the others stay", !gone.line && gone.n === before - 1, JSON.stringify(gone));
  const v = await axe(page);
  check('axe after the rub-out: 0 violations', !v.length, v.join('; '));
  const kept = await page.evaluate(() => { const el = document.querySelector('#default-sig'); el.addEventListener('sg-hand-rubout', e => e.preventDefault()); return { returned: el.rubOut(), still: el.isConnected }; });
  check('a listener can cancel the rub-out', !kept.returned && kept.still, JSON.stringify(kept));
  const edits = await page.evaluate(() => ['printed', 'own'].map(id => document.querySelector('#' + id).isContentEditable));
  check('the element makes no printed or ink line editable', edits.every(e => !e), edits.join());
  await ctx.close();
}

// ── 5. the look: style, weight, figures, grain ──
for (const register of ['quiet', 'warm', 'playful']) {
  const { ctx, page } = await open(`${DEMO}?register=${register}`);
  await settle(page);
  const s = await page.evaluate(() => {
    const pick = sel => { const cs = getComputedStyle(document.querySelector(sel)); return { style: cs.fontStyle, weight: cs.fontWeight, num: cs.fontVariantNumeric, bg: cs.backgroundImage }; };
    return { printed: pick('#printed'), pencil: pick('#pencil'), own: pick('#own'), tr: pick('tbody tr:nth-child(3)'), src: pick('#printed > [slot=source]') };
  });
  check(`${register}: pencil italic; printed and ink upright; ink heavier than printed`, s.pencil.style === 'italic' && s.printed.style === 'normal' && s.own.style === 'normal' && +s.own.weight > +s.printed.weight, `${s.printed.weight}/${s.own.weight}`);
  check(`${register}: figures are tabular on every hand`, [s.printed, s.pencil, s.own, s.tr].every(x => x.num.includes('tabular-nums')), s.pencil.num);
  check(`${register}: the pencil grain is ${register === 'quiet' ? 'absent' : 'present'}, and printed and ink never have it`, (s.pencil.bg !== 'none') === (register !== 'quiet') && s.printed.bg === 'none' && s.own.bg === 'none', s.pencil.bg.slice(0, 40));
  check(`${register}: the source line is upright`, s.src.style === 'normal');
  await ctx.close();
}
// a quiet container inside a warm page switches the grain off for what is inside it (register by inheritance)
{
  const { ctx, page } = await open(`${DEMO}?register=warm`);
  await settle(page);
  const r = await page.evaluate(() => {
    const d = document.createElement('div'); d.setAttribute('data-register', 'quiet'); d.innerHTML = '<p hand="pencil" id="q">x</p>'; document.body.append(d);
    const w = document.createElement('p'); w.setAttribute('hand', 'pencil'); w.textContent = 'y'; document.body.append(w);
    return [getComputedStyle(d.firstChild).backgroundImage, getComputedStyle(w).backgroundImage];
  });
  check('a quiet container inside a warm page has no grain; the page around it does', r[0] === 'none' && r[1] !== 'none', r.map(x => x.slice(0, 20)).join(' | '));
  await ctx.close();
}

// ── 6. contrast of what the browser really resolves ──
for (const theme of ['light', 'dark']) for (const register of ['quiet', 'warm']) {
  const { ctx, page } = await open(`${DEMO}?theme=${theme}&register=${register}`);
  await settle(page);
  const rows = await page.evaluate(() => {
    const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const rgb = css => { c.clearRect(0, 0, 1, 1); c.fillStyle = '#000'; c.fillStyle = css; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]]; };
    const bg = rgb(getComputedStyle(document.body).backgroundColor);
    return ['#printed', '#pencil', '#own', '#printed > [slot=source]'].map(sel => ({ sel, fg: rgb(getComputedStyle(document.querySelector(sel)).color), bg }));
  });
  for (const r of rows) {
    const c = ratio(r.fg, r.bg);
    check(`${theme}, ${register}: ${r.sel} is ${c.toFixed(2)}:1 on the page`, c >= 4.5, c.toFixed(2));
  }
  await ctx.close();
}
// the grain is really on the pixels of a warm pencil line, and absent from a quiet one
{
  const tones = async register => {
    const { ctx, page } = await open(`${DEMO}?theme=light&register=${register}`);
    await settle(page);
    const box = await page.locator('#default-sig').boundingBox();
    const shot = await page.screenshot({ clip: { x: box.x + box.width - 8, y: box.y, width: 8, height: box.height } }); // right of the text: bare ground and grain only
    const n = await page.evaluate(async b64 => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data; const set = new Set(); for (let i = 0; i < d.length; i += 4) set.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); return set.size;
    }, shot.toString('base64'));
    await ctx.close();
    return n;
  };
  const warm = await tones('warm'), quiet = await tones('quiet');
  check('the hatch is on the pixels: a strip of warm pencil ground has two or more tones, a quiet one has one', warm >= 2 && quiet === 1, `warm ${warm}, quiet ${quiet}`);
}

// ── 7. motion and phone width ──
for (const reduced of [false, true]) {
  const { ctx, page } = await open(`${DEMO}?register=playful`, { reduced });
  await settle(page);
  const n = await page.evaluate(() => document.getAnimations().length + [...document.querySelectorAll('[hand], sg-hand-line, .sg-hand-sig')].filter(e => { const cs = getComputedStyle(e); return cs.transitionDuration.split(',').some(d => parseFloat(d) > 0) || cs.animationName !== 'none'; }).length);
  check(`playful${reduced ? ', reduced motion' : ''}: nothing in the hands animates or transitions`, n === 0, String(n));
  await ctx.close();
}
// ── 7b. reflow with a long signature at 200% text, a compact line, other spellings ──
for (const register of ['quiet', 'warm', 'playful']) {
  const { ctx, page } = await open(`${DEMO}?register=${register}`, { width: 390 });
  await settle(page);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
    document.querySelector('#lines').insertAdjacentHTML('beforeend',
      '<sg-hand-line hand="pencil" signed="Almanac, reading the Bank of England (AI)">A pencil line with a long signature.</sg-hand-line>' +
      '<sg-hand-line hand="pencil" signed="Almanac-reading-the-Bank-of-England-series-for-the-month-(AI)">And one with no spaces in it.</sg-hand-line>');
  });
  await wait(page, 80);
  const o = await sidewaysScroll(page, 390);
  check(`${register}, 390 px, text at 200%: a 40-character and a 70-character signature do not scroll the page sideways`, o.scrollWidth <= 390, String(o.scrollWidth));
  await ctx.close();
}
{
  const { ctx, page } = await open(DEMO);
  await settle(page);
  const r = await page.evaluate(async () => {
    const pause = ms => new Promise(res => setTimeout(res, ms));
    const el = document.createElement('sg-hand-line'); el.setAttribute('hand', 'pencil'); el.textContent = 'Diesel easing.';
    document.querySelector('#lines').append(el); await pause(80);
    const touching = document.createElement('sg-hand-line'); touching.setAttribute('hand', 'pencil'); touching.innerHTML = '<span>Diesel</span>'; document.querySelector('#lines').append(touching); await pause(80);
    const spellings = ['PENCIL', ' pencil ', 'Pencil'].map(v => { const e = document.createElement('sg-hand-line'); e.setAttribute('hand', v); e.textContent = 'Word '; document.querySelector('#lines').append(e); return e; });
    const bare = document.createElement('p'); bare.setAttribute('hand', 'Pencil'); bare.textContent = 'Bare'; document.body.append(bare);
    await pause(80);
    return { text: el.textContent, inner: el.innerText, touching: touching.textContent,
      spellings: spellings.map(e => ({ style: getComputedStyle(e).fontStyle, sig: e.querySelector(':scope > .sg-hand-sig')?.textContent ?? null })), bare: getComputedStyle(bare).fontStyle };
  });
  check('a compact line has a real space before its signature (text, innerText and a copy)', r.text === 'Diesel easing. (AI)' && r.inner === 'Diesel easing. (AI)' && r.touching === 'Diesel (AI)', JSON.stringify(r));
  check('hand="PENCIL", " pencil " and "Pencil" are drawn as pencil and signed; a bare hand="Pencil" is italic too', r.spellings.every(x => x.style === 'italic' && x.sig === '(AI)') && r.bare === 'italic', JSON.stringify(r));
  await ctx.close();
}
for (const width of [320, 390]) for (const register of ['quiet', 'warm', 'playful']) {
  const { ctx, page } = await open(`${DEMO}?register=${register}`, { width });
  await settle(page);
  const o = await sidewaysScroll(page, width);
  check(`${register} at ${width} px: the page does not scroll sideways`, o.scrollWidth <= width, String(o.scrollWidth));
  await ctx.close();
}

// ── 5. a signature of any name or length is drawn, whole, and cannot be taken off ──
{
  const sigs = [
    ['named', 'Wright (AI)'],
    ['short', 'W'],
    ['long', 'Wright and the helpers at the counter (AI) '.repeat(8).trim()],
    ['devanagari', 'राइट (एआई)'],
    ['tamil', 'ரைட் (AI)'],
    ['arabic', 'رايت (ذكاء)'],
  ];
  const html = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Signatures</title>
<link rel="stylesheet" href="/packages/tokens/fonts.css"><link rel="stylesheet" href="/packages/tokens/tokens.css"><link rel="stylesheet" href="/packages/components/hand/hand.css">
<style>body { margin: 0; background: var(--sg-surface); color: var(--sg-text); font: 1.125rem/1.5 var(--sg-font-body); } main { padding: 16px; } sg-hand-line { display: block; margin: 0 0 16px; }</style></head>
<body><main>${sigs.map(([id, s]) => `<sg-hand-line id="${id}" hand="pencil" signed="${s}"><p>The figure is 198.58p a litre.</p></sg-hand-line>`).join('')}</main>
<script type="module">import '/packages/components/hand/hand.js'; await document.fonts.ready; window.__sigReady = true;</script></body></html>`;
  for (const width of [1280, 390]) {
    const { ctx, page, errors } = await h.openHtml(`hand-signatures-${width}`, html, { width, height: 800 });
    await page.waitForFunction(() => window.__sigReady === true);
    await settle(page);
    const read = () => page.evaluate(ids => Object.fromEntries(ids.map(id => { const e = document.querySelector(`#${id} > .sg-hand-sig`); const r = e?.getBoundingClientRect(); return [id, { text: e?.textContent ?? null, w: r ? Math.round(r.width) : 0, hh: r ? Math.round(r.height) : 0, right: r ? Math.round(r.right) : 0 }]; })), sigs.map(s => s[0]));
    const same = (got, id) => got[id].text === sigs.find(s => s[0] === id)[1];
    const r0 = await read();
    check(`${width} px: each signature is drawn exactly as written: ${sigs.map(s => s[0]).join(', ')} (the long one ${r0.long.text?.length} characters)`, sigs.every(([id]) => same(r0, id) && r0[id].w > 0 && r0[id].hh > 0), JSON.stringify(r0));
    check(`${width} px: the long signature wraps inside the screen: its right edge is ${r0.long.right} px of ${width}`, r0.long.right <= width && (await page.evaluate(() => document.documentElement.scrollWidth)) <= width, String(r0.long.right));
    // none of them can be taken off: removed, emptied, hidden
    await page.evaluate(ids => ids.forEach(id => document.querySelector(`#${id} > .sg-hand-sig`).remove()), sigs.map(s => s[0]));
    await wait(page, 120);
    const r1 = await read();
    check(`${width} px: after every signature node is removed, each is put back as written`, sigs.every(([id]) => same(r1, id)), JSON.stringify(r1));
    await page.evaluate(ids => ids.forEach(id => { const e = document.querySelector(`#${id} > .sg-hand-sig`); e.textContent = ''; e.hidden = true; e.setAttribute('aria-hidden', 'true'); e.style.display = 'none'; }), sigs.map(s => s[0]));
    await wait(page, 120);
    const r2 = await read();
    const shown = await page.evaluate(ids => ids.every(id => { const e = document.querySelector(`#${id} > .sg-hand-sig`); return !e.hidden && getComputedStyle(e).display !== 'none' && e.getAttribute('aria-hidden') !== 'true'; }), sigs.map(s => s[0]));
    check(`${width} px: after each is emptied, hidden and aria-hidden, each is back, written as it was and shown`, sigs.every(([id]) => same(r2, id)) && shown, JSON.stringify(r2));
    // the comparison can fail: the line puts a cut signature back at once, so the control feeds the comparator a cut reading and a wrong one
    check('control: the same comparison reads red for a long signature cut down to one word, and for a named one with its name changed', !same({ long: { text: 'Wright' } }, 'long') && !same({ named: { text: 'Almanac (AI)' } }, 'named'));
    if (width === 1280) { const v = await axe(page); check('axe, all six signatures: 0 violations', !v.length, v.join('; ')); }
    check(`${width} px: no page errors`, !errors.length, errors.join('; '));
    await ctx.close();
  }
}

await done();
