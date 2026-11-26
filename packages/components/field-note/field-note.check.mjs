// Browser checks for the field note's behaviour. Not a unit test (npm test
// runs the pure core); run it by hand:
//
//   node packages/components/field-note/field-note.check.mjs
//
// Checks: nothing shows while typing into a field the first time; leaving it
// shows the note and wires aria-describedby and aria-invalid; typing a valid
// value clears both at once and keeps other describedby ids; a submit shows
// every note, focuses the first problem and keeps the rest silent; a server
// message shows as written; a hint never marks the field invalid.

import { harness } from '../../../tools/lib/component-check.mjs';

const h = await harness({ axe: "tools/smoke.mjs axes /packages/components/field-note/demo.html once, at 1280 px in the default register and light theme; the other registers, the dark theme and the states this check opens are not axe-checked (docs/DEBT.md row 48)" });
const { server, check } = h;
const BREAK = (process.argv.find(a => a.startsWith('--break=')) ?? '').slice(8);

if (!BREAK) {
const ctx = await h.context();
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', e => errors.push(String(e)));
p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await p.goto(`${server.url}/tools/harness/blank.html`);
await p.evaluate(async () => {
  document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="/packages/tokens/tokens.css"><link rel="stylesheet" href="/packages/components/field-note/field-note.css">');
  document.body.innerHTML = `
    <form id="f">
      <label for="name">Your name</label>
      <input id="name" required aria-describedby="name-hint"><span id="name-hint">As on your ID.</span>
      <sg-field-note for="name" validate></sg-field-note>
      <label for="email">Email</label>
      <input id="email" type="email" required>
      <sg-field-note for="email" validate></sg-field-note>
      <label for="dates">Dates</label>
      <input id="dates" value="12 to 15 October">
      <sg-field-note for="dates">Those dates are booked.</sg-field-note>
      <label for="phone">Phone</label>
      <input id="phone">
      <sg-field-note for="phone" tone="hint">We only call about this booking.</sg-field-note>
      <label for="arrive">Arriving</label>
      <input id="arrive" type="date" min="2026-10-16" value="2026-10-12">
      <sg-field-note for="arrive" validate></sg-field-note>
      <button id="send">Send</button>
    </form>`;
  document.getElementById('f').addEventListener('submit', e => e.preventDefault());
  await import('/packages/components/field-note/field-note.js');
  await customElements.whenDefined('sg-field-note');
});
const read = sel => p.evaluate(s => {
  const f = document.querySelector(s);
  const n = document.querySelector(`sg-field-note[for="${f.id}"]`);
  return { describedby: f.getAttribute('aria-describedby') ?? '', invalid: f.getAttribute('aria-invalid'), text: n.textContent.trim(), shown: n.hasAttribute('data-shown'), live: n.getAttribute('aria-live'), noteId: n.id };
}, sel);

await p.focus('#email');
await p.keyboard.type('sarat');
let s = await read('#email');
check('typing into a field the first time shows nothing', !s.shown && s.invalid === null, JSON.stringify(s));
await p.keyboard.press('Tab');
await p.waitForTimeout(50);
s = await read('#email');
check('leaving it shows the note, in words, with the tone spoken', s.shown && s.text === 'Error: Enter an email address like name@example.com.', s.text);
check('the field points at the note and is marked invalid', s.describedby.split(' ').includes(s.noteId) && s.invalid === 'true', JSON.stringify(s));
check('a single note is spoken politely', s.live === 'polite');
await p.focus('#email');
await p.keyboard.type('@example.com');
s = await read('#email');
check('a valid value clears the note and both attributes at once', !s.shown && s.invalid === null && !s.describedby.includes(s.noteId) && s.text === '', JSON.stringify(s));

// submit: every note shows, the first problem gets focus, and the notes stay silent (focus reads its own)
await p.fill('#email', '');
await p.click('#send');
await p.waitForTimeout(50);
const name = await read('#name');
const email = await read('#email');
const active = await p.evaluate(() => document.activeElement.id);
check('a submit shows every note', name.shown && email.shown, `${name.text} | ${email.text}`);
check('focus goes to the first problem', active === 'name', active);
check('the field keeps the ids it already had in aria-describedby', name.describedby.split(' ')[0] === 'name-hint' && name.describedby.includes(name.noteId), name.describedby);
check('after a submit the notes do not all speak at once', name.live === 'off' && email.live === 'off', `${name.live}, ${email.live}`);
await p.keyboard.type('Sarat');
const fixed = await read('#name');
check('typing a fix clears it as you go', !fixed.shown && fixed.invalid === null && fixed.describedby === 'name-hint', JSON.stringify(fixed));

const dates = await read('#dates');
check('a server message shows as written and marks the field', dates.shown && dates.text === 'Error: Those dates are booked.' && dates.invalid === 'true', dates.text);
const phone = await read('#phone');
check('a hint is described but never marks the field invalid', phone.shown && phone.describedby.includes(phone.noteId) && phone.invalid === null && phone.text === 'We only call about this booking.', JSON.stringify(phone));

const faces = await p.evaluate(async () => {
  document.documentElement.dataset.register = 'warm';
  const n = document.querySelector('sg-field-note[for="arrive"]');
  await new Promise(r => setTimeout(r, 300));
  const v = n.querySelector('.sg-field-note__value');
  return { hand: getComputedStyle(n).fontFamily.split(',')[0], value: v && getComputedStyle(v).fontFamily.split(',')[0], text: v?.textContent, whole: n.textContent };
});
// "Choose 16 October 2026 or later" is built from a date input's minimum; where the build has no <input type="date"> the field is a
// text box with no minimum to fall below, so there is no date limit to say
const dateUi = await p.evaluate(() => document.querySelector('#arrive').type === 'date');
if (!dateUi) h.skip('the date-limit sentence (hand and body faces, and the way people say dates)', 'this build has no <input type="date">; the field is a text box with no minimum');
else check('warm: the sentence is in the hand, the example in the body face (a 1 must not read as an l)', /Kalam/.test(faces.hand) && /Mukta/.test(faces.value) && faces.text === '16' && faces.whole === 'Error: Choose 16 October 2026 or later.', JSON.stringify(faces));
const arrive = await read('#arrive');
if (dateUi) check('a date limit is said the way people say dates (page lang "en")', arrive.text === 'Error: Choose 16 October 2026 or later.', arrive.text);
await p.evaluate(() => document.querySelector('sg-field-note[for="dates"]').setMessage(''));
const cleared = await read('#dates');
check('setMessage("") clears a server message', !cleared.shown && cleared.invalid === null, JSON.stringify(cleared));
await p.evaluate(() => { document.querySelector('sg-field-note[for="phone"]').hidden = true; });
check('a hidden note is not displayed', await p.evaluate(() => getComputedStyle(document.querySelector('sg-field-note[for="phone"]')).display === 'none'));
check('no console or page errors', errors.length === 0, errors.join(' | '));

// ── R2: in every register a note's words are written once, values and underline included ──
for (const register of ['quiet', 'warm', 'playful']) {
  const q = await ctx.newPage();
  await q.goto(`${server.url}/tools/harness/blank.html`);
  const writes = await q.evaluate(async register => {
    document.documentElement.dataset.register = register;
    document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="/packages/tokens/tokens.css"><link rel="stylesheet" href="/packages/components/field-note/field-note.css">');
    document.body.innerHTML = `<form><label for="ph">Phone</label><input id="ph" pattern="[0-9 ]{10,12}">
      <sg-field-note for="ph" validate data-pattern-mismatch="Use 10 digits, like 98220 12345."></sg-field-note></form>`;
    await import('/packages/components/field-note/field-note.js');
    await customElements.whenDefined('sg-field-note');
    const n = document.querySelector('sg-field-note');
    await new Promise(r => setTimeout(r, 400)); // the skin is loaded
    const batches = [];
    new MutationObserver(ms => batches.push(ms.map(m => m.target.className?.baseVal ?? m.target.className))).observe(n, { childList: true, characterData: true, subtree: true });
    const f = document.getElementById('ph');
    f.value = 'call me'; f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true })); f.blur();
    f.dispatchEvent(new FocusEvent('blur'));
    await new Promise(r => setTimeout(r, 400));
    return { batches: batches.length, text: n.textContent, value: [...n.querySelectorAll('.sg-field-note__value')].map(v => v.textContent).join('|'), font: n.querySelector('.sg-field-note__value') ? getComputedStyle(n.querySelector('.sg-field-note__value')).fontWeight : '' };
  }, register);
  check(`${register}: the note's words are written once (R2)`, writes.batches === 1 && writes.text === 'Error: Use 10 digits, like 98220 12345.', JSON.stringify(writes));
  if (register !== 'quiet') check(`${register}: the number to copy is in the body face`, writes.value === '10|98220 12345' && writes.font === '500', JSON.stringify(writes));
  else check('quiet: the number is set like the rest of the words', writes.font !== '500', JSON.stringify(writes));
  await q.close();
}

// ── a note written inside its field's label (review W2 B1): refuse, clear, refuse again ──
{
  const q = await ctx.newPage();
  await q.goto(`${server.url}/tools/harness/blank.html`);
  await q.evaluate(async () => {
    document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="/packages/tokens/tokens.css"><link rel="stylesheet" href="/packages/components/field-note/field-note.css">');
    document.body.innerHTML = `<form><div style="width:40rem"><label style="display:inline-grid">Departure <input type="date" id="dep" required>
      <sg-field-note for="dep" validate></sg-field-note></label></div><button>Go</button></form>`;
    await import('/packages/components/field-note/field-note.js');
    await customElements.whenDefined('sg-field-note');
  });
  const REFUSAL = 'Stays over Christmas week are at least 4 nights.';
  const state = () => q.evaluate(() => {
    const f = document.getElementById('dep'), n = document.querySelector('sg-field-note');
    return { text: n.textContent, inLabel: !!n.closest('label'), width: Math.round(f.getBoundingClientRect().width) };
  });
  const name = async () => (await q.locator('#dep').ariaSnapshot()).match(/"([^"]*)"/)?.[1] ?? '';
  const refuse = async () => {
    await q.fill('#dep', '2026-12-24');
    await q.evaluate(r => { const f = document.getElementById('dep'); f.setCustomValidity(r); f.dispatchEvent(new Event('change', { bubbles: true })); }, REFUSAL);
    await q.evaluate(() => document.getElementById('dep').blur());
    await q.waitForTimeout(100);
  };
  const before = await state();
  check('a note written inside its label steps out, just after it', !before.inLabel);
  await q.focus('#dep');
  await refuse();
  const first = await state();
  check('refused: the note says the reason once', first.text === `Error: ${REFUSAL}`, first.text);
  check('refused: the field\'s name is just its label', await name() === 'Departure', await name());
  await q.focus('#dep');
  await q.fill('#dep', '');
  await q.evaluate(() => { const f = document.getElementById('dep'); f.setCustomValidity(''); f.dispatchEvent(new Event('change', { bubbles: true })); f.blur(); });
  await q.waitForTimeout(100);
  const cleared = await state();
  check('cleared: "Enter your departure." and nothing else', cleared.text === 'Error: Enter your departure.', cleared.text);
  await q.focus('#dep');
  await refuse();
  const again = await state();
  check('refused again: the reason once, never the old message folded in', again.text === `Error: ${REFUSAL}`, again.text);
  check('refused again: the name is still just the label', await name() === 'Departure', await name());
  check('the input keeps its width through all three', before.width === first.width && first.width === cleared.width && cleared.width === again.width, [before, first, cleared, again].map(s => s.width).join(', '));

  // and the name is built without the note even if a page keeps one inside the label
  const kept = await q.evaluate(async () => {
    const l = document.createElement('label');
    l.innerHTML = 'Arrival <input type="date" id="arr" required><span class="sg-vh">(hidden help)</span><span aria-hidden="true">*</span>';
    document.querySelector('form').prepend(l);
    const n = document.createElement('sg-field-note');
    n.setAttribute('for', 'arr'); n.setAttribute('validate', '');
    l.after(n);
    await new Promise(r => setTimeout(r, 50));
    l.append(n); // moved back in after connecting: the name must still come out clean
    const f = document.getElementById('arr');
    f.focus(); f.blur();
    f.form.requestSubmit();
    await new Promise(r => setTimeout(r, 100));
    return n.textContent;
  });
  check('a note kept inside the label still names the field from the label alone', kept === 'Error: Enter your arrival.', kept);
  await q.close();
}

}

// ════════════════════════════════════════════════════════════════════════════════════════════
// tone="blank" (GOAL-WRIGHT-PIECES, rung 2, S2): a visible blank that says what is not yet known.
//
//   node packages/components/field-note/field-note.check.mjs --break=blank-red|blank-rule|blank-invalid
//   (a planted fault, served in place of the real file; the named clauses must go red)
// ════════════════════════════════════════════════════════════════════════════════════════════

/** Every planted fault is a literal needle that occurs once in the served file; the mutant guard reads this table. */
const BREAKS = {
  'blank-red': ['field-note.css', '  --note-ink: var(--sg-text-soft);\n  display: inline-flex;', '  --note-ink: var(--sg-danger);\n  display: inline-flex;'],
  'blank-rule': ['field-note.css', 'border-block-end: 2px dashed currentColor;', 'border-block-end: 0 dashed currentColor;'],
  'blank-invalid': ['field-note.js', "const invalid = shown && this.tone === 'error';", 'const invalid = shown;'],
};
if (BREAK && !BREAKS[BREAK]) { console.error(`unknown --break=${BREAK}`); process.exit(2); }
const tagged = s => (BREAK ? `[--break=${BREAK}] ${s}` : s);
const planted = [];
const blankDemo = `${server.url}/packages/components/field-note/demo.html`;

async function blankContext(opts = {}) {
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

/** In the page: how the blank looks right now, in numbers. */
const blankLook = () => {
  const px = c => { const k = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); k.clearRect(0, 0, 1, 1); k.fillStyle = c; k.fillRect(0, 0, 1, 1); const [r, g, b, a] = k.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return +((x + 0.05) / (y + 0.05)).toFixed(2); };
  const n = document.getElementById('handover-blank'), cs = getComputedStyle(n), b = getComputedStyle(n, '::before'), r = n.getBoundingClientRect();
  const probe = v => { const s = document.createElement('span'); s.style.color = v; document.body.append(s); const c = getComputedStyle(s).color; s.remove(); return c; };
  const page = px(getComputedStyle(document.body).backgroundColor);
  return {
    text: n.textContent.trim(), sr: n.querySelector('.sg-note-sr')?.textContent ?? '', shown: n.hasAttribute('data-shown'),
    box: [Math.round(r.width), Math.round(r.height)],
    rule: { style: b.borderBlockEndStyle, width: parseFloat(b.borderBlockEndWidth), long: parseFloat(b.width) },
    soft: cs.color === probe('var(--sg-text-soft)'), danger: cs.color === probe('var(--sg-danger)'),
    words: ratio(px(cs.color), page), line: ratio(px(b.borderBlockEndColor), page),
    drawn: ['.sg-note-arrow', '.sg-note-underline', '.sg-note-mark'].filter(s => { const e = n.querySelector(s); return e && getComputedStyle(e).display !== 'none'; }),
    live: n.getAttribute('aria-live'), invalidAnywhere: !!document.querySelector('#blank-demo [aria-invalid]'),
  };
};

for (const theme of ['light', 'dark']) for (const register of ['quiet', 'warm', 'playful']) {
  if (BREAK && !(theme === 'light' && register === 'quiet') && !(theme === 'dark' && register === 'playful')) continue;
  const c = await blankContext();
  const q = await c.newPage();
  const errs = [];
  q.on('pageerror', e => errs.push(String(e)));
  q.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await q.goto(`${blankDemo}?register=${register}&theme=${theme}`);
  await q.waitForFunction(() => window.__ready && document.querySelector('sg-field-note[data-skin]'));
  await q.waitForTimeout(450);
  const b = await q.evaluate(blankLook);
  const tag = `blank, ${register}, ${theme}:`;
  check(tagged(`${tag} the blank is on screen from the start, in the page's own words, with no error prefix`), b.shown && b.text === 'Not yet known. The host confirms it two days before you arrive.' && b.sr === '' && b.box[0] > 100 && b.box[1] > 10, JSON.stringify(b));
  check(tagged(`${tag} it is visibly a blank: a dashed ruled line at least 3 em long beside the words`), b.rule.style === 'dashed' && b.rule.width >= 1.5 && b.rule.long >= 40, JSON.stringify(b.rule));
  check(tagged(`${tag} it is soft ink, never the danger colour, and draws no arrow, underline or error mark`), b.soft && !b.danger && b.drawn.length === 0, JSON.stringify({ soft: b.soft, danger: b.danger, drawn: b.drawn }));
  check(tagged(`${tag} the words are 4.5:1 or more and the ruled line 3:1 or more on the page`), b.words >= 4.5 && b.line >= 3, `words ${b.words}, line ${b.line}`);
  check(tagged(`${tag} it marks nothing invalid`), !b.invalidAnywhere);
  if (!BREAK) check(`${tag} no console or page errors`, errs.length === 0, errs.join(' | '));
  await c.close();
}

{
  // the default words, a blank tied to a required empty field (never invalid, still described), and a blank that follows no validation
  const c = await blankContext();
  const q = await c.newPage();
  await q.goto(`${server.url}/tools/harness/blank.html`);
  const r = await q.evaluate(async () => {
    document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="/packages/tokens/tokens.css"><link rel="stylesheet" href="/packages/components/field-note/field-note.css">');
    document.body.innerHTML = `<form id="f"><label for="k">Key handover</label><input id="k" required>
      <sg-field-note id="b1" for="k" tone="blank" validate></sg-field-note>
      </form><p><sg-field-note id="b2" tone="blank">  Arrival  date  not yet confirmed </sg-field-note></p>`;
    document.getElementById('f').addEventListener('submit', e => e.preventDefault());
    await import('/packages/components/field-note/field-note.js');
    await customElements.whenDefined('sg-field-note');
    await new Promise(r => setTimeout(r, 100));
    const k = document.getElementById('k'), b1 = document.getElementById('b1'), b2 = document.getElementById('b2');
    const before = { text: b1.textContent.trim(), described: k.getAttribute('aria-describedby'), invalid: k.getAttribute('aria-invalid') };
    k.focus(); k.blur(); k.form.requestSubmit();
    await new Promise(r => setTimeout(r, 100));
    const after = { text: b1.textContent.trim(), described: k.getAttribute('aria-describedby'), invalid: k.getAttribute('aria-invalid'), shown: b1.hasAttribute('data-shown') };
    k.value = 'noon'; k.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise(r => setTimeout(r, 50));
    return { before, after, typed: { text: b1.textContent.trim(), shown: b1.hasAttribute('data-shown') }, id: b1.id, own: b2.textContent.trim(), state: b1.state().message };
  });
  check(tagged('blank: with no words of its own it says "Not yet known"; the field it belongs to is described by it'), r.before.text === 'Not yet known' && r.before.described === r.id && r.state === 'Not yet known', JSON.stringify(r));
  check(tagged('blank: a required empty field submitted still shows the blank and is never marked invalid by it'), r.after.text === 'Not yet known' && r.after.shown && r.after.invalid === null && r.after.described === r.id, JSON.stringify(r.after));
  check(tagged('blank: it follows no validation, so typing does not take it away (the page decides when the value is known)'), r.typed.shown && r.typed.text === 'Not yet known', JSON.stringify(r.typed));
  check('blank: the page\'s words are kept as written, with spaces tidied', r.own === 'Arrival date not yet confirmed', r.own);
  await c.close();
}

if (!BREAK) {

  // setMessage on a blank, and a blank that becomes known: the page removes the note
  // no JavaScript: the authored words and the dashed rule are all there
  const nj = await h.context({ javaScriptEnabled: false });
  const n = await nj.newPage();
  await n.goto(blankDemo);
  const look = await n.evaluate(blankLook);
  check('blank, no JS: the authored words and the dashed rule are on screen, in soft ink', look.text.startsWith('Not yet known.') && look.rule.style === 'dashed' && look.rule.long >= 40 && look.soft && look.words >= 4.5, JSON.stringify(look));
  await nj.close();
  const njd = await h.context({ javaScriptEnabled: false, colorScheme: 'dark' });
  const nd = await njd.newPage();
  await nd.goto(blankDemo);
  const dark = await nd.evaluate(blankLook);
  check('blank, no JS, dark: the words are 4.5:1 and the rule 3:1', dark.words >= 4.5 && dark.line >= 3, JSON.stringify([dark.words, dark.line]));
  await njd.close();

  // narrow, large text, reduced motion, forced colours
  for (const [what, width, css] of [['390 px wide', 390, ''], ['320 px wide at 200% text', 320, 'html { font-size: 200% !important; }']]) {
    const w = await h.context({ viewport: { width, height: 800 } });
    const p2 = await w.newPage();
    await p2.goto(`${blankDemo}?register=warm`);
    await p2.waitForFunction(() => window.__ready && document.querySelector('sg-field-note[data-skin]'));
    if (css) await p2.addStyleTag({ content: css });
    await p2.waitForTimeout(150);
    const m = await p2.evaluate(async () => { const box = document.createElement('div'); box.style.cssText = 'inline-size: min(16rem, calc(100vw - 2rem)); margin-block-start: 1rem'; const n = document.getElementById('handover-blank').cloneNode(true); n.removeAttribute('id'); box.append(n); document.querySelector('main').append(box); await new Promise(r => setTimeout(r, 150)); const r = n.getBoundingClientRect(), c = box.getBoundingClientRect(); return { own: n.scrollWidth <= n.clientWidth + 1, inside: r.left >= c.left - 0.5 && r.right <= c.right + 0.5, wraps: r.height > parseFloat(getComputedStyle(n).lineHeight) * 1.5 }; });
    check(`blank, ${what}: in a narrow column the blank wraps its words, stays inside the column and does not scroll sideways`, m.own && m.inside && m.wraps, JSON.stringify(m));
    await w.close();
  }
  const rm = await h.context({ reducedMotion: 'reduce' });
  const pr = await rm.newPage();
  await pr.goto(`${blankDemo}?register=playful`);
  await pr.waitForFunction(() => window.__ready && document.querySelector('sg-field-note[data-skin]'));
  await pr.waitForTimeout(300);
  const anim = await pr.evaluate(() => document.getElementById('handover-blank').getAnimations({ subtree: true }).filter(a => a.effect.getTiming().duration > 1).length);
  check('blank, playful, reduced motion: it is simply there, with no animation', anim === 0, `${anim} animations`);
  await rm.close();
  const fc = await h.context({ forcedColors: 'active' });
  const pf = await fc.newPage();
  await pf.goto(`${blankDemo}?register=quiet`);
  await pf.waitForFunction(() => window.__ready);
  const f = await pf.evaluate(() => { const n = document.getElementById('handover-blank'), b = getComputedStyle(n, '::before'); return { rule: b.borderBlockEndStyle, color: b.borderBlockEndColor, width: parseFloat(b.width) }; });
  check('blank, forced colours: the dashed rule is still there, in the system\'s grey', f.rule === 'dashed' && f.width >= 40 && f.color !== 'rgba(0, 0, 0, 0)', JSON.stringify(f));
  await fc.close();
  // axe on the demo with the blank in it, at night in the playful register
  const ax = await h.context();
  const pa = await ax.newPage();
  await pa.goto(`${blankDemo}?register=playful&theme=dark`);
  await pa.waitForFunction(() => window.__ready && document.querySelector('sg-field-note[data-skin]'));
  await pa.waitForTimeout(400);
  const v = await h.axe(pa);
  check('axe, blank shown, playful at night: 0 violations', !v.length, v.join('; '));
  await ax.close();
  const nja = await h.axeNoJs('/packages/components/field-note/demo.html');
  check('axe without JavaScript, blank included: 0 violations', !nja.length, nja.join('; '));
}
if (BREAK && planted.length) check(`--break=${BREAK}: the planted fault was applied`, false, planted.join(' | '));

await h.done({ expectRed: !!BREAK });
