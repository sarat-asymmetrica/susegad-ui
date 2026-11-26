// Browser checks for <sg-radio-group>: the no-JS path first, then every register.
//
//   node packages/components/radio/radio.check.mjs      (or: npm run check)
//
// No JavaScript: CSS alone draws the circles; Tab lands on the chosen radio;
// the arrow keys move and choose, skipping a disabled one; a required group
// stops the form; a valid form submits one value per group.
// With JavaScript, in quiet, warm and playful: the same keys work; exactly one
// mark per group follows the choice; the group is announced with its legend;
// the drawing is hidden from assistive tech; `value` reads and writes; reduced
// motion adds no visible animation; forced colours bring back native radios.

import { harness, settle } from '../../../tools/lib/component-check.mjs';

const h = await harness({ axe: "tools/smoke.mjs axes /packages/components/radio/demo.html once, at 1280 px in the default register and light theme; the other registers, the dark theme and the states this check opens are not axe-checked (docs/DEBT.md row 48)" });
const { server, check, engine } = h;
const BREAK = (process.argv.find(a => a.startsWith('--break=')) ?? '').slice(8);
const demo = `${server.url}/packages/components/radio/demo.html`;
const chosen = (p, name) => p.evaluate(n => document.querySelector(`input[name="${n}"]:checked`)?.value ?? null, name);
const focused = p => p.evaluate(() => `${document.activeElement.name}=${document.activeElement.value}`);

async function keys(p, tag) {
  // Guests: Tab from the page start lands on the chosen radio, not the first one.
  await p.focus('h1').catch(() => {});
  await p.evaluate(() => document.activeElement.blur());
  await p.keyboard.press('Tab');
  check(`${tag} Tab lands on the chosen radio`, await focused(p) === 'guests=2', await focused(p));
  await p.keyboard.press('ArrowRight');
  check(`${tag} ArrowRight moves and chooses`, await chosen(p, 'guests') === '4' && await focused(p) === 'guests=4');
  if (engine === 'webkit') {
    // WebKit does not wrap arrow-key navigation past either end of a native
    // radio group (confirmed directly, 2026-09-28, isolated from this
    // component); Chromium and Firefox both do. Reach "6" by two more forward
    // presses (4 -> 5 -> 6) instead of relying on the wrap this engine lacks.
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('ArrowRight');
    check(`${tag} WebKit: two more ArrowRight presses reach "6" (no wrap needed)`, await chosen(p, 'guests') === '6', await chosen(p, 'guests'));
  } else {
    await p.keyboard.press('ArrowLeft');
    await p.keyboard.press('ArrowLeft');
    check(`${tag} ArrowLeft wraps from the first to the last`, await chosen(p, 'guests') === '6', await chosen(p, 'guests'));
  }
  // Arriving by: nothing chosen, required, one option disabled.
  await p.keyboard.press('Tab');
  check(`${tag} with nothing chosen, Tab lands on the first radio`, await focused(p) === 'arrive=car', await focused(p));
  if (engine === 'webkit') {
    // WebKit's native radio-group navigation (no library code runs in this no-JS
    // path at all) does not wrap past either end of the group (see the guests
    // group above); "car" is the first radio, so ArrowUp -- backward past the
    // start -- is a no-op here for the same reason, not a separate bug.
    // Confirmed directly against real WebKit, 2026-09-28, isolated from this
    // component (a bare <fieldset> of native radios). A real platform
    // difference, so this asks the same real question (does the keyboard reach
    // "air", skipping disabled "boat"?) by a path WebKit actually supports,
    // rather than skip the assertion outright.
    await p.keyboard.press('ArrowUp');
    check(`${tag} WebKit: ArrowUp does nothing (no wrap past the first radio)`, await chosen(p, 'arrive') === null && await focused(p) === 'arrive=car', await chosen(p, 'arrive'));
    await p.keyboard.press('ArrowDown');
    await p.keyboard.press('ArrowDown');
    check(`${tag} WebKit: two ArrowDown presses reach "air", skipping the disabled radio`, await chosen(p, 'arrive') === 'air', await chosen(p, 'arrive'));
  } else {
    await p.keyboard.press('ArrowUp');
    check(`${tag} the arrows skip a disabled radio`, await chosen(p, 'arrive') === 'air', await chosen(p, 'arrive'));
  }
}

if (!BREAK) {

// ── no JavaScript ───────────────────────────────────────────────────────────
{
  const ctx = await h.context({ javaScriptEnabled: false, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  await p.goto(demo);
  const look = await p.evaluate(() => {
    const i = document.querySelector('input[name="guests"]');
    return { defined: typeof customElements.get('sg-radio-group'), appearance: getComputedStyle(i).appearance, radius: getComputedStyle(i).borderTopLeftRadius };
  });
  check('no JS: the element is never defined, and CSS alone draws the hairline circles', look.defined === 'undefined' && look.appearance === 'none' && look.radius === '50%', JSON.stringify(look));
  await p.click('button[type="submit"]');
  await p.waitForTimeout(200);
  check('no JS: a required group with nothing chosen stops the form', !new URL(p.url()).searchParams.has('sent'));
  await p.goto(demo);
  await keys(p, 'no JS:');
  await Promise.all([p.waitForURL(/sent=1/), p.click('button[type="submit"]')]);
  const q = new URL(p.url()).searchParams;
  check('no JS: the form submits one value per group', q.get('guests') === '6' && q.get('arrive') === 'air' && q.get('lang') === 'en', q.toString());
  await ctx.close();
}

// ── with JavaScript, every register ─────────────────────────────────────────
for (const register of ['quiet', 'warm', 'playful']) {
  const ctx = await h.context();
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto(`${demo}?register=${register}`);
  await p.waitForFunction(() => window.__ready && [...document.querySelectorAll('sg-radio-group')].every(e => e.dataset.skin));
  const tag = `${register}:`;
  await keys(p, tag);

  const marks = await p.evaluate(() => [...document.querySelectorAll('sg-radio-group')].map(g => {
    const shown = [...g.querySelectorAll('.sg-radio-art')].map(svg => [...svg.querySelectorAll('.sg-radio-ink, .sg-radio-kolam')].some(m => m.style.display !== 'none'));
    const at = shown.indexOf(true);
    return { count: shown.filter(Boolean).length, on: at < 0 ? null : g.querySelectorAll('input[type="radio"]')[at].value, value: g.value, hidden: [...g.querySelectorAll('.sg-radio-art')].every(s => s.getAttribute('aria-hidden') === 'true') };
  }));
  if (register === 'quiet') check(`${tag} quiet draws with CSS only`, marks.every(m => m.count === 0), JSON.stringify(marks));
  else {
    check(`${tag} exactly one mark per group, on the chosen radio`, marks.every(m => m.count === 1 && m.on === m.value), JSON.stringify(marks));
    check(`${tag} the drawings are hidden from assistive tech`, marks.every(m => m.hidden));
  }
  const snap = await p.locator('sg-radio-group').first().ariaSnapshot();
  check(`${tag} the group is announced by its legend, with its radios`, /group "Guests"/.test(snap) && /radio "6, the whole house" \[checked\]/.test(snap), snap.split('\n').slice(0, 2).join(' '));
  await p.evaluate(() => { document.querySelector('sg-radio-group').value = '5'; });
  check(`${tag} value writes and reads`, await chosen(p, 'guests') === '5' && await p.evaluate(() => document.querySelector('sg-radio-group').value) === '5');

  const levels = await p.evaluate(() => [...document.querySelectorAll('label[lang]')].map(l => {
    const box = l.querySelector('input').getBoundingClientRect();
    const r = document.createRange(); r.selectNodeContents(l.lastChild); const line = r.getClientRects()[0];
    return Math.abs((box.top + box.bottom) / 2 - (line.top + line.bottom) / 2);
  }));
  check(`${tag} the circle is level with Marathi, Kannada and Konkani labels`, levels.every(d => d < 3), levels.map(d => d.toFixed(1)).join(', '));
  check(`${tag} no console or page errors`, errors.length === 0, errors.join(' | '));
  await ctx.close();
}

// ── reduced motion ──────────────────────────────────────────────────────────
for (const register of ['warm', 'playful']) {
  const ctx = await h.context({ reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  await p.goto(`${demo}?register=${register}`);
  await p.waitForFunction(() => window.__ready && [...document.querySelectorAll('sg-radio-group')].every(e => e.dataset.skin));
  await p.click('input[name="guests"][value="6"]');
  const n = await p.evaluate(() => document.querySelector('sg-radio-group').getAnimations({ subtree: true }).filter(a => a.effect.getTiming().duration > 1).length);
  check(`${register}, reduced motion: the choice moves with no visible animation`, n === 0, `${n} animations over 1ms`);
  await ctx.close();
}

// ── forced colours ──────────────────────────────────────────────────────────
for (const register of ['quiet', 'warm']) {
  const ctx = await h.context({ forcedColors: 'active' });
  const p = await ctx.newPage();
  await p.goto(`${demo}?register=${register}`);
  await p.waitForFunction(() => window.__ready);
  const fc = await p.evaluate(() => {
    const i = document.querySelector('input[name="guests"]');
    const art = i.parentElement.querySelector('.sg-radio-art');
    return { appearance: getComputedStyle(i).appearance, art: art ? getComputedStyle(art).display : 'none' };
  });
  check(`${register}, forced colours: the system's own radios, drawing hidden`, fc.appearance === 'auto' && fc.art === 'none', JSON.stringify(fc));
  await ctx.close();
}

// ── S5: the register shows at 1x ────────────────────────────────────────────
for (const register of ['warm', 'playful']) {
  const ctx = await h.context();
  const p = await ctx.newPage();
  await p.goto(`${demo}?register=${register}`);
  await p.waitForFunction(() => window.__ready && document.querySelector('sg-radio-group[data-skin]'));
  const look = await p.evaluate(() => {
    const input = document.querySelector('input[type=radio]:checked');
    const art = input.nextElementSibling;
    const box = input.getBoundingClientRect(), shown = [...art.querySelectorAll('path, g')].filter(n => getComputedStyle(n).display !== 'none');
    const ink = art.querySelector('.sg-radio-ink')?.getBoundingClientRect();
    return { ratio: ink ? +(ink.width / box.width).toFixed(2) : null, ring: art.querySelector('.sg-radio-ring') ? getComputedStyle(art.querySelector('.sg-radio-ring')).display : null, kolam: !!shown.find(n => n.classList.contains('sg-radio-kolam')) };
  });
  if (register === 'warm') check('warm: the chosen answer is circled in ink a quarter bigger than the old ring (radius 8.6 of 10), past the edge of the radio', look.ratio >= 1.08, JSON.stringify(look));
  else check('playful: the chosen radio becomes the kolam flower in place of the circle', look.kolam && look.ring === 'none', JSON.stringify(look));
  await ctx.close();
}

}

// ════════════════════════════════════════════════════════════════════════════════════════════
// look="pill" (GOAL-WRIGHT-PIECES, rung 2, S2): 48 px pills, and no answer styled as better than another.
//
//   node packages/components/radio/radio.check.mjs --break=pill-bias|pill-target|pill-contrast|pill-focus|forced-disabled|forced-ring
//   (a planted fault, served in place of the real stylesheet; the named clauses must go red)
// ════════════════════════════════════════════════════════════════════════════════════════════

/** Every planted fault is a literal needle that occurs once in the served file; the mutant guard reads this table. */
const BREAKS = {
  'pill-bias': ['radio.css', 'sg-radio-group[look="pill"] label:has(> input[type="radio"]:checked) {\n  color: var(--sg-on-accent, Canvas);', 'sg-radio-group[look="pill"] label:has(> input[type="radio"]:checked):not(:first-of-type) {\n  color: var(--sg-on-accent, Canvas);'],
  'pill-target': ['radio.css', 'min-block-size: max(3rem, 48px);', 'min-block-size: 1.5rem;'],
  'pill-contrast': ['radio.css', 'color: var(--sg-on-accent, Canvas);', 'color: var(--sg-text-soft, Canvas);'],
  'pill-focus': ['radio.css', ':focus) {\n  outline: var(--sg-focus-width, 2px) solid var(--sg-focus, Highlight);', ':focus) {\n  outline: none;'],
  'forced-disabled': ['radio.css', 'color: GrayText; background: Canvas; border-style: dashed; }', 'color: GrayText; border-style: dashed; }'],
  'forced-ring': ['radio.css', ':focus) { outline-color: Highlight; }', ':focus) { }'],
};
if (BREAK && !BREAKS[BREAK]) { console.error(`unknown --break=${BREAK}`); process.exit(2); }
const tagged = s => (BREAK ? `[--break=${BREAK}] ${s}` : s);
const planted = [];

async function pillContext(opts = {}) {
  const ctx = await h.context(opts);
  if (BREAK) {
    const [file, needle, repl] = BREAKS[BREAK];
    await ctx.route(`**/${file}`, async r => {
      const res = await r.fetch(), text = await res.text();
      if (!text.includes(needle)) { planted.push(`--break=${BREAK}: needle not found in ${file}`); return r.fulfill({ response: res, body: text }); }
      r.fulfill({ response: res, body: text.split(needle).join(repl) });
    });
  }
  return ctx;
}

/** In the page: every pill's colours, tick, size and ratios, as the person sees them now. */
const sample = () => {
  const px = c => { const k = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); k.clearRect(0, 0, 1, 1); k.fillStyle = c; k.fillRect(0, 0, 1, 1); const [r, g, b, a] = k.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return +((x + 0.05) / (y + 0.05)).toFixed(2); };
  const page = px(getComputedStyle(document.body).backgroundColor);
  return [...document.querySelectorAll('#pill-card label')].map(l => {
    const i = l.querySelector('input'), cs = getComputedStyle(l), t = getComputedStyle(l, '::before'), r = l.getBoundingClientRect();
    return {
      value: i.value, checked: i.checked, disabled: i.disabled,
      look: [cs.backgroundColor, cs.color, cs.borderTopColor, cs.borderTopWidth, cs.borderTopStyle, cs.borderTopLeftRadius].join(' | '),
      tick: t.opacity, tickW: t.width, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10,
      art: [...l.querySelectorAll('.sg-radio-art')].every(a => getComputedStyle(a).display === 'none'),
      words: ratio(px(cs.color), px(cs.backgroundColor)), edge: ratio(px(cs.borderTopColor), page),
    };
  });
};
const sampleAfterChoosing = async (p, value) => {
  await p.locator(`#pill-card label:has(input[value="${value}"])`).click();
  await p.mouse.move(0, 0);
  await settle(p);
  return p.evaluate(sample);
};

async function pillClauses(p, tag) {
  const values = await p.evaluate(() => [...document.querySelectorAll('#pill-card input')].filter(i => !i.disabled).map(i => i.value));
  const runs = [];
  for (const v of values) runs.push({ v, pills: await sampleAfterChoosing(p, v) });
  const unchosen = runs.flatMap(r => r.pills.filter(x => !x.checked && !x.disabled)), chosen = runs.flatMap(r => r.pills.filter(x => x.checked));
  const lookOf = x => x.look, set = a => [...new Set(a)];
  check(tagged(`${tag} every unchosen option has one set of colours, whichever answer is chosen`), unchosen.length >= 6 && set(unchosen.map(lookOf)).length === 1, set(unchosen.map(lookOf)).join(' // '));
  check(tagged(`${tag} every option has one set of colours when it is the chosen one (${values.join(', ')})`), chosen.length === values.length && set(chosen.map(lookOf)).length === 1, set(chosen.map(lookOf)).join(' // '));
  check(tagged(`${tag} the chosen colours differ from the unchosen ones (control: the probe can tell them apart)`), set([...chosen, ...unchosen].map(lookOf)).length === 2);
  const last = runs.at(-1).pills;
  check(tagged(`${tag} the tick shows on the chosen pill alone, and every pill keeps the same room for it`), runs.every(r => r.pills.filter(x => x.tick === '1').length === 1 && r.pills.find(x => x.tick === '1').checked) && set(last.map(x => x.tickW)).length === 1 && parseFloat(last[0].tickW) > 8, JSON.stringify(last.map(x => [x.value, x.tick, x.tickW])));
  check(tagged(`${tag} every pill is at least 48 px tall and 48 px wide`), last.every(x => x.h >= 48 && x.w >= 48), last.map(x => `${x.value} ${x.w}x${x.h}`).join(', '));
  check(tagged(`${tag} the drawings are not shown on a pill`), last.every(x => x.art));
  check(tagged(`${tag} the chosen pill's words are 4.5:1 or more on its fill, and an unchosen pill's too`), chosen.every(x => x.words >= 4.5) && unchosen.every(x => x.words >= 4.5), `chosen ${Math.min(...chosen.map(x => x.words))}, unchosen ${Math.min(...unchosen.map(x => x.words))}`);
  check(tagged(`${tag} an unchosen pill's edge is 3:1 or more on the page`), unchosen.every(x => x.edge >= 3), `lowest ${Math.min(...unchosen.map(x => x.edge))}`);
}

for (const theme of ['light', 'dark']) for (const register of ['quiet', 'warm', 'playful']) {
  if (BREAK && !(theme === 'light' && register === 'quiet') && !(theme === 'dark' && register === 'playful')) continue;
  const ctx = await pillContext();
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto(`${demo}?register=${register}&theme=${theme}`);
  await p.waitForFunction(() => window.__ready && [...document.querySelectorAll('sg-radio-group')].every(e => e.dataset.skin));
  await pillClauses(p, `pill, ${register}, ${theme}:`);
  if (!BREAK) check(`pill, ${register}, ${theme}: no console or page errors`, errors.length === 0, errors.join(' | '));
  await ctx.close();
}

// keyboard, focus ring, narrow screens, large text, reduced motion, forced colours, no JavaScript
{
  const ctx = await pillContext({ viewport: { width: 1100, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(`${demo}?register=playful&theme=light`);
  await p.waitForFunction(() => window.__ready && [...document.querySelectorAll('sg-radio-group')].every(e => e.dataset.skin));
  await p.locator('#pill-card input[value="8"]').focus();
  await p.keyboard.press('ArrowRight');
  await settle(p);
  const k = await p.evaluate(() => { const i = document.activeElement, l = i.closest('label'), cs = getComputedStyle(l); return { at: `${i.name}=${i.value}`, checked: i.checked, outline: cs.outlineStyle, width: parseFloat(cs.outlineWidth), offset: parseFloat(cs.outlineOffset), on: i.matches(':focus-visible') }; });
  // WebKit reports no :focus-visible for a radio moved by an arrow key, so the ring is read, not the pseudo-class
  check(tagged('pill: the arrow keys move and choose, and the focused pill wears a 2 px ring outside its edge'), k.at === 'slot=10' && k.checked && k.outline === 'solid' && k.width >= 2 && k.offset >= 2, JSON.stringify(k));
  await p.locator('#pill-card label:has(input[value="12"])').click();
  await p.mouse.move(0, 0);
  const mouse = await p.evaluate(() => { const i = document.querySelector('#pill-card input:checked'), cs = getComputedStyle(i.closest('label')); return { at: i.value, outline: cs.outlineStyle }; }); // WebKit does not focus a radio on a click, so read the chosen pill, not the focused one
  if (engine === 'webkit') h.skip('pill: a click on a pill draws no ring', 'WebKit does not focus a radio on a click, so there is no focused pill to carry a ring and the clause cannot go red there');
  else check(tagged('pill: a click on a pill chooses it and draws no ring (the ring is for the keyboard)'), mouse.at === '12' && mouse.outline === 'none', JSON.stringify(mouse));
  await ctx.close();
}
for (const [what, width, css] of [['390 px wide', 390, ''], ['320 px wide at 200% text', 320, 'html { font-size: 200% !important; }']]) {
  const ctx = await pillContext({ viewport: { width, height: 800 } });
  const p = await ctx.newPage();
  await p.goto(`${demo}?register=warm&theme=light`);
  await p.waitForFunction(() => window.__ready && [...document.querySelectorAll('sg-radio-group')].every(e => e.dataset.skin));
  if (css) await p.addStyleTag({ content: css });
  await p.waitForTimeout(150);
  const m = await p.evaluate(() => { const card = document.querySelector('#pill-card'), c = card.getBoundingClientRect(); const ls = [...card.querySelectorAll('label')].map(l => l.getBoundingClientRect()); return { page: document.documentElement.scrollWidth, inside: ls.every(r => r.left >= c.left - 0.5 && r.right <= c.right + 0.5), minH: Math.min(...ls.map(r => r.height)), longest: Math.max(...ls.map(r => r.height)) }; });
  check(tagged(`pill, ${what}: no sideways scroll, every pill inside its card, the long answer wraps inside its pill, and none is under 48 px`), m.page <= width && m.inside && m.minH >= 48 && m.longest > m.minH, JSON.stringify(m));
  await ctx.close();
}
for (const register of ['quiet', 'playful']) {
  const ctx = await pillContext({ reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  await p.goto(`${demo}?register=${register}`);
  await p.waitForFunction(() => window.__ready);
  const t = await p.evaluate(() => [...document.querySelectorAll('#pill-card label')].map(l => getComputedStyle(l).transitionDuration));
  check(tagged(`pill, ${register}, reduced motion: no colour fades on a pill`), t.every(d => d === '0s'), t.join(','));
  await ctx.close();
}
{
  const ctx = await pillContext({ forcedColors: 'active' });
  const p = await ctx.newPage();
  await p.goto(`${demo}?register=quiet`);
  await p.waitForFunction(() => window.__ready);
  const f = await p.evaluate(() => { const ls = [...document.querySelectorAll('#pill-card label')]; const on = ls.find(l => l.querySelector('input').checked), off = ls.find(l => !l.querySelector('input').checked && !l.querySelector('input').disabled); const i = on.querySelector('input'); return { appearance: getComputedStyle(i).appearance, on: getComputedStyle(on).backgroundColor, off: getComputedStyle(off).backgroundColor, tick: getComputedStyle(on, '::before').opacity }; });
  check(tagged('pill, forced colours: the chosen pill is the system highlight, with its tick, and the native radio stays unseen'), f.appearance === 'none' && f.on !== f.off && f.tick === '1', JSON.stringify(f));
  // the disabled pill sits on Canvas, not on the page's sunk ground, and the keyboard ring is the system Highlight
  await p.locator('#pill-card input[value="8"]').focus();
  await p.keyboard.press('ArrowRight');
  const sys = await p.evaluate(() => {
    const probe = (prop, v) => { const s = document.createElement('span'); s.style[prop] = v; document.body.append(s); const out = getComputedStyle(s)[prop]; s.remove(); return out; };
    const dis = document.querySelector('#pill-card input:disabled').closest('label'), on = document.activeElement.closest('label'), cs = getComputedStyle(on);
    return { disabled: getComputedStyle(dis).backgroundColor, canvas: probe('backgroundColor', 'Canvas'), ring: cs.outlineColor, highlight: probe('color', 'Highlight'), ringStyle: cs.outlineStyle };
  });
  check(tagged('pill, forced colours: the disabled pill is on Canvas'), sys.disabled === sys.canvas, JSON.stringify(sys));
  check(tagged('pill, forced colours: the keyboard ring is the system Highlight'), sys.ringStyle === 'solid' && sys.ring === sys.highlight, JSON.stringify(sys));
  await ctx.close();
}
if (!BREAK) {
  const ctx = await h.context({ javaScriptEnabled: false, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  await p.goto(demo);
  const n = await p.evaluate(sample);
  const on = n.find(x => x.checked), off = n.find(x => !x.checked && !x.disabled);
  check('pill, no JS: CSS alone makes 48 px pills, the chosen one filled with a tick', n.every(x => x.h >= 48 && x.w >= 48) && on.look !== off.look && on.tick === '1' && off.tick === '0' && on.words >= 4.5, JSON.stringify({ on: on.look, off: off.look }));
  await ctx.close();
  const dark = await h.context({ javaScriptEnabled: false, colorScheme: 'dark' });
  const q = await dark.newPage();
  await q.goto(demo);
  const d = await q.evaluate(sample);
  check('pill, no JS, dark: the chosen pill is 4.5:1 and an unchosen edge 3:1', d.filter(x => x.checked).every(x => x.words >= 4.5) && d.filter(x => !x.checked && !x.disabled).every(x => x.words >= 4.5 && x.edge >= 3), JSON.stringify(d.map(x => [x.value, x.words, x.edge])));
  await dark.close();
  // a click on a pill chooses the radio under it, and the form sends it
  const form = await h.context({ javaScriptEnabled: false });
  const f = await form.newPage();
  await f.goto(demo);
  await f.locator('#pill-card label:has(input[value="12"])').click();
  await f.locator('input[name="guests"][value="6"]').check();
  await f.locator('input[name="arrive"][value="air"]').check();
  await Promise.all([f.waitForURL(/sent=1/), f.click('button[type="submit"]')]);
  const s = new URL(f.url()).searchParams;
  check('pill, no JS: a click on the pill chooses the radio under it, and the form sends it', s.get('slot') === '12', s.toString());
  await form.close();
  // axe with an answer chosen, in the playful register at night
  const open = await h.context();
  const a = await open.newPage();
  await a.goto(`${demo}?register=playful&theme=dark`);
  await a.waitForFunction(() => window.__ready && [...document.querySelectorAll('sg-radio-group')].every(e => e.dataset.skin));
  await a.locator('#pill-card label:has(input[value="10"])').click();
  await settle(a);
  const v = await h.axe(a);
  check('axe, pill chosen, playful at night: 0 violations', !v.length, v.join('; '));
  await open.close();
  const nj = await h.axeNoJs('/packages/components/radio/demo.html');
  check('axe without JavaScript, pills included: 0 violations', !nj.length, nj.join('; '));
}
if (BREAK && planted.length) check(`--break=${BREAK}: the planted fault was applied`, false, planted.join(' | '));

await h.done({ expectRed: !!BREAK });
