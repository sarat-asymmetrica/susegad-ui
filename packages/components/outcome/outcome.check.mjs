// Browser checks for <sg-outcome>. Run by hand or with `npm run check`:
//
//   node packages/components/outcome/outcome.check.mjs
//   node packages/components/outcome/outcome.check.mjs --engine=webkit
//   node packages/components/outcome/outcome.check.mjs --break=quiet   (plants a green fill on the quiet chip; the one-colour-set clauses must go red)
//   node packages/components/outcome/outcome.check.mjs --break=clip    (squeezes the chips so their text clips; the 200 percent and text-spacing clauses must go red)
//
// What it proves in a real page: the chips are real radios in a fieldset with a legend, named by their legend; every
// chip is 48 px or more each way (the label and the input, measured) in every register, also at 390 px; the arrow keys
// move and choose as native radios do and focus is visible; with JavaScript off the chips are drawn by CSS alone and
// the form posts the chosen value; markup in a label shows as text; and the quiet chip is drawn exactly like the
// others: in every palette x theme x register, every chip shares one set of colours when open and one when chosen.

import { harness, settle } from '../../../tools/lib/component-check.mjs';
import { sidewaysScroll } from '../../../tools/lib/overflow.mjs';

const BREAK = (process.argv.find(a => a.startsWith('--break=')) ?? '').slice(8);
const h = await harness();
const { check, open, axe, axeNoJs } = h;
const DEMO = '/packages/components/outcome/demo.html';
const palettes = ['susegad', 'casa', 'azulejo', 'haldi'], themes = ['light', 'dark'], registers = ['quiet', 'warm', 'playful'];
const SHOTS = '.shots/outcome';

// ── in-page: colours of one chip, and contrast ──
const chipLook = () => {
  const px = c => { const k = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); k.clearRect(0, 0, 1, 1); k.fillStyle = c; k.fillRect(0, 0, 1, 1); const [r, g, b, a] = k.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  return [...document.querySelectorAll('#built label:has(> input)')].map(l => {
    const cs = getComputedStyle(l), dot = getComputedStyle(l, '::before');
    const colours = [cs.color, cs.backgroundColor, cs.borderTopColor, cs.borderRightColor, cs.borderBottomColor, cs.borderLeftColor, dot.color, dot.backgroundColor, dot.borderTopColor].join('|');
    return { text: l.textContent.trim(), checked: l.querySelector('input').checked, quiet: l.hasAttribute('data-quiet'), colours, text_on_fill: ratio(px(cs.color), px(cs.backgroundColor)), edge: ratio(px(cs.borderTopColor), px(cs.backgroundColor)) };
  });
};
const setTheme = (page, palette, theme, register) => page.evaluate(([p, t, r]) => { const d = document.documentElement; d.dataset.palette = p; d.dataset.theme = t; d.dataset.register = r; }, [palette, theme, register]);
const raf2 = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

// ── 1. the draw, the roles, the targets, the keys ──
{
  const { ctx, page, errors } = await open(`${DEMO}?register=quiet`, { width: 1280 });
  await settle(page);
  const shape = await page.evaluate(() => {
    const groups = [...document.querySelectorAll('sg-outcome')].map(o => ({ id: o.id, fieldset: !!o.querySelector(':scope > fieldset'), legend: o.querySelector('legend')?.textContent, radios: o.querySelectorAll('input[type="radio"]').length, names: [...new Set([...o.querySelectorAll('input')].map(i => i.name))].join(), skin: o.dataset.skin }));
    return groups;
  });
  check('three groups, each a fieldset with a legend and native radios sharing one name', shape.length === 3 && shape.every(g => g.fieldset && g.legend && g.radios >= 2 && !g.names.includes(',')) && shape.map(g => g.radios).join() === '4,4,2', JSON.stringify(shape));
  const roles = await Promise.all([['How did the call go', 4], ['How did the visit go', 4]].map(async ([name, n]) => ({ name, n, got: await page.getByRole('group', { name }).getByRole('radio').count() })));
  check('each group is named by its legend and holds its radios (by role and name)', roles.every(r => r.n === r.got), JSON.stringify(roles));
  const quiet = await page.evaluate(() => ({ written: [...document.querySelectorAll('#written label[data-quiet]')].map(l => l.textContent.trim()), built: [...document.querySelectorAll('#built label[data-quiet]')].map(l => l.textContent.trim()), built_checked: document.querySelector('#built').value }));
  check('the quiet option is marked data-quiet from the quiet attribute (written markup and built markup), one each', quiet.written.join() === 'Nothing happened' && quiet.built.join() === 'Nothing happened' && quiet.built_checked === 'nothing-happened', JSON.stringify(quiet));

  // hostile strings are text
  const evil = await page.evaluate(() => { const o = document.getElementById('hostile'); return { imgs: o.querySelectorAll('img').length, links: o.querySelectorAll('a').length, labels: [...o.querySelectorAll('label')].map(l => l.textContent), pwn: window.__pwn ?? null }; });
  check('markup and a javascript: string in a label show as text: no img, no link, the characters intact', evil.imgs === 0 && evil.links === 0 && evil.labels[0] === '<img src=x onerror=alert(1)>' && evil.labels[1] === 'javascript:alert(1)', JSON.stringify(evil));

  // targets: label and input, every register, desktop and 390
  const targets = async () => page.evaluate(() => [...document.querySelectorAll('sg-outcome label:has(> input)')].map(l => { const a = l.getBoundingClientRect(), b = l.querySelector('input').getBoundingClientRect(); return { t: l.textContent.trim().slice(0, 20), lw: a.width, lh: a.height, iw: b.width, ih: b.height }; }));
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    let worst = Infinity, at = '';
    for (const r of registers) {
      await setTheme(page, 'susegad', 'light', r); await raf2(page);
      for (const c of await targets()) { const m = Math.min(c.lw, c.lh, c.iw, c.ih); if (m < worst) { worst = m; at = `${r} "${c.t}" ${c.lw.toFixed(1)}x${c.lh.toFixed(1)} input ${c.iw.toFixed(1)}x${c.ih.toFixed(1)}`; } }
    }
    check(`every chip and its input are 48 px or more each way, three registers, at ${width} px (smallest ${worst.toFixed(1)}: ${at})`, worst >= 48, at);
  }
  await setTheme(page, 'susegad', 'light', 'quiet'); await page.setViewportSize({ width: 1280, height: 900 });

  // keys
  await page.evaluate(() => document.querySelector('#written input').focus());
  await page.keyboard.press('Space');
  const keys = [];
  const read = () => page.evaluate(() => ({ v: document.getElementById('written').value, f: document.activeElement.value }));
  keys.push((await read()).v);
  for (const k of ['ArrowRight', 'ArrowDown', 'ArrowRight', 'ArrowLeft', 'ArrowUp']) { await page.keyboard.press(k); keys.push((await read()).v); }
  check('arrow keys move and choose within the group as native radios do', keys.join() === 'booked,callback,declined,nothing,declined,callback', keys.join());
  await page.evaluate(() => { const i = document.querySelector('#written input[value="booked"]'); i.focus(); i.click(); });
  await page.keyboard.press('ArrowLeft');
  const wrapped = (await read()).v;
  if (h.engine === 'chromium') check('the arrow keys wrap from the first chip to the last, as Chromium radios do', wrapped === 'nothing', wrapped);
  else h.skip('wrapping from the first chip to the last', "the engine's native radios do not wrap (" + wrapped + ")");
  const ring = await page.evaluate(() => { const l = document.activeElement.closest('label'); const cs = getComputedStyle(l); return { width: parseFloat(cs.outlineWidth), style: cs.outlineStyle, offset: parseFloat(cs.outlineOffset) }; });
  check('the focused chip draws a focus ring of 2 px or more', ring.width >= 2 && ring.style !== 'none', JSON.stringify(ring));
  await settle(page); // a chip's fill is still easing in for the first 120 ms, and axe reads the blend
  const vf = await axe(page);
  check('axe, desktop, quiet, a chip focused and chosen: 0 violations', !vf.length, vf.join('; '));

  // tab order: the group is one stop
  const before = await page.evaluate(() => { const i = document.querySelector('#written input:checked'); i.focus(); return i.value; });
  await page.keyboard.press('Tab');
  const stop1 = await page.evaluate(() => ({ name: document.activeElement.name }));
  await page.keyboard.press('Shift+Tab');
  const stop2 = await page.evaluate(() => ({ name: document.activeElement.name, value: document.activeElement.value }));
  check('Tab leaves the group in one press (the group is one stop) and Shift+Tab returns to the chosen chip', stop1.name === 'visit' && stop2.name === 'call' && stop2.value === before, JSON.stringify([stop1, stop2]));

  // event and property
  const ev = await page.evaluate(() => new Promise(res => {
    const o = document.getElementById('written'), got = [];
    o.value = 'declined';
    o.addEventListener('sg-outcome', e => got.push(e.detail));
    o.value = 'nothing'; o.value = 'booked'; o.value = 'nothing'; // the second set is a change, the third too; setting the same value does nothing
    o.value = 'nothing';
    res({ got, value: o.value });
  }));
  check('setting value chooses and fires sg-outcome { value, quiet }; the quiet one says so; setting the same value fires nothing', ev.value === 'nothing' && ev.got.length === 3 && ev.got[0].quiet === true && ev.got[1].quiet === false && ev.got[1].value === 'booked', JSON.stringify(ev));

  // the form posts with JS on
  await page.evaluate(() => { document.getElementById('written').value = 'callback'; document.getElementById('built').value = 'signed'; });
  await Promise.all([page.waitForURL(/sent=1/), page.click('button[type="submit"]')]);
  const q = new URL(page.url()).searchParams;
  check('JS on: the form posts both chosen values', q.get('call') === 'callback' && q.get('visit') === 'signed', q.toString());
  check('no page errors', !errors.length, errors.join('; '));
  await ctx.close();
}

// ── 2. one colour set: the quiet chip is drawn like the rest ──
{
  const { ctx, page } = await open(`${DEMO}?register=quiet`, { width: 1280 });
  await settle(page);
  if (BREAK === 'quiet') await page.addStyleTag({ content: 'sg-outcome [data-quiet] { background: #1f9d55 !important; color: #fff !important; border-color: #1f9d55 !important; }' });
  let bad = [], cells = 0, differs = 0, worstText = Infinity, worstEdge = Infinity, worstAt = '', quietSeen = 0;
  for (const palette of palettes) for (const theme of themes) for (const register of registers) {
    await setTheme(page, palette, theme, register);
    await page.waitForFunction(r => [...document.querySelectorAll('sg-outcome')].every(s => s.dataset.skin === r), register);
    const open_ = [], chosen = [];
    const n = await page.evaluate(() => document.querySelectorAll('#built input').length);
    for (let k = 0; k < n; k++) {
      await page.evaluate(i => { document.querySelectorAll('#built input')[i].checked = true; }, k);
      await settle(page); await raf2(page);
      const look = await page.evaluate(chipLook);
      for (const c of look) {
        if (c.quiet) quietSeen++;
        (c.checked ? chosen : open_).push(c);
        const edgeCounts = !c.checked; // a chosen chip's edge is its own fill
        if (c.text_on_fill < worstText) { worstText = c.text_on_fill; worstAt = `${palette} ${theme} ${register} "${c.text}"`; }
        if (edgeCounts && c.edge < worstEdge) worstEdge = c.edge;
      }
    }
    cells++;
    const alike = list => new Set(list.map(c => c.colours)).size === 1;
    if (!alike(open_)) bad.push(`${palette} ${theme} ${register}: open chips differ (${new Set(open_.map(c => c.colours)).size} sets)`);
    if (!alike(chosen)) bad.push(`${palette} ${theme} ${register}: chosen chips differ (${new Set(chosen.map(c => c.colours)).size} sets)`);
    if (open_[0]?.colours !== chosen[0]?.colours) differs++;
  }
  check(`every chip shares one set of colours when open and one when chosen, quiet one included: ${cells} cells (4 palettes x 2 themes x 3 registers), each chip chosen in turn`, !bad.length && cells === 24 && quietSeen >= 24 * 1, bad.slice(0, 3).join(' ; ') || `${quietSeen} quiet readings`);
  check('control: the chosen set differs from the open set in every cell, so the comparison can tell states apart', differs === cells, `${differs} of ${cells}`);
  check(`text on the chip is ${Math.min(worstText, 99).toFixed(1)}:1 or more (4.5:1 needed) open and chosen, in every cell`, worstText >= 4.5, worstAt);
  check(`an open chip's edge is ${worstEdge.toFixed(2)}:1 or more against its fill (3:1 needed)`, worstEdge >= 3, String(worstEdge));
  // the chosen state is not colour alone: the dot fills
  const dots = await page.evaluate(() => { const a = [...document.querySelectorAll('#built label')]; return a.map(l => ({ on: l.querySelector('input').checked, bg: getComputedStyle(l, '::before').backgroundColor, ring: getComputedStyle(l, '::before').borderTopWidth })); });
  check('the chosen chip also fills its dot (a second cue besides colour)', dots.filter(d => d.on).every(d => d.bg !== 'rgba(0, 0, 0, 0)') && dots.filter(d => !d.on).every(d => d.bg === 'rgba(0, 0, 0, 0)'), JSON.stringify(dots));
  await ctx.close();
}

// ── 3. a phone: 390 px, touch, three registers, and the screenshots ──
{
  const { ctx, page } = await open(`${DEMO}?register=quiet`, { width: 390, height: 844, touch: true });
  await settle(page);
  for (const r of registers) {
    await setTheme(page, 'susegad', 'light', r); await raf2(page);
    const o = await sidewaysScroll(page, 390);
    check(`390 px, ${r}: nothing scrolls sideways (overflow ${o.overflow}px)`, o.overflow === 0, JSON.stringify(o));
    await page.screenshot({ path: `${SHOTS}/${h.engine}-390-${r}.png`, fullPage: true });
  }
  // a tap chooses
  await setTheme(page, 'susegad', 'light', 'playful'); await raf2(page);
  await page.locator('#written label', { hasText: 'Said no' }).tap();
  check('a tap on a chip chooses it', (await page.evaluate(() => document.getElementById('written').value)) === 'declined');
  await settle(page);
  await page.screenshot({ path: `${SHOTS}/${h.engine}-390-playful-chosen.png`, fullPage: true });
  await ctx.close();
  for (const [r, t] of [['quiet', 'light'], ['warm', 'dark'], ['playful', 'light']]) {
    const d = await open(`${DEMO}?register=${r}&theme=${t}`, { width: 1000, height: 900 });
    await settle(d.page);
    await d.page.locator('#built label', { hasText: 'Wants a second visit' }).click();
    await settle(d.page);
    await d.page.screenshot({ path: `${SHOTS}/${h.engine}-1000-${r}-${t}.png`, fullPage: true });
    await d.ctx.close();
  }
}

// ── 4. no JavaScript: CSS draws the chips and the form posts ──
{
  const { ctx, page } = await open(DEMO, { width: 1000, js: false });
  await page.waitForLoadState('load');
  const look = await page.evaluate(() => ({ defined: typeof customElements, upgraded: document.getElementById('written').matches(':defined'), chips: [...document.querySelectorAll('#written label')].map(l => { const r = l.getBoundingClientRect(), i = l.querySelector('input').getBoundingClientRect(); return [r.width, r.height, i.width, i.height]; }), appear: getComputedStyle(document.querySelector('#written input')).opacity, radius: getComputedStyle(document.querySelector('#written label')).borderTopLeftRadius, dot: getComputedStyle(document.querySelector('#written label'), '::before').content }));
  const small = look.chips.flat().filter(v => v < 48);
  check('JS off: the element is never upgraded, CSS alone draws the chips, and each is 48 px or more each way', !look.upgraded && !small.length && look.dot === '""' && look.radius !== '0px', JSON.stringify(look));
  await page.locator('#written label', { hasText: 'Asked for a call back' }).click();
  const chosen = await page.evaluate(() => document.querySelector('#written input:checked')?.value);
  await page.locator('#written label', { hasText: 'Nothing happened' }).click();
  const nothing = await page.evaluate(() => document.querySelector('#written input:checked')?.value);
  check('JS off: a click on a chip chooses it, and choosing another unchooses the first', chosen === 'callback' && nothing === 'nothing', `${chosen} -> ${nothing}`);
  await Promise.all([page.waitForURL(/sent=1/), page.click('button[type="submit"]')]);
  const q = new URL(page.url()).searchParams;
  check('JS off: the form submits the chosen value (call=nothing), and only that', q.get('call') === 'nothing' && [...q.keys()].sort().join() === 'call,sent', q.toString());
  await ctx.close();
  const v = await axeNoJs(DEMO, { width: 1000 });
  check('axe with JavaScript off: 0 violations', !v.length, v.join('; '));
}

// ── 5. axe: both themes, three registers ──
{
  for (const [r, t] of [['quiet', 'light'], ['warm', 'dark'], ['playful', 'light']]) {
    const { ctx, page } = await open(`${DEMO}?register=${r}&theme=${t}`, { width: 1000 });
    await settle(page);
    const v = await axe(page);
    check(`axe, ${r}, ${t}, chips open: 0 violations`, !v.length, v.join('; '));
    await ctx.close();
  }
}

// ── 6. reflow, text size, text spacing (1.4.4, 1.4.10, 1.4.12) ──
{
  const { ctx, page } = await open(`${DEMO}?register=playful`, { width: 320, height: 700 });
  await settle(page);
  const o = await sidewaysScroll(page, 320);
  check(`320 px, playful: nothing scrolls sideways (overflow ${o.overflow}px)`, o.overflow === 0, JSON.stringify(o));
  if (BREAK === 'clip') await page.addStyleTag({ content: 'sg-outcome label { max-inline-size: 60px !important; white-space: nowrap !important; overflow: hidden !important; }' });
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await raf2(page);
  const big = await page.evaluate(() => [...document.querySelectorAll('sg-outcome label:has(> input)')].map(l => ({ t: l.textContent.trim().slice(0, 18), clipped: (l => { const r = document.createRange(); r.selectNodeContents(l); const t = [...l.childNodes].find(n => n.nodeType === 3); if (!t) return false; r.selectNodeContents(t); const a = r.getBoundingClientRect(), b = l.getBoundingClientRect(); return a.left < b.left - 0.5 || a.right > b.right + 0.5 || a.top < b.top - 0.5 || a.bottom > b.bottom + 0.5; })(l), h: l.getBoundingClientRect().height })));
  const o2 = await sidewaysScroll(page, 320);
  check('root font size at 200 percent, 320 px: nothing scrolls sideways and no chip clips its text; chips grow past 48 px', o2.overflow === 0 && big.every(c => !c.clipped && c.h >= 48) && big.some(c => c.h > 48), JSON.stringify({ overflow: o2.overflow, clipped: big.filter(c => c.clipped).length, tallest: Math.max(...big.map(c => c.h)) }));
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  await page.addStyleTag({ content: '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-block-end: 2em !important; }' });
  await raf2(page);
  const sp = await page.evaluate(() => [...document.querySelectorAll('sg-outcome label:has(> input)')].map(l => (l => { const r = document.createRange(); r.selectNodeContents(l); const t = [...l.childNodes].find(n => n.nodeType === 3); if (!t) return false; r.selectNodeContents(t); const a = r.getBoundingClientRect(), b = l.getBoundingClientRect(); return a.left < b.left - 0.5 || a.right > b.right + 0.5 || a.top < b.top - 0.5 || a.bottom > b.bottom + 0.5; })(l)));
  const o3 = await sidewaysScroll(page, 320);
  check('WCAG text spacing applied (line 1.5, letter 0.12em, word 0.16em): no chip clips its text and nothing scrolls sideways', !sp.some(Boolean) && o3.overflow === 0, JSON.stringify({ clipped: sp.filter(Boolean).length, overflow: o3.overflow }));
  await ctx.close();
}

await h.done({ expectRed: !!BREAK });
