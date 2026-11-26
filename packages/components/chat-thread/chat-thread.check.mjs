// Browser checks for <sg-chat-thread>: the note on paper (paper look, rule, signature, source, grave), the channel line,
// the composer and its focus through an htmx swap, axe with and without JavaScript, that
// redaction leaves nothing behind, that every message names its speaker to
// assistive technology, and that the playful bounce respects reduced motion.
// Each probe also runs on a deliberately broken page, to show it can fail.
//
//   node packages/components/chat-thread/chat-thread.check.mjs

import { harness, settle } from '../../../tools/lib/component-check.mjs';
import { unsupportedIn } from '../../../tools/lib/engine.mjs';
import { renderThread } from './chat-thread.core.js';
import { sidewaysScroll } from '../../../tools/lib/overflow.mjs';

const h = await harness();
const { check, open, openHtml, axe, axeNoJs, done, engine } = h;
const BREAK = (process.argv.find(a => a.startsWith('--break=')) ?? '').slice(8);
const DEMO = '/packages/components/chat-thread/demo.html';

// The checks from before the note (the planted faults below run only their own clauses).
if (!BREAK) {

// ── axe: the demo shows all three registers at once ──
for (const theme of ['light', 'dark']) {
  const { ctx, page, errors } = await open(`${DEMO}?theme=${theme}`);
  await settle(page);
  const v = await axe(page);
  check(`axe, ${theme}, all three registers: 0 violations`, !v.length, v.join('; '));
  check(`${theme}: no console or page errors`, !errors.length, errors.join(' | '));
  await ctx.close();
}
{
  const v = await axeNoJs(DEMO);
  check('axe without JavaScript: 0 violations', !v.length, v.join('; '));
}

// ── redaction: the secrets go in at build time and must not come out anywhere ──
const SECRETS = ['98765 43210', '9876543210', 'Rohan', 'rohan@example.com'];
const leaks = page => page.evaluate(secrets => {
  const where = [];
  const html = document.documentElement.outerHTML;
  for (const s of secrets) {
    if (html.includes(s)) where.push(`${s} in the DOM`);
    if (document.body.innerText.includes(s)) where.push(`${s} on screen`);
  }
  return where;
}, SECRETS);
const page = body => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>t</title>
  <link rel="stylesheet" href="/packages/tokens/tokens.css"><link rel="stylesheet" href="/packages/components/chat-thread/chat-thread.css"></head>
  <body><main>${body}</main><script type="module">import '/packages/components/chat-thread/chat-thread.js';</script></body></html>`;
{
  const built = renderThread([
    { day: '2026-03-04' },
    { from: 'them', who: 'Maya', text: 'Call Rohan on +91 98765 43210 or 9876543210, or mail rohan@example.com', time: '2026-03-04T10:12' },
  ], { redact: { names: ['Rohan'] } });
  const { ctx, page: p } = await openHtml('redacted', page(built));
  await p.waitForFunction(() => customElements.get('sg-chat-thread'));
  const found = await leaks(p);
  const shown = await p.evaluate(() => [...document.querySelectorAll('.sg-redacted')].map(m => m.textContent));
  check('redaction: built with renderThread, none of the secrets are in the DOM or on screen', !found.length && shown.length === 4, `${found.join(', ') || 'none leaked'}; markers: ${shown.join(' | ')}`);
  await ctx.close();
}
{
  // broken on purpose: the number is "redacted" with CSS, so it is still in the page
  const { ctx, page: p } = await openHtml('redacted-broken', page(`<sg-chat-thread><ol aria-label="x"><li data-from="them"><p class="sg-chat-text">Call <span class="sg-redacted" style="color:transparent">+91 98765 43210</span></p></li></ol></sg-chat-thread>`));
  const warned = [];
  p.on('console', m => { if (m.type() === 'warning') warned.push(m.text()); });
  await p.reload();
  await p.waitForFunction(() => customElements.get('sg-chat-thread'));
  await p.waitForTimeout(50);
  const found = await leaks(p);
  check('control: a number hidden with CSS is caught by the same probe, and the element warns', found.length > 0 && warned.some(w => w.includes('redaction marker')), `${found.join(', ')}; warnings ${warned.length}`);
  await ctx.close();
}

// ── every message names its speaker to assistive technology ──
const speakers = p => p.evaluate(() => [...document.querySelectorAll('section:not(.notes) sg-chat-thread li[data-from]')].map(li => {
  const who = li.querySelector('.sg-chat-who');
  const cs = who && getComputedStyle(who);
  return { run: li.dataset.run || '', named: !!who && cs.display !== 'none' && cs.visibility !== 'hidden' && who.textContent.trim().length > 0, box: who ? Math.round(who.getBoundingClientRect().width) : 0 };
}));
{
  const { ctx, page: p } = await open(DEMO);
  await settle(p);
  const s = await speakers(p);
  const hidden = s.filter(x => x.run === 'continue');
  check('every message names its speaker to a screen reader, including the second of a run', s.length === 15 && s.every(x => x.named), `${s.filter(x => x.named).length}/${s.length} named`);
  check('warm and playful hide a repeated name only visually (1 px box), quiet shows it', hidden.length === 3 && hidden.filter(x => x.box <= 1).length === 2, JSON.stringify(hidden));
  await p.addStyleTag({ content: 'sg-chat-thread li[data-run="continue"] .sg-chat-who { display: none !important }' });
  const broken = await speakers(p);
  check('control: hiding the repeated name with display:none turns the probe red', broken.some(x => !x.named), `${broken.filter(x => !x.named).length} unnamed`);
  await ctx.close();
}

// ── the playful bounce: real motion when allowed, none under reduced motion ──
for (const reduced of [false, true]) {
  const { ctx, page: p } = await open(DEMO, { reduced });
  const count = await p.evaluate(async () => {
    const thread = document.querySelector('[data-register="playful"] sg-chat-thread');
    thread.scrollIntoView();
    await new Promise(r => setTimeout(r, 250));
    return thread.getAnimations({ subtree: true }).length;
  });
  if (reduced) check('playful under reduced motion: no bounce at all', count === 0, `${count} animations`);
  else check('playful: messages bounce in as they come into view (the probe sees real animations)', count >= 3, `${count} animations`);
  await ctx.close();
}

// ── replies and reactions: what assistive technology reads, and nothing overlaps ──
// Chromium's own accessibility tree (CDP), not Playwright's aria snapshot, which
// prints an image's child text even when a screen reader would not get it.
async function heard(page, sel) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  const byId = new Map(nodes.map(n => [n.nodeId, n]));
  const root = await page.locator(sel).first().evaluate(el => { el.dataset.axProbe = '1'; return el.outerHTML.length; });
  // find the DOM node's AX node by backendDOMNodeId
  const { root: doc } = await cdp.send('DOM.getDocument', { depth: -1 });
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: doc.nodeId, selector: '[data-ax-probe="1"]' });
  const { node } = await cdp.send('DOM.describeNode', { nodeId });
  await page.locator('[data-ax-probe]').evaluate(el => delete el.dataset.axProbe);
  const start = nodes.find(n => n.backendDOMNodeId === node.backendNodeId);
  const out = [];
  const walk = n => { if (!n) return; if (!n.ignored && n.name?.value && !['InlineTextBox'].includes(n.role?.value)) out.push(`${n.role?.value}: ${n.name.value}`); (n.childIds || []).forEach(id => walk(byId.get(id))); };
  walk(start);
  await cdp.detach();
  void root;
  return out;
}
// heard() reads Chromium's own accessibility tree over CDP, which only
// Chromium exposes (Playwright's aria snapshot over-reports image children
// instead, the reason this probe exists at all -- see the comment above
// heard()). Firefox and WebKit skip what depends on it rather than fail on
// a CDP session Playwright never offers them.
if (engine !== 'chromium') {
  unsupportedIn(engine, "Chromium's accessibility tree (CDP Accessibility.getFullAXTree)", 'reply-quote and reaction wording are unverified here');
} else {
  {
    const { ctx, page } = await open(DEMO);
    await settle(page);
    for (const reg of ['quiet', 'warm', 'playful']) {
      const t = await heard(page, `[data-register="${reg}"] li:has(.sg-chat-reply)`);
      const said = t.filter(x => x.startsWith('StaticText')).map(x => x.slice(12)).join(' ').replace(/\s+/g, ' ');
      check(`${reg}: the reply is a quote that says what it is and whom it quotes`, /^Studio Replying to: Maya, Aldona Organics Can we move the shoot to Friday\?/.test(said), said.slice(0, 120));
      const all = await heard(page, `[data-register="${reg}"] sg-chat-thread`);
      const hearts = all.filter(x => x === 'image: Reacted with heart').length, emoji = all.filter(x => x.startsWith('StaticText') && x.includes('❤')).length;
      check(`${reg}: the heart is read once, as words, and the emoji itself is not read`, hearts === 1 && emoji === 0, `label ${hearts}, emoji ${emoji}`);
    }
    await ctx.close();
  }
  {
    // broken on purpose: a reaction with no role and a reply with no prefix, and no element to fix them
    const { ctx, page } = await openHtml('reply-broken', `<!doctype html><html lang="en"><head><title>t</title></head><body>
      <ol aria-label="x" id="t"><li><blockquote class="sg-chat-reply"><span class="sg-chat-reply-who">Maya</span> <span>Can we move the shoot?</span></blockquote><p>Friday.</p>
      <span class="sg-chat-reaction" aria-label="Reacted with heart">❤️</span></li></ol></body></html>`);
    const t = await heard(page, '#t li');
    const said = t.filter(x => x.startsWith('StaticText')).map(x => x.slice(12)).join(' ');
    const hearts = t.filter(x => x === 'image: Reacted with heart').length, emoji = t.filter(x => x.startsWith('StaticText') && x.includes('❤')).length;
    check('control: a reply with no prefix and an unlabelled emoji fail the same probes', !/Replying to:/.test(said) && !(hearts === 1 && emoji === 0), `${said} | label ${hearts}, emoji ${emoji}`);
    await ctx.close();
  }
}
// Reactions sit on their bubble's edge: never over another message, the time or the words.
const overlaps = page => page.evaluate(() => {
  const hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  const out = [];
  for (const r of document.querySelectorAll('.sg-chat-reaction')) {
    const rr = r.getBoundingClientRect(), li = r.closest('li');
    const others = [...li.parentElement.children].filter(x => x !== li).map(x => x.getBoundingClientRect());
    const own = [...li.querySelectorAll('.sg-chat-text, .sg-chat-time, .sg-chat-reply, .sg-chat-who')].map(x => x.getBoundingClientRect());
    if (others.some(o => hit(rr, o)) || own.some(o => hit(rr, o))) out.push(`${li.closest('[data-register]').dataset.register}: ${r.getAttribute('aria-label')}`);
  }
  return out;
});
for (const width of [1280, 390]) {
  const { ctx, page } = await open(DEMO, { width, touch: width < 500 });
  await settle(page);
  const o = await overlaps(page);
  check(`at ${width} px no reaction overlaps another message, its time, its words or its reply`, !o.length, o.join('; ') || '6 reactions clear');
  if (width === 390) {
    await page.addStyleTag({ content: 'sg-chat-thread[data-skin] li:has(> .sg-chat-reaction) { margin-bottom: 0 !important } sg-chat-thread[data-skin] > ol { gap: 2px !important } sg-chat-thread li.sg-chat-day { margin: 0 !important }' });
    await page.waitForTimeout(50);
    const b = await overlaps(page);
    check('control: without the room under a reacted bubble, the same probe finds the overlap', b.length > 0, b.join('; '));
  }
  await ctx.close();
}

// ── no JavaScript: every message reads, as the quiet transcript ──
{
  const { ctx, page: p } = await open(DEMO, { js: false });
  const r = await p.evaluate(() => [...document.querySelectorAll('section:not(.notes) sg-chat-thread li')].map(li => li.getBoundingClientRect().height));
  check('without JavaScript every message and divider is on screen', r.length === 21 && r.every(h => h > 10), `${r.filter(h => h > 10).length}/${r.length}`);
  await ctx.close();
}

// ── phone width: nothing scrolls sideways ──
{
  const { ctx, page: p } = await open(DEMO, { width: 390 });
  await settle(p);
  const { scrollWidth: w } = await sidewaysScroll(p, 390);
  check('at 390 px the page does not scroll sideways', w <= 390, `${w}`);
  await ctx.close();
}

// ── delivery ticks: words for assistive technology, and read told from delivered by shape ──
// 1.1.1: the tick is CSS art, so each status is also said in words inside .sg-chat-time.
// 1.4.1: a read tick and a delivered tick differ in shape (read is a solid chip with the ticks cut
// out). Each tick's box is screenshotted and thresholded to an ink mask (a pixel is ink when it is far
// from the box's own background, whatever its hue), and the two masks are compared position by
// position: how much of the ink of either is in only one of them. A recolour alone leaves that near 0
// (it did, 0.98 of the ink in common, before the fix).
{
  const { ctx, page } = await open(`${DEMO}?theme=light`, { width: 1280 });
  await settle(page);
  const inkOf = async (section, status) => {
    const li = page.locator(`section[data-register="${section}"] li[data-status="${status}"]`).first();
    const time = li.locator('.sg-chat-time');
    await time.scrollIntoViewIfNeeded();
    // the playful bubbles bounce in as they arrive: shoot the settled frame
    await page.evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect?.getComputedTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))));
    const box = await time.boundingBox();
    const em = await time.evaluate(el => parseFloat(getComputedStyle(el).fontSize));
    const clip = { x: Math.floor(box.x + box.width - em * 1.6), y: Math.floor(box.y), width: Math.ceil(em * 1.6), height: Math.ceil(box.height) };
    const png = await page.screenshot({ clip, path: process.env.SG_DEBUG_SHOTS ? `${process.env.SG_DEBUG_SHOTS}/tick-${section}-${status}.png` : undefined });
    return page.evaluate(async b64 => {
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = `data:image/png;base64,${b64}`; });
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      const bg = [d[0], d[1], d[2]];
      const mask = [];
      for (let i = 0; i < d.length; i += 4) mask.push(Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 90 ? 1 : 0);
      return mask;
    }, png.toString('base64'));
  };
  for (const reg of ['quiet', 'warm', 'playful']) {
    const said = {};
    for (const status of ['delivered', 'read']) {
      const li = page.locator(`section[data-register="${reg}"] li[data-status="${status}"]`).first();
      said[status] = (await li.ariaSnapshot()).includes(status === 'read' ? 'Read' : 'Delivered');
    }
    check(`${reg}: a delivered and a read message each say so in words to assistive technology`, said.delivered && said.read, JSON.stringify(said));
    const [d, r] = [await inkOf(reg, 'delivered'), await inkOf(reg, 'read')];
    const n = Math.min(d.length, r.length);
    let only = 0, either = 0;
    for (let i = 0; i < n; i++) { if (d[i] || r[i]) either++; if (d[i] !== r[i]) only++; }
    const apart = only / Math.max(either, 1);
    check(`${reg}: a read tick differs from a delivered tick in shape, not colour alone`, apart >= 0.5, `${only} of ${either} ink pixels are in only one of the two (${apart.toFixed(2)})`);
  }
  await ctx.close();
}

}

// ════════════════════════════════════════════════════════════════════════════════════════════
// The note, the channel line and the composer (GOAL-WRIGHT-PIECES, rung 2, S1).
//
//   node packages/components/chat-thread/chat-thread.check.mjs --break=radius|grave|source|signature|channel|channel-core|contrast|target|focus|forced
//   (a planted fault, served in place of the real file; the named clauses must go red)
// ════════════════════════════════════════════════════════════════════════════════════════════

const CSS = 'chat-thread.css', JS = 'chat-thread.js', CORE = 'chat-thread.core.js', HTMX = 'htmx.client.js';
void CSS; void JS; void CORE; void HTMX;
/** Every planted fault is a literal needle in one served file; the mutant guard reads this table. */
const BREAKS = {
  radius: ['chat-thread.css', 'border-radius: 0; box-shadow: none; }', 'border-radius: 14px; box-shadow: 0 2px 0 #000; }'],
  grave: ['chat-thread.css', '--sg-note-rule: var(--sg-text); border-inline-start-width: 4px; }', '--sg-note-rule: var(--sg-rule-strong); }'],
  source: ['chat-thread.css', 'border-top: var(--sg-note-source-rule, var(--sg-hairline)) solid var(--sg-rule);', 'border-top: 0 solid var(--sg-rule);'],
  signature: ['chat-thread.css', '  margin-inline-start: auto;\n  text-align: end;', '  margin-inline-start: 0;\n  text-align: end;'],
  channel: ['chat-thread.js', 'if (!lines[i] || !channel) { line?.remove(); return; }', 'if (!channel) { line?.remove(); return; }'],
  'channel-core': ['chat-thread.core.js', 'if (!key || key === prev) return false;', 'if (!key) return false;'],
  contrast: ['chat-thread.css', '  color: color-mix(in srgb, var(--sg-text-faint) 70%, var(--sg-text));\n  overflow-wrap: anywhere;', '  color: var(--sg-pencil);\n  overflow-wrap: anywhere;'],
  target: ['chat-thread.css', '--sg-chat-target: 48px;', '--sg-chat-target: 24px;'],
  focus: ['htmx.client.js', 'target.focus({ preventScroll: true });', ''],
  forced: ['chat-thread.css', '  sg-chat-thread li[variant="note"],\n  sg-chat-thread[data-skin] li[variant="note"] { border: 1px solid CanvasText;', '  sg-chat-thread li[variant="note"] { border: 1px solid CanvasText;'],
};
if (BREAK && !BREAKS[BREAK]) { console.error(`unknown --break=${BREAK}`); process.exit(2); }
const tagged = s => (BREAK ? `[--break=${BREAK}] ${s}` : s);

/** A page, optionally with the planted fault served in place of the real file. */
async function openPage(target, { width = 1100, height = 900, js = true, reduced = false, touch = false, forced = false, html = null, name = 'p', errors = [] } = {}) {
  const ctx = await h.context({ viewport: { width, height }, javaScriptEnabled: js, reducedMotion: reduced ? 'reduce' : 'no-preference', forcedColors: forced ? 'active' : 'none', hasTouch: touch, isMobile: touch });
  if (BREAK) {
    const [file, needle, repl] = BREAKS[BREAK];
    await ctx.route(`**/${file}`, async r => {
      const res = await r.fetch(), text = await res.text();
      if (!text.includes(needle)) { errors.push(`--break=${BREAK}: needle not found in ${file}`); return r.fulfill({ response: res, body: text }); }
      r.fulfill({ response: res, body: text.split(needle).join(repl) });
    });
  }
  if (html != null) await ctx.route(`**/__check/${name}.html`, r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${h.server.url}${html != null ? `/__check/${name}.html` : target}`);
  if (js) await page.waitForFunction(() => window.__ready !== false, null, { timeout: 10000 }).catch(() => errors.push('never ready'));
  return { ctx, page, errors };
}
const shell = (body, extra = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>t</title>
  <link rel="stylesheet" href="/packages/tokens/fonts.css"><link rel="stylesheet" href="/packages/tokens/tokens.css"><link rel="stylesheet" href="/packages/components/chat-thread/chat-thread.css">
  <style>body{margin:0;background:var(--sg-surface);color:var(--sg-text);font:var(--sg-step-0)/var(--sg-leading-body) var(--sg-font-body)} main{max-width:48rem;margin:0 auto;padding:16px}</style></head>
  <body data-register="quiet"><main>${body}</main>${extra}</body></html>`;
const NOTES = `section.notes`;
const kids = (page, reg) => page.evaluate(reg => {
  const q = s => document.querySelector(`section.notes[data-register="${reg}"] ${s}`);
  const rect = el => { const r = el.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
  const notes = [...document.querySelectorAll(`section.notes[data-register="${reg}"] li[variant="note"]`)];
  return notes.map(li => {
    const cs = getComputedStyle(li), box = rect(li);
    const text = rect(li.querySelector('.sg-chat-text')), sig = li.querySelector('.sg-chat-signed'), src = li.querySelector('[slot="source"]');
    const ssig = sig && rect(sig), ssrc = src && rect(src), time = li.querySelector('.sg-chat-time');
    const pad = parseFloat(cs.paddingRight), bw = parseFloat(cs.borderRightWidth);
    return {
      grave: li.hasAttribute('grave'),
      radius: ['TopLeft', 'TopRight', 'BottomLeft', 'BottomRight'].map(k => cs[`border${k}Radius`]).join(' '),
      shadow: cs.boxShadow,
      rule: parseFloat(cs.borderInlineStartWidth), ruleColour: cs.borderInlineStartColor,
      ruled: getComputedStyle(li.querySelector('.sg-chat-text')).backgroundImage,
      dot: sig ? getComputedStyle(sig, '::before').content : null,
      sig: sig ? { right: box.r - bw - pad - ssig.r, below: ssig.t - text.b, belowSource: src ? ssig.t - ssrc.b : null, text: sig.textContent } : null,
      src: src ? { top: parseFloat(getComputedStyle(src).borderTopWidth), under: ssrc.t - text.b, text: src.textContent.trim() } : null,
      timeLeft: time ? rect(time).l - box.l : null,
      box,
    };
  });
}, reg);

// ── the note on paper, in every register ──
for (const reg of ['quiet', 'warm', 'playful']) {
  const { ctx, page, errors } = await openPage(`${DEMO}?theme=light`);
  await settle(page);
  await page.waitForTimeout(300);
  const n = await kids(page, reg);
  const [plain, grave] = [n.find(x => !x.grave), n.find(x => x.grave)];
  check(tagged(`${reg}: a note is paper: no radius on any corner, no shadow`), n.length === 3 && n.every(x => x.radius.split(' ').every(r => parseFloat(r) === 0) && x.shadow === 'none'), n.map(x => `${x.radius} / ${x.shadow}`).join(' | '));
  check(tagged(`${reg}: a note has a rule down its left edge, at least 3 px, in a colour that is not the paper's`), n.every(x => x.rule >= 3), n.map(x => `${x.rule}px ${x.ruleColour}`).join(' | '));
  check(tagged(`${reg}: the signature is real text at the foot, flush to the right edge of the note's padding, beneath the words and the source`), n.every(x => x.sig && Math.abs(x.sig.right) <= 1.5 && x.sig.below > 0 && x.sig.belowSource > 0 && x.sig.text === 'Front desk (AI)'), n.map(x => `right gap ${x.sig?.right.toFixed(1)}px, ${x.sig?.below.toFixed(0)}px under the words, ${x.sig?.belowSource.toFixed(0)}px under the source`).join(' | '));
  check(tagged(`${reg}: the source sits beneath a 1 px hairline, under the words`), n.every(x => x.src && x.src.top >= 1 && x.src.under > 0), n.map(x => `${x.src?.top}px rule, ${x.src?.under.toFixed(0)}px under the words`).join(' | '));
  const lumOf = cs => page.evaluate(cs => cs.map(c => { const k = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); k.fillStyle = c; k.fillRect(0, 0, 1, 1); const d = k.getImageData(0, 0, 1, 1).data; const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(d[0]) + 0.7152 * f(d[1]) + 0.0722 * f(d[2]); }), cs);
  const paper = await page.evaluate(reg => getComputedStyle(document.querySelector(`section.notes[data-register="${reg}"] li[variant="note"]`)).backgroundColor, reg);
  const [lp, lg, ln] = await lumOf([paper, grave.ruleColour, plain.ruleColour]);
  const away = c => Math.abs((c === grave.ruleColour ? lg : ln) - lp);
  check(tagged(`${reg}: a grave note's rule is darker (further from the paper) and wider than another note's, and it has no ruled lines and no dot`), away(grave.ruleColour) > away(plain.ruleColour) && grave.rule > plain.rule && grave.ruled === 'none' && [null, 'none', 'normal'].includes(grave.dot), `grave ${grave.rule}px ${grave.ruleColour} (distance ${away(grave.ruleColour).toFixed(2)}), plain ${plain.rule}px ${plain.ruleColour} (${away(plain.ruleColour).toFixed(2)}); ruled ${grave.ruled}; dot ${grave.dot}`);
  if (reg !== 'quiet') check(tagged(`${reg}: an ordinary note has ruled lines under its words and a grave one has none`), plain.ruled !== 'none' && grave.ruled === 'none', `${plain.ruled.slice(0, 40)} | ${grave.ruled}`);
  else check(tagged('quiet: the note is plain paper: no ruled lines, no dot'), n.every(x => x.ruled === 'none'), n.map(x => x.ruled).join(' | '));
  check(`${reg}: the demo ran with no console or page errors`, !errors.length, errors.join(' | '));
  await ctx.close();
}
{
  // the other party keeps plain bubbles: no rule, no signature, a bubble's own look (warm: an inked outline; playful: a radius)
  const { ctx, page } = await openPage(`${DEMO}?theme=light`);
  await settle(page);
  for (const reg of ['quiet', 'warm', 'playful']) {
    const r = await page.evaluate(reg => [...document.querySelectorAll(`section.notes[data-register="${reg}"] li[data-from="me"]`)].map(li => { const cs = getComputedStyle(li); return { note: li.hasAttribute('variant'), rule: parseFloat(cs.borderInlineStartWidth), sig: !!li.querySelector('.sg-chat-signed'), ink: !!li.querySelector('.sg-chat-ink'), radius: parseFloat(cs.borderTopLeftRadius) }; }), reg);
    check(tagged(`${reg}: the other party's messages stay plain: no note, no rule, no signature${reg === 'warm' ? ', an inked bubble' : reg === 'playful' ? ', a rounded bubble' : ''}`), r.length === 3 && r.every(x => !x.note && x.rule <= 1 && !x.sig && (reg === 'warm' ? x.ink : reg === 'playful' ? x.radius > 4 : true)), JSON.stringify(r[0]));
  }
  // paper does not move: no animation on a note, even in playful at full motion
  const count = await page.evaluate(async () => {
    const t = document.querySelector('section.notes[data-register="playful"] sg-chat-thread');
    t.scrollIntoView(); await new Promise(r => setTimeout(r, 400));
    return { notes: [...t.querySelectorAll('li[variant="note"]')].reduce((n, li) => n + li.getAnimations({ subtree: true }).length, 0), bubbles: [...t.querySelectorAll('li:not([variant])')].reduce((n, li) => n + li.getAnimations().length, 0) };
  });
  check(tagged('playful at full motion: the bubbles bounce in, the notes (paper) never move'), count.notes === 0 && count.bubbles >= 1, JSON.stringify(count));
  await ctx.close();
}

// ── the day separator: a date between two rules ──
{
  const { ctx, page } = await openPage(`${DEMO}?theme=light`);
  await settle(page);
  const d = await page.evaluate(() => [...document.querySelectorAll('section.notes sg-chat-thread li.sg-chat-day')].map(li => {
    const a = getComputedStyle(li, '::before'), b = getComputedStyle(li, '::after'), t = li.querySelector('time').getBoundingClientRect(), box = li.getBoundingClientRect();
    return { left: parseFloat(a.borderTopWidth), right: parseFloat(b.borderTopWidth), room: box.width - t.width, contentL: a.content, contentR: b.content };
  }));
  check(tagged('a day separator is a date with a rule on each side, and room for both to show'), d.length === 6 && d.every(x => x.left >= 1 && x.right >= 1 && x.contentL !== 'none' && x.room > 80), `${d.length} separators, rule ${d[0]?.left}px and ${d[0]?.right}px, ${Math.round(d[0]?.room)} px of room`);
  await ctx.close();
}

// ── the channel line: shown only where the channel changes ──
const chan = page => page.evaluate(() => [...document.querySelectorAll('#t > ol > li')].map(li => (li.querySelector(':scope > .sg-chat-channel')?.textContent ?? '') + '|' + (li.getAttribute('channel') ?? '')));
{
  const { ctx, page } = await openPage(`${DEMO}?theme=light`);
  await settle(page);
  for (const reg of ['quiet', 'warm', 'playful']) {
    const lines = await page.evaluate(reg => [...document.querySelectorAll(`section.notes[data-register="${reg}"] sg-chat-thread li:not(.sg-chat-day)`)].map(li => li.querySelector(':scope > .sg-chat-channel')?.textContent ?? ''), reg);
    check(tagged(`${reg}: the demo names the channel at the first message and again only at each change (built page)`), JSON.stringify(lines) === JSON.stringify(['Via WhatsApp', '', 'Via the app', '', 'Via WhatsApp', '']), JSON.stringify(lines));
  }
  await ctx.close();
}
{
  // authored markup, no lines in it: the element decides, and decides again when a server appends
  const li = (from, channel, text) => `<li data-from="${from}"${channel ? ` channel="${channel}"` : ''}><span class="sg-chat-who">${from === 'me' ? 'Guest' : 'Desk'}</span> <p class="sg-chat-text">${text}</p></li>`;
  const body = `<sg-chat-thread id="t"><ol aria-label="x">${li('me', 'WhatsApp', 'a')}${li('them', 'WhatsApp', 'b')}${li('me', 'the app', 'c')}${li('them', 'the app', 'd')}${li('me', 'WhatsApp', 'e')}${li('them', '', 'f')}</ol></sg-chat-thread>`;
  const { ctx, page } = await openPage(null, { html: shell(body, `<script type="module">import '/packages/components/chat-thread/chat-thread.js';</script>`), name: 'channel' });
  await page.waitForFunction(() => document.querySelector('#t')?.dataset.skin);
  const first = await chan(page);
  check(tagged('the element writes the channel line on the first message and at each change, and nowhere else'), JSON.stringify(first.map(x => x.split('|')[0])) === JSON.stringify(['Via WhatsApp', '', 'Via the app', '', 'Via WhatsApp', '']), JSON.stringify(first));
  await page.evaluate(() => {
    const ol = document.querySelector('#t > ol'), mk = (c, t) => { const li = document.createElement('li'); li.dataset.from = 'me'; if (c) li.setAttribute('channel', c); li.innerHTML = `<span class="sg-chat-who">Guest</span> <p class="sg-chat-text">${t}</p>`; return li; };
    ol.append(mk('WhatsApp', 'g'), mk('the app', 'h'), mk('The App', 'i'));
  });
  await page.waitForFunction(() => document.querySelectorAll('#t > ol > li').length === 9);
  await page.waitForTimeout(60);
  const more = await chan(page);
  check(tagged('a server appending messages: the same channel adds no line, a new one adds one, a change of case or spacing is not a change'), JSON.stringify(more.slice(6).map(x => x.split('|')[0])) === JSON.stringify(['', 'Via the app', '']), JSON.stringify(more.slice(6)));
  await page.evaluate(() => { document.querySelector('#t > ol > li:nth-child(3)').setAttribute('channel', 'WhatsApp'); document.querySelector('#t > ol').append(document.createElement('li')); document.querySelector('#t > ol').lastChild.remove(); });
  await page.waitForTimeout(80);
  const moved = await chan(page);
  check(tagged('the line follows the data: a message moved onto the channel before it loses its line'), moved[2].startsWith('|'), moved[2]);
  await ctx.close();
}

// ── the composer: three ways in ──
const composer = page => page.evaluate(() => {
  const f = document.querySelector('section.notes[data-register="quiet"] .sg-chat-composer');
  const input = f.querySelector('input[type="text"]'), send = f.querySelector('button[type="submit"]'), ways = [...f.querySelectorAll('.sg-chat-way')];
  const box = el => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; };
  return { label: f.getAttribute('aria-label'), name: input.labels[0]?.textContent, input: box(input), send: box(send), ways: ways.map(w => ({ ...box(w), accept: w.querySelector('input').accept, capture: w.querySelector('input').hasAttribute('capture'), text: w.textContent.trim() })), enctype: f.enctype, method: f.method };
});
for (const width of [1100, 390]) {
  const { ctx, page } = await openPage(`${DEMO}?theme=light`, { width, touch: width < 500 });
  await settle(page);
  const c = await composer(page);
  check(tagged(`at ${width} px the composer offers three ways in, each a native control with a name: type (and send), a photo, a voice note`), c.name === 'Write a message' && c.ways.length === 2 && c.ways[0].accept === 'image/*' && c.ways[1].accept === 'audio/*' && c.ways[0].text === 'Add a photo' && c.ways[1].text === 'Add a voice note' && c.enctype === 'multipart/form-data', JSON.stringify({ name: c.name, ways: c.ways.map(w => `${w.text}:${w.accept}`), enctype: c.enctype }));
  check(tagged(`at ${width} px every part of the composer is at least 48 px tall and wide enough to press`), [c.input, c.send, ...c.ways].every(b => b.h >= 48 && b.w >= 48), JSON.stringify({ input: c.input, send: c.send, ways: c.ways.map(w => `${w.w}x${w.h}`) }));
  const { scrollWidth } = await sidewaysScroll(page, width);
  check(`at ${width} px the page with notes and the composer does not scroll sideways`, scrollWidth <= width, `${scrollWidth}`);
  if (width === 390) {
    const fit = await page.evaluate(() => [...document.querySelectorAll('section.notes sg-chat-thread')].map(t => { const r = t.getBoundingClientRect(); return [...t.querySelectorAll('li[variant="note"], .sg-chat-composer, .sg-chat-way, input[type="text"], button')].every(e => e.getBoundingClientRect().right <= r.right + 0.5); }));
    check(tagged('at 390 px every note and every part of the composer stays inside its thread'), fit.length === 3 && fit.every(Boolean), JSON.stringify(fit));
  }
  await ctx.close();
}
{
  // the keyboard reaches all four controls in order, and each shows a focus ring
  const { ctx, page } = await openPage(`${DEMO}?theme=light`);
  await settle(page);
  await page.focus('#say-quiet');
  await page.evaluate(() => document.activeElement.blur());
  await page.evaluate(() => document.querySelector('#say-quiet').focus());
  const order = [await page.evaluate(() => document.activeElement.id)];
  const ring = [];
  const readRing = () => page.evaluate(() => { const a = document.activeElement, host = a.closest('.sg-chat-way') ?? a, cs = getComputedStyle(host); return { who: a.id || a.name || a.localName, style: cs.outlineStyle, width: parseFloat(cs.outlineWidth), visible: a.matches(':focus-visible') }; });
  ring.push(await readRing());
  for (let i = 0; i < 3; i++) { await page.keyboard.press('Tab'); order.push(await page.evaluate(() => document.activeElement.name || document.activeElement.localName)); ring.push(await readRing()); }
  check(tagged('the keyboard walks the composer in order: the text, Send, Add a photo, Add a voice note'), JSON.stringify(order) === JSON.stringify(['say-quiet', 'button', 'photo', 'voice']), JSON.stringify(order));
  check(tagged('each of the four shows a focus ring when the keyboard is on it'), ring.every(r => r.visible && r.style !== 'none' && r.width >= 2), JSON.stringify(ring));
  await ctx.close();
}
{
  // choosing a file says which one, in the way's own label
  const { ctx, page } = await openPage(`${DEMO}?theme=light`);
  await settle(page);
  await page.setInputFiles('section.notes[data-register="quiet"] input[name="photo"]', { name: 'receipt.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('x') });
  const t = await page.evaluate(() => { const w = document.querySelector('section.notes[data-register="quiet"] input[name="photo"]').closest('.sg-chat-way'); return { file: w.querySelector('.sg-chat-way-file')?.textContent, chosen: w.hasAttribute('data-chosen'), name: w.textContent.trim() }; });
  check(tagged('a chosen photo shows its file name inside its own label'), t.file === 'receipt.jpg' && t.chosen && t.name.includes('Add a photo') && t.name.includes('receipt.jpg'), JSON.stringify(t));
  await page.setInputFiles('section.notes[data-register="quiet"] input[name="photo"]', []);
  const gone = await page.evaluate(() => !document.querySelector('section.notes[data-register="quiet"] .sg-chat-way-file'));
  check(tagged('clearing the choice takes the name away'), gone);
  await ctx.close();
}

// ── focus through an @susegad/htmx swap ──
{
  const { renderThread } = await import('./chat-thread.core.js');
  const base = [
    { day: '2026-11-09' },
    { from: 'me', who: 'Guest', text: 'Please hold it for us.', time: '2026-11-09T12:40', channel: 'WhatsApp' },
    { from: 'them', who: 'Front desk', variant: 'note', text: 'The room is held for 12 to 16 November.', source: 'Booking sheet', signed: 'Front desk (AI)', time: '2026-11-09T12:41', channel: 'WhatsApp' },
  ];
  const more = [...base, { from: 'them', who: 'Front desk', variant: 'note', text: 'A second note has arrived while you were typing.', signed: 'Front desk (AI)', time: '2026-11-09T12:44', channel: 'the app' }];
  const build = (items, host = '') => renderThread(items, { label: 'Conversation with the front desk', composer: { id: 'say', action: '/say' } }).replace('<sg-chat-thread', `<sg-chat-thread${host}`);
  const li = '<li data-from="them" variant="note" signed="Front desk (AI)"><span class="sg-chat-who">Front desk</span> <p class="sg-chat-text">Appended by the server.</p> <span class="sg-chat-signed">Front desk (AI)</span></li>';
  const page0 = `<div id="app">${build(base)}</div>`;
  const script = `<script>window.__ready = false;</script><script src="/packages/htmx/vendor/htmx.min.js"></script><script type="module">
    import { install } from '/packages/htmx/htmx.client.js';
    const realFetch = window.fetch.bind(window);
    const replies = ${JSON.stringify({ '/next': build(more), '/reset': build(more, ' data-sg-morph="reset"'), '/append': li })};
    window.fetch = async (input, init = {}) => { const u = new URL(typeof input === 'string' ? input : input.url, location.href); return u.pathname in replies ? new Response(replies[u.pathname], { status: 200, headers: { 'content-type': 'text/html' } }) : realFetch(input, init); };
    const manifest = await realFetch('/custom-elements.json').then(r => (r.ok ? r.json() : undefined), () => undefined);
    install(window.htmx, { manifest });
    await import('/packages/components/chat-thread/chat-thread.js');
    await customElements.whenDefined('sg-chat-thread');
    window.__d = []; document.addEventListener('sg-htmx-decision', e => window.__d.push(e.detail.action));
    window.__ready = true;
  </script>`;
  const open1 = () => openPage(null, { html: shell(page0, script), name: 'swap', width: 800 });
  const place = (p, at = [2, 4]) => p.evaluate(([a, b]) => { const i = document.querySelector('#say'); i.focus(); i.value = 'two rooms'; i.setSelectionRange(a, b); return i.id; }, at);
  const state = p => p.evaluate(() => { const a = document.activeElement, i = document.querySelector('#say'); return { focus: a?.id || a?.localName, value: i?.value, caret: i ? [i.selectionStart, i.selectionEnd] : null, notes: document.querySelectorAll('sg-chat-thread li[variant="note"]').length, upgraded: !!document.querySelector('sg-chat-thread')?.dataset.skin, lines: [...document.querySelectorAll('sg-chat-thread .sg-chat-channel')].map(x => x.textContent), decisions: window.__d.join() }; });
  await (async () => {
    // (a) the whole thread comes back with a new note: the person is still in the composer, with their words and their caret
    const { ctx, page, errors } = await open1();
    await place(page);
    await page.evaluate(async () => { await htmx.ajax('GET', '/next', { target: '#app', swap: 'innerMorph' }); await new Promise(r => setTimeout(r, 200)); });
    const s = await state(page);
    check(tagged('a swap that brings a new note keeps focus in the composer, the words typed and the caret where it was (2 to 4)'), s.focus === 'say' && s.value === 'two rooms' && s.caret.join() === '2,4' && s.notes === 2, JSON.stringify(s));
    check(tagged('the swap did bring the new note and the thread is still a working piece (skin on, one channel line more)'), s.upgraded && s.lines.join() === 'Via WhatsApp,Via the app', JSON.stringify({ upgraded: s.upgraded, lines: s.lines, decisions: s.decisions }));
    await page.keyboard.type('X');
    const typed = await state(page);
    check(tagged('and typing carries on from the caret, replacing what was selected'), typed.value === 'twXrooms', typed.value);
    check('the swap ran with no console or page errors', !errors.length, errors.join(' | '));
    await ctx.close();
  })();
  await (async () => {
    // (b) the server appends to the list only: the composer is not touched at all
    const { ctx, page } = await open1();
    await place(page, [1, 3]);
    await page.evaluate(() => { document.querySelector('#say').__same = true; });
    await page.evaluate(async () => { await htmx.ajax('GET', '/append', { target: 'sg-chat-thread > ol', swap: 'beforeend' }); await new Promise(r => setTimeout(r, 150)); });
    const s = await state(page);
    const same = await page.evaluate(() => document.querySelector('#say').__same === true);
    check(tagged('a message appended to the list leaves the very same input, still focused, caret at 1 to 3, and the new note is a note'), same && s.focus === 'say' && s.caret.join() === '1,3' && s.notes === 2, JSON.stringify({ same, ...s }));
    await ctx.close();
  })();
  await (async () => {
    // control: when the server asks for a reset, the place is discarded, so the probe above can fail
    const { ctx, page } = await open1();
    await place(page);
    await page.evaluate(async () => { await htmx.ajax('GET', '/reset', { target: '#app', swap: 'innerMorph' }); await new Promise(r => setTimeout(r, 200)); });
    const s = await state(page);
    check('control: a server that asks for data-sg-morph="reset" loses the place and the typed words, and the same probe sees it', !(s.focus === 'say' && s.value === 'two rooms'), JSON.stringify(s));
    await ctx.close();
  })();
}

// ── AA on paper and on dark: every ink the note and the composer use, in every register ──
const inks = () => {
  const px = c => { const k = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); k.clearRect(0, 0, 1, 1); k.fillStyle = c; k.fillRect(0, 0, 1, 1); const [r, g, b, a] = k.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const over = (top, under) => top.slice(0, 3).map((v, i) => v * top[3] + under[i] * (1 - top[3]));
  const ground = el => {
    // a warm bubble is drawn by its inked outline: its fill is the ground
    const fill = el.closest('li')?.querySelector(':scope > .sg-chat-ink path');
    if (fill && !el.closest('li[variant="note"]')) return px(getComputedStyle(fill).fill).slice(0, 3);
    const layers = []; let n = el;
    while (n && n.nodeType === 1) { const c = px(getComputedStyle(n).backgroundColor); if (c[3] > 0) layers.push(c); if (c[3] === 1) break; n = n.parentElement; }
    let base = [255, 255, 255]; for (const l of layers.reverse()) base = over(l, base); return base;
  };
  const out = [];
  const probe = document.createElement('span'); document.body.append(probe);
  for (const section of document.querySelectorAll('section.notes')) {
    const reg = section.dataset.register;
    const consider = (el, what) => {
      const bg = ground(el), cs = getComputedStyle(el), ink = over(px(cs.color), bg);
      let worst = ratio(ink, bg);
      // the ruled lines are under the words: read the line over the paper too
      const li = el.closest('li[variant="note"]');
      if (li && el.matches('.sg-chat-text') && cs.backgroundImage !== 'none') {
        probe.style.cssText = 'background-color: var(--sg-note-line)'; li.append(probe);
        const line = over(px(getComputedStyle(probe).backgroundColor), bg); probe.remove();
        worst = Math.min(worst, ratio(over(px(cs.color), line), line));
      }
      out.push({ reg, what, ratio: +worst.toFixed(2) });
    };
    for (const li of section.querySelectorAll('li[variant="note"]')) for (const [sel, what] of [['.sg-chat-text', 'words'], ['.sg-chat-who', 'name'], ['.sg-chat-time', 'time'], ['[slot="source"]', 'source'], ['.sg-chat-signed', 'signature'], ['.sg-chat-channel', 'channel']]) { const e = li.querySelector(`:scope > ${sel}`); if (e) consider(e, `note ${what}`); }
    for (const e of section.querySelectorAll('li:not([variant]) > .sg-chat-channel')) consider(e, `bubble channel (${e.closest('li').dataset.from})`);
    const f = section.querySelector('.sg-chat-composer');
    const input = f.querySelector('input[type="text"]');
    const ph = getComputedStyle(input, '::placeholder'), bg = ground(input);
    out.push({ reg, what: 'placeholder', ratio: +ratio(over(px(ph.color), bg), bg).toFixed(2) });
    consider(input, 'typed text');
    for (const b of f.querySelectorAll('button, .sg-chat-way')) consider(b, `control "${b.textContent.trim()}"`);
    // the edges of the controls are 3:1 against what is behind them (1.4.11)
    for (const b of f.querySelectorAll('input[type="text"], button, .sg-chat-way')) {
      const cs = getComputedStyle(b), edge = px(cs.borderTopColor), bgb = ground(b.parentElement);
      out.push({ reg, what: `edge of "${b.textContent.trim() || 'the text box'}"`, ratio: +ratio(over(edge, bgb), bgb).toFixed(2), need: 3 });
    }
  }
  probe.remove();
  return out;
};
for (const theme of ['light', 'dark']) {
  const { ctx, page } = await openPage(`${DEMO}?theme=${theme}`);
  await settle(page);
  await page.waitForTimeout(500); // the playful bubbles finish bouncing before their colours are read
  const r = await page.evaluate(inks);
  const bad = r.filter(x => x.ratio < (x.need ?? 4.5));
  check(tagged(`AA on ${theme === 'light' ? 'paper' : 'dark'}: every ink of the notes, the channel lines and the composer reads at 4.5:1 (edges 3:1), in all three registers`), r.length > 60 && !bad.length, bad.length ? bad.map(x => `${x.reg} ${x.what} ${x.ratio}`).join('; ') : `${r.length} inks, lowest text ${Math.min(...r.filter(x => !x.need).map(x => x.ratio))}, lowest edge ${Math.min(...r.filter(x => x.need).map(x => x.ratio))}`);
  await ctx.close();
}

// ── text at 200% and the WCAG text-spacing values: nothing clipped, nothing sideways ──
for (const [name, css, width] of [
  ['200% text at 320 px', ':root { font-size: 200% !important }', 320],
  ['the WCAG text-spacing values at 390 px', 'sg-chat-thread, sg-chat-thread * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important } sg-chat-thread p { margin-bottom: 2em !important }', 390],
]) {
  const { ctx, page } = await openPage(`${DEMO}?theme=light`, { width, touch: true });
  await settle(page);
  await page.addStyleTag({ content: css });
  await page.waitForTimeout(150);
  const { scrollWidth } = await sidewaysScroll(page, width);
  const clipped = await page.evaluate(() => [...document.querySelectorAll('section.notes li[variant="note"] *, section.notes .sg-chat-composer *')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' && !e.closest('svg') && e.localName !== 'input' && !e.matches('.sg-chat-sr')).map(e => e.className || e.localName));
  const out = await page.evaluate(() => [...document.querySelectorAll('section.notes sg-chat-thread')].every(t => { const r = t.getBoundingClientRect(); return [...t.querySelectorAll('li[variant="note"], .sg-chat-composer, .sg-chat-way, input[type="text"], button')].every(e => e.getBoundingClientRect().right <= r.right + 0.5); }));
  check(tagged(`${name}: the notes and the composer do not scroll sideways, clip their words or leave their thread`), scrollWidth <= width && !clipped.length && out, `scrollWidth ${scrollWidth}; clipped: ${clipped.join(', ') || 'none'}; inside: ${out}`);
  await ctx.close();
}

// ── forced colours: an ordinary warm or playful note keeps its 4 px start rule, as quiet does ──
for (const register of ['quiet', 'warm', 'playful']) {
  const { ctx, page } = await openPage(`${DEMO}?theme=light`, { forced: true });
  const w = await page.evaluate(r => { const li = document.querySelector(`section.notes[data-register="${r}"] li[variant="note"]:not([grave])`), cs = getComputedStyle(li); return { start: parseFloat(cs.borderInlineStartWidth), top: parseFloat(cs.borderTopWidth), style: cs.borderInlineStartStyle }; }, register);
  check(tagged(`${register}, forced colours: a note keeps a 4 px start rule inside a 1 px box line`), w.start === 4 && w.top === 1 && w.style === 'solid', JSON.stringify(w));
  await ctx.close();
}

// ── no JavaScript: the notes read as notes and the form is a form ──
{
  const { ctx, page } = await openPage(`${DEMO}?theme=light`, { js: false });
  const n = await page.evaluate(() => { const li = document.querySelector('section.notes[data-register="quiet"] li[variant="note"]'), cs = getComputedStyle(li), sig = li.querySelector('.sg-chat-signed').getBoundingClientRect(), f = document.querySelector('section.notes[data-register="quiet"] .sg-chat-composer'); return { rule: parseFloat(cs.borderInlineStartWidth), radius: cs.borderTopLeftRadius, sig: sig.height > 8 && sig.width > 20, source: li.querySelector('[slot="source"]').getBoundingClientRect().height > 8, via: document.querySelectorAll('section.notes[data-register="quiet"] .sg-chat-channel').length, input: f.querySelector('input[type="text"]').getBoundingClientRect().height, buttons: [...f.querySelectorAll('button, .sg-chat-way')].map(b => Math.round(b.getBoundingClientRect().height)) }; });
  check(tagged('with JavaScript off the note is still paper with a rule, its source and signature are on screen, the channel lines are there, and the composer is a form of 48 px controls'), n.rule >= 3 && n.radius === '0px' && n.sig && n.source && n.via === 3 && n.input >= 48 && n.buttons.every(b => b >= 48), JSON.stringify(n));
  await ctx.close();
}

await done({ expectRed: !!BREAK });
