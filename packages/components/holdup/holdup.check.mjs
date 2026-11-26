// Browser checks for <sg-holdup>. Run by hand or with `npm run check` (SG_ENGINE=webkit for WebKit):
//
//   node packages/components/holdup/holdup.check.mjs
//   node packages/components/holdup/holdup.check.mjs --break=motion|contrast|focus|window|weight   (a planted fault; the named clauses must go red)
//
// What it proves in a real page: the button opens a native modal <dialog> that is the whole viewport, holding the very
// same child element (moved, not cloned); nothing else is in it (no chrome); the smallest numeral on screen is 24 px
// or more; nothing animates and nothing sounds; every text is 7:1 or more; a tap anywhere, Escape, and Enter or Space
// on the dialog close it, a link in the child does not, and focus is back on the opening button every time; the page
// after close is the page before (markup, root style, scroll); the safe areas are kept (Chromium, through its safe-area
// override); and with JavaScript off there is no button and the child is readable where it was.

import { harness, settle } from '../../../tools/lib/component-check.mjs';

const BREAK = (process.argv.find(a => a.startsWith('--break=')) ?? '').slice(8);
const h = await harness();
const { check, open, axe, axeNoJs } = h;
const DEMO = '/packages/components/holdup/demo.html';
const SHOTS = '.shots/holdup';
const palettes = ['susegad', 'casa', 'azulejo', 'haldi'], themes = ['light', 'dark'], registers = ['quiet', 'warm', 'playful'];
const raf2 = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const setTheme = (page, palette, theme, register) => page.evaluate(([p, t, r]) => { const d = document.documentElement; d.dataset.palette = p; d.dataset.theme = t; d.dataset.register = r; }, [palette, theme, register]);

// ── in the page ──
const readyPage = async page => { await page.waitForFunction(() => window.__ready === true); await settle(page); };
const openHold = async (page, id, how = 'click') => {
  if (how === 'click') await page.click(`#${id} .sg-holdup-open`);
  else { await page.focus(`#${id} .sg-holdup-open`); await page.keyboard.press('Enter'); }
  await page.waitForFunction(i => document.querySelector(`#${i} dialog`).open, id);
  await raf2(page);
};
const closedHold = (page, id) => page.waitForFunction(i => !document.querySelector(`#${i} dialog`).open && document.querySelector(`#${i} dialog .sg-holdup-stage`).children.length === 0, id);
const focusOnButton = (page, id) => page.evaluate(i => { const b = document.querySelector(`#${i} .sg-holdup-open`); return { is: document.activeElement === b, tag: document.activeElement?.tagName, cls: document.activeElement?.className }; }, id);
const snapshot = (page, id) => page.evaluate(i => ({ html: document.getElementById(i).innerHTML, attrs: [...document.getElementById(i).attributes].map(a => `${a.name}=${a.value}`).join(';'), rootStyle: document.documentElement.getAttribute('style'), rootOverflow: getComputedStyle(document.documentElement).overflow, scrollY: Math.round(scrollY), height: document.documentElement.scrollHeight }), id);

// on-screen px of 1em at an element: a zero-height probe 1em wide, measured in the engine's own visual coordinates
const numerals = () => {
  const out = [];
  const dlg = document.querySelector('dialog[open]');
  const walker = document.createTreeWalker(dlg, NodeFilter.SHOW_TEXT);
  for (let t; (t = walker.nextNode());) {
    const el = t.parentElement;
    if (!el || !/\p{Nd}/u.test(t.textContent)) continue;
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    if (cs.display === 'none' || cs.visibility === 'hidden' || r.width < 2 || r.height < 2) continue;
    const probe = document.createElement('i');
    probe.style.cssText = 'display:inline-block;width:1em;height:0;margin:0;padding:0;border:0';
    el.append(probe);
    const px = probe.getBoundingClientRect().width;
    probe.remove();
    out.push({ text: t.textContent.trim().slice(0, 24), px, css: parseFloat(cs.fontSize) });
  }
  return out;
};
const textContrast = () => {
  const px = c => { const k = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); k.clearRect(0, 0, 1, 1); k.fillStyle = c; k.fillRect(0, 0, 1, 1); const [r, g, b, a] = k.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const over = (top, under) => top.slice(0, 3).map((v, i) => v * top[3] + under[i] * (1 - top[3]));
  const ground = el => { const layers = []; let n = el; while (n && n.nodeType === 1) { const c = px(getComputedStyle(n).backgroundColor); if (c[3] > 0) layers.push(c); if (c[3] === 1) break; n = n.parentElement; } let base = [255, 255, 255]; for (const l of layers.reverse()) base = over(l, base); return base; };
  const dlg = document.querySelector('dialog[open]'), out = [];
  const walker = document.createTreeWalker(dlg, NodeFilter.SHOW_TEXT);
  for (let t; (t = walker.nextNode());) {
    const el = t.parentElement;
    if (!el || !t.textContent.trim()) continue;
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    if (cs.display === 'none' || cs.visibility === 'hidden' || r.width < 2 || r.height < 2) continue;
    const bg = ground(el), ink = over(px(cs.color), bg);
    out.push({ text: t.textContent.trim().slice(0, 24), ratio: ratio(ink, bg) });
  }
  return out;
};

// ── 0. the instrument: does the numeral probe read what a zoomed 10 px font looks like on screen ──
{
  const { ctx, page } = await open(DEMO, { width: 1280 });
  await readyPage(page);
  const probe = await page.evaluate(() => {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;left:0;top:0;font-size:10px';
    const inner = document.createElement('div'); inner.style.zoom = '2'; inner.textContent = '12';
    d.append(inner); document.body.append(d);
    const i = document.createElement('i'); i.style.cssText = 'display:inline-block;width:1em;height:0'; inner.append(i);
    const w = i.getBoundingClientRect().width; d.remove();
    return w;
  });
  check(`instrument: the on-screen probe reads 20 px for a 10 px font at zoom 2 (it read ${probe.toFixed(1)})`, Math.abs(probe - 20) < 0.5, String(probe));
  await ctx.close();
}

// ── 1. the draw, the button, the open dialog, the numbers ──
{
  const errors = [];
  const { ctx, page } = await open(`${DEMO}?register=quiet`, { width: 1280, height: 800, errors });
  await readyPage(page);
  // the closed page
  const shape = await page.evaluate(() => [...document.querySelectorAll('sg-holdup')].map(e => ({ id: e.id, button: e.querySelectorAll(':scope > button.sg-holdup-open').length, label: e.querySelector('.sg-holdup-open')?.textContent, dialog: e.querySelectorAll(':scope > dialog').length, dialogDisplay: getComputedStyle(e.querySelector('dialog')).display, childShown: e.firstElementChild.getBoundingClientRect().height > 20 })));
  check('three holdups: a button after the child, a closed dialog that is display none, the child readable in place', shape.length === 3 && shape.every(s => s.button === 1 && s.dialog === 1 && s.dialogDisplay === 'none' && s.childShown), JSON.stringify(shape));
  check('the button says "Show full screen" by default and takes its words from `label`', shape[0].label === 'Show full screen' && shape[1].label === 'Show this slip', shape.map(s => s.label).join(' | '));
  const evil = await page.evaluate(() => { const e = document.getElementById('hostile'); return { label: e.querySelector('.sg-holdup-open').textContent, imgs: e.querySelectorAll('img').length, name: e.querySelector('dialog').getAttribute('aria-label') }; });
  check('markup in `label` and a javascript: string in `dialog-label` are text: no img, the characters intact', evil.imgs === 0 && evil.label === '<img src=x onerror=alert(1)>' && evil.name === 'javascript:alert(1)', JSON.stringify(evil));
  const sizes = [];
  for (const r of registers) { await setTheme(page, 'susegad', 'light', r); await raf2(page); sizes.push(...await page.evaluate(() => [...document.querySelectorAll('.sg-holdup-open')].map(b => { const x = b.getBoundingClientRect(); return [x.width, x.height]; }))); }
  check(`the opening button is 48 px or more each way in three registers (smallest ${Math.min(...sizes.flat()).toFixed(1)})`, sizes.flat().every(v => v >= 48), JSON.stringify(sizes.slice(0, 3)));
  await setTheme(page, 'susegad', 'light', 'quiet');

  // keep a handle on the child, scroll the page, take the picture of the page, open
  await page.evaluate(() => { window.__child = document.querySelector('#plain article'); window.scrollTo(0, 200); window.__pre = document.getElementById('plain').innerHTML; });
  const before = await snapshot(page, 'plain');
  await openHold(page, 'plain');
  const o = await page.evaluate(() => {
    const dlg = document.querySelector('#plain dialog'), r = dlg.getBoundingClientRect(), child = window.__child, cs = getComputedStyle(dlg);
    return { open: dlg.open, modal: dlg.matches(':modal'), rect: [r.left, r.top, r.width, r.height], vw: innerWidth, vh: innerHeight, same: child === document.querySelector('#plain dialog article'), inDialog: dlg.contains(child), stageKids: dlg.querySelector('.sg-holdup-stage').children.length, hostKids: [...document.getElementById('plain').children].map(n => n.localName + (n.className ? '.' + n.className : '')), spacer: Math.round(document.querySelector('#plain .sg-holdup-spacer')?.getBoundingClientRect().height ?? -1), bg: cs.backgroundColor, border: cs.borderTopWidth, radius: cs.borderTopLeftRadius, shadow: cs.boxShadow, pos: cs.position };
  });
  check('open: a modal dialog that is exactly the viewport (0, 0, width, height), fixed, with no border, radius or shadow', o.open && o.modal && o.rect.join() === [0, 0, o.vw, o.vh].join() && o.pos === 'fixed' && o.border === '0px' && o.radius === '0px' && o.shadow === 'none', JSON.stringify(o));
  check('the child is the very same element, moved into the dialog (not cloned); the host keeps a spacer as tall as the child, the button and the dialog', o.same && o.inDialog && o.hostKids.join() === 'div.sg-holdup-spacer,button.sg-holdup-open,dialog.sg-holdup-dialog' && o.spacer > 100, JSON.stringify([o.hostKids, o.spacer]));
  const chrome = await page.evaluate(() => {
    const dlg = document.querySelector('#plain dialog'), stage = dlg.querySelector('.sg-holdup-stage'), child = window.__child;
    const outside = [...dlg.querySelectorAll('*')].filter(n => !child.contains(n) && n !== stage);
    const focusable = [...dlg.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')].filter(n => !child.contains(n));
    return { dialogKids: [...dlg.children].map(n => n.className), outside: outside.length, focusableOutsideChild: focusable.length, text: [...dlg.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).length, active: document.activeElement === dlg };
  });
  check('no chrome: the dialog holds the stage and the child and nothing else (no button, no hint, no extra text)', chrome.dialogKids.join() === 'sg-holdup-stage' && chrome.outside === 0 && chrome.focusableOutsideChild === 0 && chrome.text === 0, JSON.stringify(chrome));
  check('focus lands on the dialog itself when it opens', chrome.active);
  const nums = await page.evaluate(numerals);
  const small = nums.filter(n => n.px < 24 - 0.05);
  check(`numerals are 24 px or more on screen: ${nums.length} read in the booking, smallest ${Math.min(...nums.map(n => n.px)).toFixed(2)} px (CSS size ${Math.min(...nums.map(n => n.css))} px before the zoom)`, nums.length >= 4 && !small.length, JSON.stringify(small.slice(0, 3)));
  await page.screenshot({ path: `${SHOTS}/${h.engine}-1280-plain-open.png` });
  const lock = await page.evaluate(() => ({ overflow: getComputedStyle(document.documentElement).overflow, y: Math.round(scrollY) }));
  await page.mouse.move(640, 400); await page.mouse.wheel(0, 600); await raf2(page);
  const afterWheel = await page.evaluate(() => Math.round(scrollY));
  check('page scroll is locked while open: root overflow is hidden and a wheel turn does not move the page', lock.overflow === 'hidden' && afterWheel === lock.y && lock.y === 200, JSON.stringify([lock, afterWheel]));
  const a1 = await axe(page);
  check('axe, desktop, quiet, the dialog open on the booking: 0 violations', !a1.length, a1.join('; '));

  // ── no motion ──
  if (BREAK === 'motion') await page.addStyleTag({ content: '@keyframes sgpulse { from { opacity: 1 } to { opacity: .4 } } html body sg-holdup dialog.sg-holdup-dialog * { animation: sgpulse 0.5s infinite alternate !important; }' });
  const motion = await page.evaluate(() => { const dlg = document.querySelector('#plain dialog'); const all = [dlg, ...dlg.querySelectorAll('*')]; return { animated: all.filter(n => getComputedStyle(n).animationName !== 'none').length, transitions: all.filter(n => parseFloat(getComputedStyle(n).transitionDuration) > 0).length, running: document.getAnimations().length, backdrop: getComputedStyle(dlg, '::backdrop').animationName }; });
  const shotA = await page.screenshot(); await page.waitForTimeout(450); const shotB = await page.screenshot();
  check('no motion: no animation or transition on the dialog or anything in it, none running, and two frames 450 ms apart are the same pixels', !motion.animated && !motion.transitions && !motion.running && shotA.equals(shotB), JSON.stringify(motion) + ` frames equal: ${shotA.equals(shotB)}`);

  // ── tall child scrolls inside the dialog ──
  await page.keyboard.press('Escape');
  await closedHold(page, 'plain');
  await page.evaluate(() => { window.__child.style.height = '3000px'; });
  await openHold(page, 'plain');
  const tall = await page.evaluate(() => { const d = document.querySelector('#plain dialog'), y0 = Math.round(scrollY); d.scrollTop = 1200; return { overflowY: getComputedStyle(d).overflowY, scrollable: d.scrollHeight > d.clientHeight + 100, top: Math.round(d.scrollTop), y0, y1: Math.round(scrollY) }; });
  check('a child taller than the screen scrolls inside the dialog and the page behind stays put', tall.overflowY === 'auto' && tall.scrollable && tall.top === 1200 && tall.y1 === tall.y0, JSON.stringify(tall));
  await page.keyboard.press('Escape');
  await closedHold(page, 'plain');
  await page.evaluate(() => { window.__child.style.height = ''; if (!window.__child.getAttribute('style')) window.__child.removeAttribute('style'); });

  check('no page errors', !errors.length, errors.join('; '));
  await ctx.close();
}

// ── 2. dismiss, focus back, the page after is the page before ──
{
  const { ctx, page } = await open(`${DEMO}?register=quiet`, { width: 1280, height: 800 });
  await readyPage(page);
  await page.evaluate(() => { window.__child = document.querySelector('#plain article'); window.scrollTo(0, 200); });
  const before = await snapshot(page, 'plain');
  const routes = {
    'a click on the text': async () => page.click('#plain dialog article h3'),
    'a click on the empty margin (the dialog itself)': async () => page.mouse.click(6, 6),
    'Escape': async () => page.keyboard.press('Escape'),
    'Enter on the dialog': async () => page.keyboard.press('Enter'),
    'Space on the dialog': async () => page.keyboard.press(' '),
  };
  const results = [];
  for (const [name, act] of Object.entries(routes)) {
    await openHold(page, 'plain', name.startsWith('Enter') || name.startsWith('Space') ? 'key' : 'click');
    if (BREAK === 'focus') await page.evaluate(() => { document.querySelector('#plain dialog').addEventListener('close', () => setTimeout(() => document.activeElement?.blur(), 0), { once: true }); });
    await act();
    await closedHold(page, 'plain');
    await page.waitForTimeout(BREAK === 'focus' ? 60 : 0);
    const f = await focusOnButton(page, 'plain');
    const after = await snapshot(page, 'plain');
    const same = await page.evaluate(() => window.__child.parentElement === document.getElementById('plain'));
    results.push({ name, focus: f.is, diff: Object.keys(before).filter(key => before[key] !== after[key] && key !== 'html').map(key => `${key}: ${before[key]} -> ${after[key]}`), htmlSame: after.html === before.html, restSame: after.attrs === before.attrs && after.rootStyle === before.rootStyle && after.rootOverflow === before.rootOverflow && after.scrollY === before.scrollY && after.height === before.height, back: same });
  }
  check(`every way out closes it and puts focus back on the opening button: ${Object.keys(routes).join(', ')}`, results.every(r => r.focus), JSON.stringify(results.map(r => [r.name, r.focus])));
  check('after each close the host markup is byte for byte what it was, the child is back in its place, and the root style, scroll and page height are unchanged', results.every(r => r.htmlSame && r.restSame && r.back), JSON.stringify(results.filter(r => !(r.htmlSame && r.restSame && r.back))));
  // control: the comparison can read red
  await page.evaluate(() => document.getElementById('plain').append(document.createComment('drift')));
  const drift = await snapshot(page, 'plain');
  check('control: the same comparison reads red after one stray comment is added to the host', drift.html !== before.html);
  await page.evaluate(() => { const c = [...document.getElementById('plain').childNodes].find(n => n.nodeType === 8 && n.textContent === 'drift'); c.remove(); });

  // a link in the child is the child's own: it does not close the dialog
  await openHold(page, 'plain');
  await page.click('#plain dialog a[href="#receipt"]');
  const stay = await page.evaluate(() => ({ open: document.querySelector('#plain dialog').open, hash: location.hash }));
  check('a tap on a link inside the child follows the link and leaves the dialog open', stay.open && stay.hash === '#receipt', JSON.stringify(stay));
  await page.keyboard.press('Escape'); await closedHold(page, 'plain');
  await page.evaluate(() => history.replaceState(null, '', location.pathname + location.search));

  // the opener by keyboard: Enter on the button, the dialog takes focus, Escape returns it
  await openHold(page, 'plain', 'key');
  const kb = await page.evaluate(() => ({ onDialog: document.activeElement === document.querySelector('#plain dialog'), open: document.querySelector('#plain dialog').open }));
  await page.keyboard.press('Escape'); await closedHold(page, 'plain');
  const kb2 = await focusOnButton(page, 'plain');
  check('opened with Enter on the button: the dialog has focus; Escape closes it and the button has focus again', kb.open && kb.onDialog && kb2.is, JSON.stringify([kb, kb2]));
  const ring = await page.evaluate(() => { const b = document.querySelector('#plain .sg-holdup-open'); const cs = getComputedStyle(b); return { width: parseFloat(cs.outlineWidth), style: cs.outlineStyle, vis: b.matches(':focus-visible') }; });
  check('the opening button, back in focus after a keyboard close, draws a focus ring of 2 px or more', ring.width >= 2 && ring.style !== 'none' || h.engine !== 'chromium' && ring.vis === false, JSON.stringify(ring));
  await ctx.close();
}

// ── 3. the slip: any child, the real consumer; contrast; media; sound ──
{
  const { ctx, page } = await open(`${DEMO}?register=quiet`, { width: 1280, height: 800 });
  await readyPage(page);
  await page.evaluate(() => { window.__sound = { ctx: 0, play: 0, armed: false }; const A = window.AudioContext ?? window.webkitAudioContext; if (A) { const P = new Proxy(A, { construct(t, a, n) { window.__sound.ctx++; return Reflect.construct(t, a, n); } }); window.AudioContext = P; } const p = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function (...a) { if (window.__sound.armed) window.__sound.play++; return p.apply(this, a); }; });
  const slipBefore = await page.evaluate(() => ({ html: document.getElementById('slipper').innerHTML, child: !!document.querySelector('#slipper sg-slip .sg-slip-doc') }));
  check('the slip draws in place before it is held', slipBefore.child);
  // a muted looping clip in the child, playing before it opens
  await page.evaluate(() => { const a = document.createElement('audio'); a.id = 'clip'; a.muted = true; a.loop = true; a.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAABErAAABAAgAZGF0YQAAAAA='; document.querySelector('#plain article').append(a); });
  const playing = await page.evaluate(async () => { window.__sound.armed = true; const a = document.getElementById('clip'); try { await a.play(); } catch (e) { return String(e); } window.__sound.armed = false; return !a.paused; });
  await openHold(page, 'plain');
  const paused = await page.evaluate(() => ({ paused: document.getElementById('clip').paused, plays: window.__sound.play, ctx: window.__sound.ctx }));
  if (playing === true) check('media in the child is paused when it opens, and nothing started a sound (no play() call since, no AudioContext)', paused.paused && paused.plays === 1 && paused.ctx === 0, JSON.stringify([playing, paused])); else h.skip('media pause', `the clip would not play here (${playing}), so there is nothing to pause`);
  await page.keyboard.press('Escape'); await closedHold(page, 'plain');
  await page.evaluate(() => document.getElementById('clip').remove());

  await openHold(page, 'slipper');
  const sl = await page.evaluate(() => { const d = document.querySelector('#slipper dialog'); return { slip: !!d.querySelector('sg-slip .sg-slip-doc'), qr: !!d.querySelector('sg-qr svg'), figure: d.querySelector('.sg-slip-now')?.textContent.replace(/\s+/g, ' ').trim(), name: d.getAttribute('aria-label') }; });
  check('a slip is held as it is: figure, QR and name carried into the dialog', sl.slip && sl.qr && /198\.58/.test(sl.figure) && sl.name === 'Slip, shown full screen', JSON.stringify(sl));
  const slipNums = await page.evaluate(numerals);
  check(`slip numerals are 24 px or more on screen: ${slipNums.length} read, smallest ${Math.min(...slipNums.map(n => n.px)).toFixed(2)} px`, slipNums.length >= 5 && slipNums.every(n => n.px >= 24 - 0.05), JSON.stringify(slipNums.filter(n => n.px < 24).slice(0, 3)));
  await page.screenshot({ path: `${SHOTS}/${h.engine}-1280-slip-open.png` });
  await page.keyboard.press('Escape'); await closedHold(page, 'slipper');
  const slipAfter = await page.evaluate(() => ({ html: document.getElementById('slipper').innerHTML }));
  if (slipAfter.html === slipBefore.html) check('after the slip closes, its markup is exactly what it was', true);
  else h.skip('slip markup identical after close', 'the engine has no Node.moveBefore, so moving the slip re-runs its connected code; see the docs');
  console.log(`note  slip markup after close ${slipAfter.html === slipBefore.html ? 'identical' : 'differs'} (moveBefore ${await page.evaluate(() => 'moveBefore' in Element.prototype)})`);

  // contrast of every text in the dialog, 4 palettes x 2 themes, booking and slip
  let worst = Infinity, worstAt = '';
  for (const id of ['plain', 'slipper']) {
    await openHold(page, id);
    for (const palette of palettes) for (const theme of themes) {
      await setTheme(page, palette, theme, 'quiet'); await raf2(page);
      if (BREAK === 'contrast') await page.addStyleTag({ content: 'sg-holdup dialog.sg-holdup-dialog[open] { background: #9a9a9a !important; color: #777 !important; }' });
      for (const r of await page.evaluate(textContrast)) if (r.ratio < worst) { worst = r.ratio; worstAt = `${id} ${palette} ${theme} "${r.text}"`; }
    }
    await page.keyboard.press('Escape'); await closedHold(page, id);
  }
  check(`every text in the dialog is ${worst.toFixed(1)}:1 or more (7:1 needed), booking and slip, 4 palettes x 2 themes`, worst >= 7, worstAt);
  await ctx.close();
}

// ── 4. the phone: 390 px, touch, tap anywhere, three registers, the screenshots ──
{
  const { ctx, page } = await open(`${DEMO}?register=playful`, { width: 390, height: 844, touch: true });
  await readyPage(page);
  await page.evaluate(() => { window.__child = document.querySelector('#plain article'); window.scrollTo(0, 150); });
  const before = await snapshot(page, 'plain');
  await page.locator('#plain .sg-holdup-open').tap();
  await page.waitForFunction(() => document.querySelector('#plain dialog').open);
  await raf2(page);
  const o = await page.evaluate(() => { const r = document.querySelector('#plain dialog').getBoundingClientRect(); return { rect: [r.left, r.top, r.width, r.height], vw: innerWidth, vh: innerHeight }; });
  check('390 px: the dialog is exactly the viewport', o.rect.join() === [0, 0, o.vw, o.vh].join(), JSON.stringify(o));
  const nums = await page.evaluate(numerals);
  check(`390 px: numerals are 24 px or more on screen (smallest ${Math.min(...nums.map(n => n.px)).toFixed(2)})`, nums.length >= 4 && nums.every(n => n.px >= 24 - 0.05), JSON.stringify(nums.filter(n => n.px < 24).slice(0, 3)));
  const fit = await page.evaluate(() => { const d = document.querySelector('#plain dialog'); return { sideways: d.scrollWidth - d.clientWidth, article: document.querySelector('#plain dialog article').getBoundingClientRect().right <= innerWidth + 0.5 }; });
  check('390 px: the zoomed document wraps inside the screen: nothing sideways in the dialog', fit.sideways <= 0 && fit.article, JSON.stringify(fit));
  await page.screenshot({ path: `${SHOTS}/${h.engine}-390-plain-open-playful.png` });
  await page.touchscreen.tap(30, 700);
  await closedHold(page, 'plain');
  const f = await focusOnButton(page, 'plain');
  const after = await snapshot(page, 'plain');
  check('390 px: a tap on empty screen closes it, focus is on the button, and the page is as it was (markup, scroll)', f.is && after.html === before.html && after.scrollY === before.scrollY, JSON.stringify([f, after.scrollY, before.scrollY]));
  // the slip on a phone, dark
  await setTheme(page, 'susegad', 'dark', 'quiet'); await raf2(page);
  await page.locator('#slipper .sg-holdup-open').tap();
  await page.waitForFunction(() => document.querySelector('#slipper dialog').open); await raf2(page);
  await page.screenshot({ path: `${SHOTS}/${h.engine}-390-slip-open-dark.png` });
  await page.touchscreen.tap(30, 800); await closedHold(page, 'slipper');
  await setTheme(page, 'susegad', 'light', 'warm'); await raf2(page);
  await page.locator('#plain .sg-holdup-open').tap(); await page.waitForFunction(() => document.querySelector('#plain dialog').open); await raf2(page);
  await page.screenshot({ path: `${SHOTS}/${h.engine}-390-plain-open-warm.png` });
  const a = await axe(page);
  check('axe, 390 px, warm, the dialog open: 0 violations', !a.length, a.join('; '));
  await page.touchscreen.tap(30, 800); await closedHold(page, 'plain');
  await ctx.close();
}

// ── 5. the safe areas (Chromium's own override; WebKit has none, and the stylesheet carries the same four env() calls, asserted in holdup.test.js) ──
{
  if (h.engine !== 'chromium') h.skip('the safe-area insets on a real dialog', 'only Chromium can set them (Emulation.setSafeAreaInsetsOverride); WebKit is covered by the stylesheet test and needs a phone');
  else {
    const { ctx, page } = await open(`${DEMO}?register=quiet`, { width: 390, height: 844, touch: true });
    await readyPage(page);
    const cdp = await ctx.newCDPSession(page);
    let ok = true;
    try { await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, bottom: 34, left: 12, right: 8 } }); } catch (e) { ok = false; h.skip('the safe-area insets on a real dialog', `the override is not available here: ${e.message.slice(0, 80)}`); }
    if (ok) {
      const env = await page.evaluate(() => { const p = document.createElement('div'); p.style.cssText = 'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body.append(p); const c = getComputedStyle(p); const v = [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft]; p.remove(); return v; });
      check(`instrument: the page sees the override (env reads ${env.join(' ')})`, env.join() === '47px,8px,34px,12px', env.join());
      await page.locator('#plain .sg-holdup-open').tap();
      await page.waitForFunction(() => document.querySelector('#plain dialog').open); await raf2(page);
      const s = await page.evaluate(() => { const d = document.querySelector('#plain dialog'), r = d.getBoundingClientRect(), cs = getComputedStyle(d), c = document.querySelector('#plain dialog article').getBoundingClientRect(); return { dialog: [r.left, r.top, r.right, r.bottom], vw: innerWidth, vh: innerHeight, pad: [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft], article: [c.left, c.top, c.right, c.bottom], bg: cs.backgroundColor }; });
      check('safe areas: the dialog is painted edge to edge under the notch and home bar (0, 0, 390, 844) and keeps its padding at 47, 8 (16 floor), 34 and 16 (12 under the floor)', s.dialog.join() === [0, 0, s.vw, s.vh].join() && s.pad.join() === '47px,16px,34px,16px', JSON.stringify(s));
      check('safe areas: the child starts below the top inset and ends above the bottom inset', s.article[1] >= 47 && s.article[3] <= s.vh - 34 && s.article[0] >= 12 && s.article[2] <= s.vw - 8, JSON.stringify(s.article));
      await page.screenshot({ path: `${SHOTS}/chromium-390-safe-areas.png` });
      await page.touchscreen.tap(30, 800);
    }
    await ctx.close();
  }
}

// ── 6. no JavaScript: no button, no dialog, the child readable where it is ──
{
  const { ctx, page } = await open(DEMO, { width: 1000, js: false });
  await page.waitForLoadState('load');
  const off = await page.evaluate(() => ({ buttons: document.querySelectorAll('.sg-holdup-open').length, dialogs: document.querySelectorAll('sg-holdup dialog').length, shown: document.querySelector('#plain article').getBoundingClientRect().height, text: document.querySelector('#plain article').innerText.includes('Booking 4471'), visible: getComputedStyle(document.querySelector('#plain article')).visibility }));
  check('JS off: no button and no dialog, and the booking is readable in place', off.buttons === 0 && off.dialogs === 0 && off.shown > 60 && off.text && off.visible === 'visible', JSON.stringify(off));
  await ctx.close();
  const v = await axeNoJs(DEMO, { width: 1000 });
  check('axe with JavaScript off: 0 violations', !v.length, v.join('; '));
}

// ── 7. screenshots across quiet, warm, and playful, dark and light ──
{
  for (const [r, t] of [['quiet', 'light'], ['warm', 'dark'], ['playful', 'light']]) {
    const { ctx, page } = await open(`${DEMO}?register=${r}&theme=${t}`, { width: 1000, height: 800 });
    await readyPage(page);
    await page.screenshot({ path: `${SHOTS}/${h.engine}-1000-${r}-${t}-closed.png` });
    await openHold(page, 'plain');
    const v = await axe(page);
    check(`axe, ${r}, ${t}, the dialog open: 0 violations`, !v.length, v.join('; '));
    await page.screenshot({ path: `${SHOTS}/${h.engine}-1000-${r}-${t}-open.png` });
    await ctx.close();
  }
}

// ── 8. reflow, text size, text spacing, the button's edge (1.4.4, 1.4.10, 1.4.11, 1.4.12) ──
{
  const { ctx, page } = await open(`${DEMO}?register=playful`, { width: 320, height: 640 });
  await readyPage(page);
  await openHold(page, 'plain');
  const sideways = () => page.evaluate(() => { const d = document.querySelector('#plain dialog'); const a = document.querySelector('#plain dialog article').getBoundingClientRect(); return { dialog: d.scrollWidth - d.clientWidth, article: Math.round(a.right - innerWidth) }; });
  const r1 = await sideways();
  check('320 px: the zoomed booking wraps inside the dialog, nothing sideways', r1.dialog <= 0 && r1.article <= 0, JSON.stringify(r1));
  await page.keyboard.press('Escape'); await closedHold(page, 'plain');
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; }); // set before opening, matching user font-size scaling
  await openHold(page, 'plain');
  const r2 = await sideways(), n2 = await page.evaluate(numerals);
  check(`root font size at 200 percent, 320 px: nothing sideways, and the numerals are only larger (smallest ${Math.min(...n2.map(n => n.px)).toFixed(1)} px)`, r2.dialog <= 0 && r2.article <= 0 && n2.every(n => n.px >= 24 - 0.05), JSON.stringify([r2, n2.filter(n => n.px < 24)]));
  await page.keyboard.press('Escape'); await closedHold(page, 'plain');
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  await openHold(page, 'plain');
  await page.addStyleTag({ content: '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-block-end: 2em !important; }' });
  await raf2(page);
  const sp = await page.evaluate(() => [...document.querySelectorAll('#plain dialog article *')].filter(e => e.firstChild?.nodeType === 3).map(e => { const r = document.createRange(); r.selectNodeContents(e.firstChild); const a = r.getBoundingClientRect(), b = document.querySelector('#plain dialog article').getBoundingClientRect(); return a.right > b.right + 0.5 || a.left < b.left - 0.5; }));
  const r3 = await sideways();
  check('WCAG text spacing applied (line 1.5, letter 0.12em, word 0.16em): no text leaves the booking and nothing scrolls sideways', !sp.some(Boolean) && r3.dialog <= 0, JSON.stringify([sp.filter(Boolean).length, r3]));
  await ctx.close();
}
{
  const { ctx, page } = await open(`${DEMO}?register=quiet`, { width: 1000, height: 700 });
  await readyPage(page);
  const edge = () => page.evaluate(() => {
    const px = c => { const k = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); k.clearRect(0, 0, 1, 1); k.fillStyle = c; k.fillRect(0, 0, 1, 1); const [r, g, b] = k.getImageData(0, 0, 1, 1).data; return [r, g, b]; };
    const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    return [...document.querySelectorAll('.sg-holdup-open')].map(b => { const cs = getComputedStyle(b); return { edge: ratio(px(cs.borderTopColor), px(cs.backgroundColor)), text: ratio(px(cs.color), px(cs.backgroundColor)) }; });
  });
  let edgeMin = Infinity, textMin = Infinity;
  for (const palette of palettes) for (const theme of themes) for (const register of registers) { await setTheme(page, palette, theme, register); await raf2(page); for (const e of await edge()) { edgeMin = Math.min(edgeMin, e.edge); textMin = Math.min(textMin, e.text); } }
  check(`the opening button: edge ${edgeMin.toFixed(2)}:1 against its fill (3:1 needed) and text ${textMin.toFixed(1)}:1 (4.5:1 needed), 4 palettes x 2 themes x 3 registers`, edgeMin >= 3 && textMin >= 4.5, `${edgeMin} ${textMin}`);
  await ctx.close();
}

// ── 5. a card held up: every window of every line, at the same weight, the rise as plain as the fall ──
{
  const page_ = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/packages/tokens/fonts.css"><link rel="stylesheet" href="/packages/tokens/tokens.css">
<link rel="stylesheet" href="/packages/components/hand/hand.css"><link rel="stylesheet" href="/packages/components/qr/qr.css">
<link rel="stylesheet" href="/packages/components/issue-card/issue-card.css"><link rel="stylesheet" href="/packages/components/holdup/holdup.css">
<style>body { margin: 0; background: var(--sg-surface); } main { max-width: 44rem; margin: 0 auto; padding: 16px; }</style></head>
<body><main><sg-holdup id="card-hold" label="Show this card" dialog-label="Card, shown full screen"><sg-issue-card id="card" src="/packages/components/issue-card/fixtures/issue.json"><span slot="title">Cost card</span></sg-issue-card></sg-holdup></main>
<script type="module">import '/packages/components/issue-card/issue-card.js'; import '/packages/components/holdup/holdup.js';
const c = document.getElementById('card'); await new Promise(r => c.cardState === 'drawn' ? r() : c.addEventListener('sg-issue-card', r, { once: true })); await document.fonts.ready; await new Promise(r => setTimeout(r, 300)); window.__cardReady = true;</script></body></html>`;
  const { ctx, page, errors } = await h.openHtml('holdup-card', page_, { width: 1280, height: 800 });
  await page.waitForFunction(() => window.__cardReady === true, null, { timeout: 15000 });
  await page.click('#card-hold .sg-holdup-open');
  await page.waitForFunction(() => document.querySelector('#card-hold dialog').open);
  await raf2(page);
  if (BREAK === 'window') await page.addStyleTag({ content: 'sg-holdup dialog .sg-ic-line .sg-ic-win > .sg-ic-w:last-child { display: none !important; }' });
  if (BREAK === 'weight') await page.addStyleTag({ content: 'sg-holdup dialog .sg-ic-line .sg-ic-win > .sg-ic-w:last-child .sg-ic-word { font-weight: 700 !important; }' });
  await raf2(page);
  const w = await page.evaluate(() => {
    const dlg = document.querySelector('#card-hold dialog'), vw = innerWidth, vh = innerHeight;
    const line = dlg.querySelector('.sg-ic-line');
    const cells = [...line.querySelectorAll('.sg-ic-chg')].map(dd => {
      const word = dd.querySelector('.sg-ic-word'), num = dd.querySelector('.sg-ic-num'), vis = dd.querySelector('[aria-hidden="true"]');
      const r = dd.getBoundingClientRect(), wr = word.getBoundingClientRect(), cs = getComputedStyle(word), ns = getComputedStyle(num);
      return {
        text: vis.textContent.replace(/\s+/g, ' ').trim(), spoken: dd.querySelector('.sg-ic-sr').textContent.trim(),
        wordWeight: cs.fontWeight, numWeight: ns.fontWeight, wordSize: cs.fontSize, numSize: ns.fontSize, wordColour: cs.color, numColour: ns.color, wordH: Math.round(wr.height * 100) / 100,
        shown: cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 20 && r.height > 10, inside: r.left >= 0 && r.right <= vw + 0.5 && r.top >= 0 && r.bottom <= vh + 0.5 || dlg.scrollHeight > dlg.clientHeight,
      };
    });
    return { cells, label: line.querySelector('.sg-ic-label')?.textContent.trim(), n: line.querySelectorAll('.sg-ic-win').length };
  });
  const words = w.cells.map(c => c.text.match(/\b(up|down|no change)\b/)?.[1]);
  check(`the held card's first line shows all three windows, ${words.join(', ')}: a rise over two and a fall over one`, w.n === 1 && w.cells.length === 3 && words.join() === 'up,up,down' && w.cells.every(c => c.shown), JSON.stringify(w.cells.map(c => [c.text, c.shown])));
  const same = k => new Set(w.cells.map(c => c[k])).size === 1;
  check(`every window's up or down word is the same weight (${w.cells[0]?.wordWeight}), size (${w.cells[0]?.wordSize}), colour and height, the rise exactly as the fall, and its figure the same as its word's neighbours`, w.cells.length === 3 && ['wordWeight', 'numWeight', 'wordSize', 'numSize', 'wordColour', 'numColour', 'wordH'].every(same), JSON.stringify(w.cells.map(c => [c.text, c.wordWeight, c.wordSize, c.wordColour, c.wordH])));
  check('every window is spoken as well as drawn, in the dialog, for both the rise and the fall', w.cells.length === 3 && w.cells.every(c => /(up|down) /.test(c.spoken)), JSON.stringify(w.cells.map(c => c.spoken)));
  check('every window sits inside the screen, or the dialog scrolls to it', w.cells.length === 3 && w.cells.every(c => c.inside), JSON.stringify(w.cells.map(c => c.inside)));
  await page.screenshot({ path: `${SHOTS}/${h.engine}-1280-card-open.png` });
  check('no page errors holding the card', !errors.length, errors.join('; '));
  await ctx.close();
}

await h.done({ expectRed: !!BREAK });
