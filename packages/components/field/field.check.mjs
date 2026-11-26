// Browser checks for <sg-field>: keyboard, the ink, the count, and the page
// without JavaScript. Run by hand or with `npm run check`:
//
//   node packages/components/field/field.check.mjs

import { harness } from '../../../tools/lib/component-check.mjs';
import { sidewaysScroll } from '../../../tools/lib/overflow.mjs';

const h = await harness({ axe: "tools/smoke.mjs axes /packages/components/field/demo.html once, at 1280 px in the default register and light theme; the other registers, the dark theme and the states this check opens are not axe-checked, and the pages it builds itself are in no axe check (docs/DEBT.md row 48)" });
const { server, check } = h;
const BREAK = (process.argv.find(a => a.startsWith('--break=')) ?? '').slice(8);

if (!BREAK) {
const PAGE = `
  <form id="f" action="/tools/harness/blank.html" method="get">
    <sg-field><label>Your name</label><input name="name" autocomplete="off"></sg-field>
    <sg-field><label for="code">Booking code</label><input id="code" name="code" maxlength="12"></sg-field>
    <sg-field><label for="msg">Anything else</label><textarea id="msg" name="message" rows="4"></textarea></sg-field>
    <button id="send">Send</button>
  </form>`;

const SELECT_PAGE = `
  <form id="f" action="/tools/harness/blank.html" method="get">
    <sg-field><label for="town">Town</label>
      <select id="town" name="town"><option value="">Choose a town</option><option value="a-03">Aldona</option><option value="s-17">Siolim</option></select></sg-field>
    <sg-field><label for="nm">Your name</label><input id="nm" name="name"></sg-field>
    <sg-field><label>Just a note</label><p>No control in here, so nothing to ink.</p></sg-field>
  </form>`;

async function open({ register = 'warm', js = true, reduced = false, html = PAGE } = {}) {
  const ctx = await h.context({ javaScriptEnabled: js, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  if (!js) {
    // no scripts at all: a static page with the markup and the stylesheets
    await p.route('**/nojs.html', r => r.fulfill({ contentType: 'text/html', body: `<!doctype html><html lang="en" data-register="quiet"><head><link rel="stylesheet" href="/packages/tokens/tokens.css"><link rel="stylesheet" href="/packages/components/field/field.css"></head><body>${PAGE}</body></html>` }));
    await p.goto(`${server.url}/nojs.html`);
    return { ctx, p, errors };
  }
  await p.goto(`${server.url}/tools/harness/blank.html`);
  await p.evaluate(async ({ html, register }) => {
    document.documentElement.dataset.register = register;
    document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="/packages/tokens/tokens.css"><link rel="stylesheet" href="/packages/components/field/field.css">');
    document.body.innerHTML = html;
    await import('/packages/components/field/field.js');
    await customElements.whenDefined('sg-field');
    await new Promise(r => document.querySelector('sg-field').addEventListener('sg-skin', r, { once: true }));
  }, { html, register });
  return { ctx, p, errors };
}

const inkOf = (p, sel) => p.evaluate(s => {
  const f = document.querySelector(s).closest('sg-field');
  const paths = [...f.querySelectorAll('.sg-field-words path')]; // the ink under the words, not the pencil rule or the focus ink
  return { n: paths.length, d: paths.map(x => x.getAttribute('d')).join('|'), w: paths.map(x => Math.round(x.getBBox().width)), hidden: f.querySelector('.sg-field-ink')?.getAttribute('aria-hidden') };
}, sel);

// ── warm: keyboard and ink ──
{
  const { ctx, p, errors } = await open({ register: 'warm' });
  const rest = await p.evaluate(() => {
    const f = document.querySelector('sg-field'), i = f.querySelector('input'), focus = f.querySelector('.sg-field-focus');
    return { pencil: f.querySelectorAll('.sg-field-pencil path').length, border: getComputedStyle(i).borderBottomColor, focus: getComputedStyle(focus).display,
      margin: document.querySelectorAll('#msg ~ .sg-field-ink .sg-field-margin, sg-field:has(#msg) .sg-field-margin').length };
  });
  check('warm at rest: the rule is drawn in pencil, two passes, and the CSS rule steps aside', rest.pencil === 2 && rest.border === 'rgba(0, 0, 0, 0)' && rest.focus === 'none', JSON.stringify(rest));
  check('warm: a textarea gets the exercise-book margin', rest.margin === 1, `${rest.margin}`);
  await p.focus('input[name=name]');
  const focused = await p.evaluate(() => { const e = document.querySelector('sg-field .sg-field-focus'); return { shown: getComputedStyle(e).display !== 'none', anims: e.getAnimations().length }; });
  check('warm: focus inks the whole rule, drawn in from the left', focused.shown && focused.anims === 1, JSON.stringify(focused));
  await p.mouse.click(2, 2); // away, and Tab starts again from the top
  await p.waitForTimeout(40);
  const linked = await p.evaluate(() => { const i = document.querySelector('input[name=name]'); return i.labels.length === 1 && i.labels[0].textContent; });
  check('a label without `for` is linked to its field', linked === 'Your name', String(linked));
  await p.keyboard.press('Tab');
  await p.keyboard.type('Sarat');
  check('Tab reaches the field and typing goes in', await p.evaluate(() => document.activeElement.name === 'name' && document.activeElement.value === 'Sarat'));
  const ink = await inkOf(p, 'input[name=name]');
  const textW = await p.evaluate(() => { const i = document.querySelector('input[name=name]'); const c = document.createElement('canvas').getContext('2d'); const cs = getComputedStyle(i); c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; return Math.round(c.measureText(i.value).width); });
  check('warm: the rule inks as far as the words go', ink.n === 1 && Math.abs(ink.w[0] - textW) <= 2, `ink ${ink.w[0]} px, words ${textW} px`);
  check('the ink is hidden from assistive technology', ink.hidden === 'true');
  await p.keyboard.type(' Chandran');
  const longer = await inkOf(p, 'input[name=name]');
  check('more words, more ink', longer.w[0] > ink.w[0], `${ink.w[0]} to ${longer.w[0]}`);
  await p.keyboard.press('Tab');
  await p.keyboard.type('VQ-2026');
  let count = await p.evaluate(() => document.querySelector('.sg-field-count')?.textContent);
  check('the count shows in the last stretch of a maxlength', count === '5 characters left', count);
  await p.keyboard.type('-10ABCD');
  count = await p.evaluate(() => ({ seen: document.querySelector('.sg-field-count').textContent, heard: document.querySelector('.sg-field-sr').textContent, value: document.getElementById('code').value }));
  check('the maxlength stops typing; the count shows and says "0 characters left"', count.value === 'VQ-2026-10AB' && count.seen === '0 characters left' && count.heard === '0 characters left', JSON.stringify(count));
  await p.keyboard.press('Tab');
  await p.keyboard.type('We are four adults.\nWe would like to arrive after lunch.');
  const area = await inkOf(p, '#msg');
  check('a textarea inks one line per line of words', area.n === 2, `${area.n} lines`);
  await p.evaluate(() => document.getElementById('f').reset());
  await p.waitForTimeout(80);
  const cleared = await inkOf(p, 'input[name=name]');
  check('resetting the form takes the ink away', cleared.n === 0, `${cleared.n}`);
  check('no console or page errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}


// ── a select inside sg-field: every register, no page error, the native select stays the control ──
for (const register of ['quiet', 'warm', 'playful']) for (const width of [1280, 390]) {
  const ctx = await h.context({ viewport: { width, height: 800 } });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto(`${server.url}/tools/harness/blank.html`);
  await p.evaluate(async ({ html, register }) => {
    document.documentElement.dataset.register = register;
    document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="/packages/tokens/tokens.css"><link rel="stylesheet" href="/packages/components/field/field.css">');
    document.body.innerHTML = html;
    await import('/packages/components/field/field.js');
    await customElements.whenDefined('sg-field');
    await Promise.all([...document.querySelectorAll('sg-field')].map(f => new Promise(r => { f.addEventListener('sg-skin', r, { once: true }); setTimeout(r, 2500); }))); // a skin that throws never says sg-skin; the checks below then fail instead of hanging
  }, { html: SELECT_PAGE, register });
  const words = () => p.evaluate(() => { const f = document.querySelector('sg-field'); return [...f.querySelectorAll('.sg-field-words path')].map(x => Math.round(x.getBBox().width)); });
  const rest = await p.evaluate(() => {
    const f = document.querySelector('sg-field'), s = f.querySelector('select');
    return { control: f.control === s, filled: f.hasAttribute('data-filled'), pencil: f.querySelectorAll('.sg-field-pencil path').length, labelled: s.labels.length === 1 };
  });
  const before = await words();
  await p.selectOption('#town', 's-17');
  if (register !== 'quiet') await p.waitForFunction(() => document.querySelector('sg-field .sg-field-words path'), null, { timeout: 3000 }).catch(() => {}); // wait on the ink, not on the clock
  const after = await words();
  const textW = await p.evaluate(() => { const s = document.getElementById('town'); const c = document.createElement('canvas').getContext('2d'); const cs = getComputedStyle(s); c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; return Math.round(c.measureText(s.selectedOptions[0].text).width); });
  const filled = await p.evaluate(() => document.querySelector('sg-field').hasAttribute('data-filled'));
  const plain = await p.evaluate(() => { const f = document.querySelectorAll('sg-field')[2]; return !f.querySelector('svg') && f.children.length === 2; });
  const page = (await sidewaysScroll(p)).overflow === 0;
  const inked = register !== 'quiet';
  check(`${register} at ${width}px: a select in sg-field loads its skin, stays the labelled control, and throws nothing`, rest.control && rest.labelled && !rest.filled && errors.length === 0, `${JSON.stringify(rest)} ${errors.join(' | ')}`);
  check(`${register} at ${width}px: ${inked ? 'the pencil rule is drawn, and the ink follows the chosen option' : 'the hairline needs no drawing'}`,
    inked ? rest.pencil === 2 && before.length === 0 && after.length === 1 && Math.abs(after[0] - textW) <= 2 && filled : rest.pencil === 0 && after.length === 0 && filled, `pencil ${rest.pencil}, ink ${before.length}->${after}, option ${textW} px`);
  check(`${register} at ${width}px: a sg-field with no supported control stays plain, and the page does not scroll sideways`, plain && page && errors.length === 0, errors.join(' | '));
  await ctx.close();
}

// ── the select's arrow shows under forced colours too, and radios and checkboxes are left alone ──
const inkPixels = async (p, box) => {
  const png = await p.screenshot({ clip: box });
  return p.evaluate(async b64 => {
    const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const c = Object.assign(document.createElement('canvas'), { width: bmp.width, height: bmp.height }), g = c.getContext('2d');
    g.drawImage(bmp, 0, 0);
    const d = g.getImageData(0, 0, bmp.width, bmp.height).data, bg = [d[0], d[1], d[2]];
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 120) n++;
    return n;
  }, png.toString('base64'));
};
for (const register of ['quiet', 'warm', 'playful']) for (const forced of [false, true]) {
  const ctx = await h.context({ viewport: { width: 700, height: 500 }, forcedColors: forced ? 'active' : 'none' });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(String(e)));
  await p.goto(`${server.url}/tools/harness/blank.html`);
  await p.evaluate(async ({ html, register }) => {
    document.documentElement.dataset.register = register;
    document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="/packages/tokens/tokens.css"><link rel="stylesheet" href="/packages/components/field/field.css">');
    document.body.innerHTML = html + '<sg-field id="tick"><label><input type="checkbox" name="c"> Send me the menu</input></label></sg-field>';
    await import('/packages/components/field/field.js');
    await customElements.whenDefined('sg-field');
    await new Promise(r => { const f = document.querySelector('sg-field'); f.addEventListener('sg-skin', r, { once: true }); setTimeout(r, 2500); });
  }, { html: SELECT_PAGE, register });
  await p.waitForTimeout(150);
  const box = await p.evaluate(() => { const r = document.getElementById('town').getBoundingClientRect(); return { x: Math.floor(r.right - 40), y: Math.floor(r.top + 4), width: 32, height: Math.floor(r.height - 10) }; });
  const n = await inkPixels(p, box);
  check(`${register}${forced ? ' under forced colours' : ''}: the select's arrow is drawn in its box`, n >= 8, `${n} arrow pixels`);
  if (!forced && register === 'warm') {
    const boxed = await p.evaluate(() => document.getElementById('tick').control === null);
    const rings = await p.evaluate(() => document.querySelectorAll('#tick svg').length);
    check('a checkbox inside sg-field is not taken as its control, so nothing is drawn for it', boxed && rings === 0 && errors.length === 0, `svg ${rings} ${errors.join(' | ')}`);
  }
  await ctx.close();
}

// ── the demo: every note wraps, nothing is clipped, in every register, wide and narrow ──
for (const register of ['quiet', 'warm', 'playful']) for (const width of [1280, 390]) {
  const ctx = await h.context({ viewport: { width, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(`${server.url}/packages/components/field/demo.html?register=${register}`);
  await p.waitForFunction(() => window.__ready === true);
  // let the playful note finish writing itself in (a clip-path reveal, not a clip)
  await p.waitForFunction(() => document.getAnimations().filter(a => a.playState === 'running').length === 0, null, { timeout: 5000 }).catch(() => {});
  const r = await p.evaluate(() => {
    const note = document.querySelector('sg-field-note .sg-note-text');
    const field = note.closest('sg-field').getBoundingClientRect(), box = note.getBoundingClientRect();
    return {
      scroll: note.scrollWidth, client: note.clientWidth, clip: getComputedStyle(note).clipPath,
      inside: box.right <= field.right + 1, lines: Math.round(box.height / parseFloat(getComputedStyle(note).lineHeight)),
      fields: [...document.querySelectorAll('sg-field')].filter(f => f.scrollWidth > f.clientWidth + 1).length,
    };
  });
  r.page = (await sidewaysScroll(p)).overflow === 0;
  check(`${register} at ${width}px: the field note wraps inside its field, whole, and no field overflows`, r.scroll <= r.client + 1 && r.clip === 'none' && r.inside && r.fields === 0 && r.page, JSON.stringify(r));
  await ctx.close();
}

// ── playful: the wobble on twos while typing, then still ──
for (const reduced of [false, true]) {
  const { ctx, p } = await open({ register: 'playful', reduced });
  await p.focus('input[name=name]');
  await p.keyboard.type('Susegad');
  const a = (await inkOf(p, 'input[name=name]')).d;
  await p.waitForTimeout(120);
  const b = (await inkOf(p, 'input[name=name]')).d;
  await p.waitForTimeout(900);
  const c = (await inkOf(p, 'input[name=name]')).d;
  await p.waitForTimeout(300);
  const d = (await inkOf(p, 'input[name=name]')).d;
  if (!reduced) check('playful: the ink wobbles while you type', a !== b);
  else check('playful under reduced motion: the ink never wobbles', a === b && b === c);
  check(`playful${reduced ? ' (reduced motion)' : ''}: it settles when you stop`, c === d);
  await ctx.close();
}

// ── no JavaScript: the same label and line, and it submits ──
{
  const { ctx, p } = await open({ js: false });
  await p.click('text=Booking code');
  const focused = await p.evaluate(() => document.activeElement?.id);
  check('without JavaScript, a label with `for` still focuses its field', focused === 'code', focused);
  await p.keyboard.type('VQ-1');
  await p.focus('textarea');
  await p.keyboard.type('Hello');
  const look = await p.evaluate(() => { const cs = getComputedStyle(document.getElementById('code')); return { rule: cs.borderBottomStyle, width: parseFloat(cs.borderBottomWidth) }; });
  check('without JavaScript, the field is the ruled line', look.rule === 'solid' && look.width >= 1, JSON.stringify(look));
  await Promise.all([p.waitForURL(/blank\.html\?/), p.click('#send')]);
  const q = new URL(p.url()).searchParams;
  check('without JavaScript, the form submits every field', q.get('code') === 'VQ-1' && q.get('message') === 'Hello', p.url().split('?')[1]);
  await ctx.close();
}

}

// ════════════════════════════════════════════════════════════════════════════════════════════
// look="paper" (GOAL-WRIGHT-PIECES, rung 2, S2): a field written on the page's paper, in its ink.
//
//   node packages/components/field/field.check.mjs --break=paper-ink|paper-well|paper-faint
//   (a planted fault, served in place of the real stylesheet; the named clauses must go red)
// ════════════════════════════════════════════════════════════════════════════════════════════

/** Every planted fault is a literal needle that occurs once in the served file; the mutant guard reads this table. */
const BREAKS = {
  'paper-ink': ['field.css', '  color: var(--sg-ink, var(--sg-text, CanvasText));\n  background-color: var(--sg-paper, var(--sg-surface, Canvas));', '  color: var(--sg-text, CanvasText);\n  background-color: var(--sg-paper, var(--sg-surface, Canvas));'],
  'paper-well': ['field.css', 'background-color: var(--sg-paper, var(--sg-surface, Canvas));', 'background-color: var(--sg-surface-sunk, Canvas);'],
  'paper-faint': ['field.css', 'sg-field[look="paper"] :is(input, textarea, select)::placeholder { color: var(--sg-ink-faint, var(--sg-text-faint, GrayText)); opacity: 1; }', 'sg-field[look="paper"] :is(input, textarea, select)::placeholder { color: var(--sg-ink-faint, var(--sg-text-faint, GrayText)); opacity: 0.4; }'],
};
if (BREAK && !BREAKS[BREAK]) { console.error(`unknown --break=${BREAK}`); process.exit(2); }
const tagged = s => (BREAK ? `[--break=${BREAK}] ${s}` : s);
const planted = [];
const paperDemo = `${server.url}/packages/components/field/demo.html`;

async function paperContext(opts = {}) {
  const c = await h.context(opts);
  if (BREAK) {
    const [file, needle, repl] = BREAKS[BREAK];
    await c.route(`**/${file}`, async r => {
      const res = await r.fetch(), text = await res.text();
      if (!text.includes(needle)) { planted.push(`--break=${BREAK}: needle not found in ${file}`); return r.fulfill({ response: res, body: text }); }
      r.fulfill({ response: res, body: text.split(needle).join(repl) });
    });
  }
  return c;
}

/** In the page: what the paper fields look like, against the tokens by name and a plain field beside them. */
const paperLook = () => {
  const px = c => { const k = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); k.clearRect(0, 0, 1, 1); k.fillStyle = c; k.fillRect(0, 0, 1, 1); const [r, g, b, a] = k.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return +((x + 0.05) / (y + 0.05)).toFixed(2); };
  const over = (top, under) => top.slice(0, 3).map((v, i) => v * top[3] + under[i] * (1 - top[3]));
  const probe = v => { const s = document.createElement('span'); s.style.color = v; document.body.append(s); const c = getComputedStyle(s).color; s.remove(); return c; };
  const paper = px(probe('var(--sg-paper)')), tone = n => probe(`var(--sg-${n})`);
  const field = id => document.getElementById(id), inputOf = id => field(id), label = id => document.querySelector(`label[for="${id}"]`);
  const out = {};
  for (const id of ['p-name', 'p-box', 'p-msg', 'p-town']) {
    const i = inputOf(id), cs = getComputedStyle(i), ph = getComputedStyle(i, '::placeholder'), bg = px(cs.backgroundColor);
    const ground = bg[3] === 0 ? paper : over(bg, paper);
    out[id] = {
      text: cs.color === tone('ink'), label: getComputedStyle(label(id)).color === tone('ink'),
      bg: bg[3] === 0 ? 'clear' : cs.backgroundColor === tone('paper') ? 'paper' : cs.backgroundColor,
      rule: id === 'p-msg' ? null : cs.borderBlockEndColor === tone('ink-soft'),
      words: ratio(px(cs.color), ground),
      placeholder: id === 'p-box' ? ratio(over([...px(ph.color).slice(0, 3), px(ph.color)[3] * parseFloat(ph.opacity)], ground), ground) : null,
      ruleRatio: id === 'p-msg' ? null : ratio(px(cs.borderBlockEndColor), paper),
      height: Math.round(i.getBoundingClientRect().height),
    };
  }
  // warm and playful draw the rule in pencil, and the CSS rule steps aside: read the pencil's colour from the field itself
  const pencilIn = id => { const f = document.getElementById(id).closest('sg-field'), s = document.createElement('span'); s.style.color = 'var(--field-pencil)'; f.append(s); const col = getComputedStyle(s).color; s.remove(); return col; };
  out.pencil = pencilIn('p-name') === tone('ink');
  out.pencilRatio = ratio(px(pencilIn('p-name')), paper);
  out.pencilInvalid = pencilIn('p-bad') === tone('danger');
  const plain = getComputedStyle(document.getElementById('name')), pb = px(plain.backgroundColor);
  out.plainBg = pb[3] === 0 ? 'clear' : plain.backgroundColor === tone('surface-sunk') ? 'sunk' : plain.backgroundColor;
  const bad = getComputedStyle(document.getElementById('p-bad'));
  out.invalid = bad.borderBlockEndColor === tone('danger') && parseFloat(bad.borderBlockEndWidth) >= 2;
  return out;
};

for (const theme of ['light', 'dark']) for (const register of ['quiet', 'warm', 'playful']) {
  if (BREAK && !(theme === 'light' && register === 'quiet') && !(theme === 'dark' && register === 'quiet')) continue;
  const c = await paperContext();
  const q = await c.newPage();
  const errs = [];
  q.on('pageerror', e => errs.push(String(e)));
  q.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await q.goto(`${paperDemo}?register=${register}&theme=${theme}`);
  await q.waitForFunction(() => window.__ready && document.querySelector('sg-field[data-skin]'));
  await q.waitForTimeout(300);
  const l = await q.evaluate(paperLook);
  const tag = `paper, ${register}, ${theme}:`;
  const ids = ['p-name', 'p-box', 'p-msg', 'p-town'];
  check(tagged(`${tag} the words and the label are --sg-ink, read by name, in a line, a select and a textarea`), ids.every(i => l[i].text && l[i].label), JSON.stringify(ids.map(i => [i, l[i].text, l[i].label])));
  check(tagged(`${tag} there is no sunk well: the control is the paper (or clear on it), where a plain field beside it is "${l.plainBg}"`), ids.every(i => l[i].bg === 'paper' || l[i].bg === 'clear') && (register === 'warm' || l.plainBg === 'sunk'), JSON.stringify(ids.map(i => [i, l[i].bg])) + ` plain ${l.plainBg}`);
  check(tagged(`${tag} the rule is ${register === 'quiet' ? '--sg-ink-soft' : 'drawn in pencil of --sg-ink'}, and 3:1 or more on the paper`), register === 'quiet' ? ['p-name', 'p-box', 'p-town'].every(i => l[i].rule && l[i].ruleRatio >= 3) : l.pencil && l.pencilRatio >= 3, JSON.stringify(register === 'quiet' ? ['p-name', 'p-box', 'p-town'].map(i => [l[i].rule, l[i].ruleRatio]) : [l.pencil, l.pencilRatio]));
  check(tagged(`${tag} the words are 4.5:1 or more on the paper and the placeholder too`), ids.every(i => l[i].words >= 4.5) && l['p-box'].placeholder >= 4.5, `words ${Math.min(...ids.map(i => l[i].words))}, placeholder ${l['p-box'].placeholder}`);
  check(tagged(`${tag} the controls stay 44 px or taller, and an error still turns the rule to the danger colour`), ['p-name', 'p-box', 'p-town'].every(i => l[i].height >= 44) && (register === 'quiet' ? l.invalid : l.pencilInvalid), JSON.stringify([l['p-name'].height, l['p-box'].height, l['p-town'].height, l.invalid, l.pencilInvalid]));
  if (!BREAK) check(`${tag} no console or page errors`, errs.length === 0, errs.join(' | '));
  await c.close();
}

{
  // the look reads the paper and ink tokens by name: re-ink the paper on the form, and the paper fields follow while a plain field does not
  const c = await paperContext();
  const q = await c.newPage();
  await q.goto(`${paperDemo}?register=quiet&theme=light`);
  await q.waitForFunction(() => window.__ready && document.querySelector('sg-field[data-skin]'));
  const r = await q.evaluate(() => {
    const form = document.getElementById('paper-form');
    form.style.setProperty('--sg-paper', 'rgb(255, 247, 224)');
    form.style.setProperty('--sg-ink', 'rgb(16, 32, 48)');
    form.style.setProperty('--sg-ink-soft', 'rgb(40, 60, 80)');
    const plain = document.createElement('sg-field');
    plain.innerHTML = '<label for="x-plain">Plain</label><input id="x-plain" name="x">';
    form.append(plain);
    const i = document.getElementById('p-name'), x = document.getElementById('x-plain');
    return { text: getComputedStyle(i).color, bg: getComputedStyle(i).backgroundColor, rule: getComputedStyle(i).borderBlockEndColor, label: getComputedStyle(document.querySelector('label[for="p-name"]')).color, plainText: getComputedStyle(x).color, plainBg: getComputedStyle(x).backgroundColor };
  });
  check(tagged('paper: re-inking --sg-paper, --sg-ink and --sg-ink-soft on the form re-inks the paper fields, and a plain field beside them keeps its own roles (the control that could fail)'), r.text === 'rgb(16, 32, 48)' && r.bg === 'rgb(255, 247, 224)' && r.rule === 'rgb(40, 60, 80)' && r.label === 'rgb(16, 32, 48)' && r.plainText !== 'rgb(16, 32, 48)' && r.plainBg !== 'rgb(255, 247, 224)', JSON.stringify(r));
  await c.close();
}

if (!BREAK) {
  // keyboard: Tab reaches a paper field, typing goes in, the focused rule is inked and the ring is 2 px
  for (const register of ['quiet', 'warm']) {
    const c = await h.context();
    const q = await c.newPage();
    await q.goto(`${paperDemo}?register=${register}&theme=light`);
    await q.waitForFunction(() => window.__ready && document.querySelector('sg-field[data-skin]'));
    await q.locator('#p-box').focus();
    await q.keyboard.type('Happy birthday');
    await q.waitForTimeout(100);
    const k = await q.evaluate(() => { const i = document.getElementById('p-box'), cs = getComputedStyle(i); return { value: i.value, ring: cs.outlineStyle, width: parseFloat(cs.outlineWidth), on: i.matches(':focus-visible'), filled: i.closest('sg-field').hasAttribute('data-filled') }; });
    check(`paper, ${register}: typing goes in, the field notices it, and the focus ring is 2 px`, k.value === 'Happy birthday' && k.filled && k.on && k.ring === 'solid' && k.width >= 2, JSON.stringify(k));
    await c.close();
  }
  for (const [what, width, css] of [['390 px wide', 390, ''], ['320 px wide at 200% text', 320, 'html { font-size: 200% !important; }']]) {
    const c = await h.context({ viewport: { width, height: 800 } });
    const q = await c.newPage();
    await q.goto(`${paperDemo}?register=warm&theme=light`);
    await q.waitForFunction(() => window.__ready && document.querySelector('sg-field[data-skin]'));
    if (css) await q.addStyleTag({ content: css });
    await q.waitForTimeout(200);
    const m = await q.evaluate(() => { const form = document.getElementById('paper-form'), f = form.getBoundingClientRect(); const els = [...form.querySelectorAll('sg-field, input, select, textarea, sg-field-note')].map(e => e.getBoundingClientRect()); return { inside: els.every(r => r.left >= f.left - 0.5 && r.right <= f.right + 0.5), clip: [...form.querySelectorAll('input, select, textarea')].filter(e => e.scrollWidth > e.clientWidth + 1 && e.localName !== 'input').length }; });
    check(`paper, ${what}: every paper field and its note stay inside the form`, m.inside && m.clip === 0, JSON.stringify(m));
    await c.close();
  }
  {
    const c = await h.context({ forcedColors: 'active' });
    const q = await c.newPage();
    await q.goto(`${paperDemo}?register=quiet`);
    await q.waitForFunction(() => window.__ready && document.querySelector('sg-field[data-skin]'));
    const f = await q.evaluate(() => { const cs = getComputedStyle(document.getElementById('p-name')); return { rule: cs.borderBlockEndStyle, color: cs.borderBlockEndColor, width: parseFloat(cs.borderBlockEndWidth) }; });
    check('paper, forced colours: the rule is still drawn, in the system text colour', f.rule === 'solid' && f.width >= 1 && f.color !== 'rgba(0, 0, 0, 0)', JSON.stringify(f));
    await c.close();
  }
  {
    // no JavaScript: the paper look is CSS alone, in both themes
    for (const scheme of ['light', 'dark']) {
      const c = await h.context({ javaScriptEnabled: false, colorScheme: scheme });
      const q = await c.newPage();
      await q.goto(paperDemo);
      const l = await q.evaluate(paperLook);
      const ids = ['p-name', 'p-box', 'p-msg', 'p-town'];
      check(`paper, no JS, ${scheme}: CSS alone gives ink on paper, 4.5:1, with the rule in ink-soft`, ids.every(i => l[i].text && l[i].label && l[i].words >= 4.5) && l['p-box'].placeholder >= 4.5 && l['p-name'].rule && l['p-name'].ruleRatio >= 3, JSON.stringify(ids.map(i => [i, l[i].text, l[i].words])));
      await c.close();
    }
  }
  {
    // axe on the demo with the paper fields at night, an error showing
    const c = await h.context();
    const q = await c.newPage();
    await q.goto(`${paperDemo}?register=warm&theme=dark`);
    await q.waitForFunction(() => window.__ready && document.querySelector('sg-field[data-skin]'));
    await q.locator('#p-box').focus();
    await q.waitForTimeout(300);
    const v = await h.axe(q);
    check('axe, paper fields focused, warm at night: 0 violations', !v.length, v.join('; '));
    await c.close();
    const nj = await h.axeNoJs('/packages/components/field/demo.html');
    check('axe without JavaScript, paper fields included: 0 violations', !nj.length, nj.join('; '));
  }
}
if (BREAK && planted.length) check(`--break=${BREAK}: the planted fault was applied`, false, planted.join(' | '));

await h.done({ expectRed: !!BREAK });
