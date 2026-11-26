// Browser checks for the server-brief recipe: a page a server draws and htmx 4 keeps current, through the rung-1 adapter.
//
//   node packages/recipes/server-brief/recipe.check.mjs [--shots]
//   node packages/recipes/server-brief/recipe.check.mjs --break=<mode>   a deliberately broken page; reds are the point
//       modes: adapter-off | no-strip | no-focus | no-new-card | unescaped | invents-progress | no-sync
//
// The headline: one answer updates the card, the strip and a confirmation; a stream moves its bar only when an event
// arrives; two quick presses of Check for changes make one stream; and the card a person opened stays open, with focus
// where it was, through all of it.

import fs from 'node:fs';
import { harness } from '../../../tools/lib/component-check.mjs';
import { stable } from '../../../tools/lib/wait.mjs';

const BREAK = process.argv.find(a => a.startsWith('--break='))?.slice('--break='.length) ?? '';
const shots = process.argv.includes('--shots');
if (shots) fs.mkdirSync('.shots/server-brief', { recursive: true });

// Planted faults. Each needle is a literal that occurs once in its file (tools/lib/mutants.test.mjs reads them).
const BREAKS = {
  'no-strip': [/handler\.js$/, s => s.replace("partial({ target: '#stats', swap: 'outerMorph' }, renderStats(state)),", '')],
  'no-focus': [/handler\.js$/, s => s.replace("${focus ? raw(' tabindex=\"-1\" autofocus') : ''}", '')],
  'no-new-card': [/handler\.js$/, s => s.replace("added ? partial({ target: '#cards', swap: 'innerMorph' }, renderCards(state, { base })) : '',", "'',")],
  unescaped: [/handler\.js$/, s => s.replace('>${item.title}</h3>', '>${raw(item.title)}</h3>')],
  'no-sync': [/handler\.js$/, s => s.replace(' hx-sync="this:drop"', '')],
  'invents-progress': [/demo\.js$/, s => s.replace("window.__release = () => release();", "window.__release = () => release(); setInterval(() => { const p = document.querySelector('#check-progress progress'); if (p) p.setAttribute('value', String(Math.min(0.99, Number(p.getAttribute('value')) + 0.05))); }, 100);")],
};
if (BREAK && BREAK !== 'adapter-off' && !BREAKS[BREAK]) { console.error(`unknown --break mode "${BREAK}"`); process.exit(2); }

const h = await harness({ axe: 'real axe runs below: the page at rest, after the action (toast open, accordion open) and mid-stream, in all three registers' });
const { check } = h;
let served = false;
const URL_ = (reg, extra = '') => `/packages/recipes/server-brief/index.html?register=${reg}${extra}${BREAK === 'adapter-off' ? '&adapter=off' : ''}`;

async function open(reg, { width = 1100, height = 1500, reduced = false, extra = '&hold=1' } = {}) {
  const errors = [];
  const ctx = await h.context({ viewport: { width, height }, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  if (BREAK && BREAK !== 'adapter-off') {
    const [file, fn] = BREAKS[BREAK];
    await ctx.route(u => file.test(u.pathname), async route => {
      const res = await route.fetch();
      const body = await res.text();
      const out = fn(body);
      if (out === body) { console.error(`break "${BREAK}": the text to break is not in ${route.request().url()}`); process.exit(2); }
      served = true;
      await route.fulfill({ response: res, body: out });
    });
  }
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${h.server.url}${URL_(reg, extra)}`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 15000 });
  await page.evaluate(() => {
    window.__requests = [];
    const f = window.fetch;
    window.fetch = (input, init) => { const u = new URL(typeof input === 'string' ? input : input.url, location.href); if (u.pathname.startsWith('/brief')) window.__requests.push(`${(init?.method ?? 'GET')} ${u.pathname}`); return f(input, init); };
    for (const s of ['#more-cloth-d', '#more-cloth', '#more-bridal-d', '#more-bridal']) { const e = document.querySelector(s); if (e) e.__t = s; }
  });
  return { ctx, page, errors };
}

const read = page => page.evaluate(() => {
  const q = s => document.querySelector(s);
  const stat = n => [...document.querySelectorAll('#stats .brief-stat')].find(d => d.querySelector('dt')?.textContent === n)?.querySelector('dd')?.textContent ?? null;
  const prog = q('#check-progress progress');
  const a = document.activeElement;
  const acc = id => ({ open: !!q(`#more-${id}-d`)?.open, same: q(`#more-${id}-d`)?.__t === `#more-${id}-d`, host: q(`#more-${id}`)?.__t === `#more-${id}`, drawn: !!q(`#more-${id}`)?.dataset.skin, summary: !!q(`#more-${id} summary`) });
  const card = id => { const c = q(`#item-${id}`); return c ? { state: c.dataset.state, badge: c.querySelector('sg-badge')?.textContent.trim(), button: !!c.querySelector('button') } : null; };
  return {
    stats: { open: stat('Open'), handled: stat('Done this week'), pay: stat('To pay'), receive: stat('To receive'), labels: [...document.querySelectorAll('#stats dt')].map(d => d.textContent), next: stat('Next deadline') },
    cards: [...document.querySelectorAll('#cards > article')].map(c => c.id),
    bridal: card('bridal'), cloth: card('cloth'), dsouza: card('dsouza'),
    toasts: [...document.querySelectorAll('sg-toast-region sg-toast')].map(t => t.textContent.replace(/\s+/g, ' ').trim()),
    line: q('#check-status')?.textContent.trim(),
    bar: prog ? { value: prog.getAttribute('value'), head: !!q('#check-progress .sg-progress__head'), shown: q('#check-progress .sg-progress__value')?.textContent ?? null } : null,
    accordion: acc('cloth'),
    bridalAcc: acc('bridal'),
    focus: a ? (a.id || a.localName) : null,
    requests: window.__requests.slice(),
    busy: document.querySelectorAll('[aria-busy="true"], [data-sg-pending]').length,
  };
});
const barIs = (page, v) => page.waitForFunction(x => document.querySelector('#check-progress progress')?.getAttribute('value') === x, v, { timeout: 8000 }).then(() => true, () => false);
const gateUp = page => page.waitForFunction(() => window.__waiting === true, null, { timeout: 8000 }).then(() => true, () => false);
const release = async page => { await gateUp(page); await page.evaluate(() => window.__release()); };
const settled = page => page.evaluate(() => Promise.all(document.getAnimations().filter(a => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming?.().endTime ?? Infinity)).map(a => a.finished.catch(() => {}))));
// Finite animations still running (a toast fading in, a card settling): axe reads a half-faded colour while they run.
// Wait until none has run for three frames in a row, so a contrast reading is of the finished page.
const calm = async page => {
  for (let i = 0; i < 20; i++) {
    const r = await stable(page, () => document.getAnimations().filter(a => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming?.().endTime ?? Infinity)).length, { frames: 3, ms: 4000 });
    if (r.value === 0) return;
    await settled(page);
  }
  // Fail closed: a page that never settles must not let axe read a half-faded colour as a pass.
  throw new Error('calm: finite animations still running after 20 rounds');
};
const shot = (page, name) => shots ? page.screenshot({ path: `.shots/server-brief/${name}.png`, fullPage: true }) : null;

for (const reg of ['quiet', 'warm', 'playful']) {
  const r = `${reg}: `;
  const { ctx, page, errors } = await open(reg);

  // ── at rest ──
  let s = await read(page);
  const dom = await page.evaluate(() => ({
    badge: !!document.querySelector('sg-badge[data-skin], sg-badge .sg-badge-text, sg-badge')?.isConnected,
    accordionDrawn: !!document.querySelector('#more-cloth')?.dataset.skin,
    title: document.querySelector('#item-chai-h')?.textContent,
    body: document.querySelector('#item-chai .brief-card__body')?.textContent,
    detail: document.querySelector('#more-chai-d p')?.textContent,
    label: document.querySelector('#handle-chai')?.getAttribute('aria-label'),
    strikes: document.querySelectorAll('#brief s, #brief del, #brief strike').length, // <S> typed by a customer would be a strike-through
    unknown: document.querySelectorAll('#brief l, #brief ponda').length, // so would <L> and <Ponda> be elements
    details: document.querySelectorAll('#item-chai details').length,
    detailInCard: !!document.querySelector('#item-chai #more-chai-d p'), // a stray </details> would close the detail early and leave its text outside
    cardsAfter: document.querySelectorAll('#cards > article').length,
  }));
  check(r + 'the page loads with no errors; the strip reads 4 open, 3 done, ₹15,400 to pay, ₹3,500 to receive, next deadline Fri 13 Nov (money out and money in are never added)', !errors.length && s.stats.labels.join() === 'Open,Done this week,To pay,To receive,Next deadline' && s.stats.open === '4' && s.stats.handled === '3' && s.stats.pay === '₹15,400' && s.stats.receive === '₹3,500' && s.stats.next === 'Fri 13 Nov', JSON.stringify({ errors, stats: s.stats }));
  check(r + 'typed characters in the data are text, never markup: the heading (<Ponda>, quotes), the note (& and quotes), the button name and the detail (<S> and <L>) arrive as written and create no element', dom.title === 'Café <Ponda> "Chai Stop" wants 20 aprons' && dom.body === 'Their note: rush order & "no hurry on the colour".' && dom.detail === 'Sizes <S> and <L> only: 12 small, 8 large, in navy or green.' && dom.label === 'Mark done: Café <Ponda> "Chai Stop" wants 20 aprons' && dom.strikes === 0 && dom.unknown === 0 && dom.details === 1 && dom.detailInCard && dom.cardsAfter === 5, JSON.stringify(dom));
  check(r + 'the pieces drew themselves (accordion, bar absent until a check)', dom.accordionDrawn && s.bar === null && s.cards.join() === 'item-cloth,item-bridal,item-chai,item-licence,item-lobo', JSON.stringify({ drawn: dom.accordionDrawn, bar: s.bar, cards: s.cards }));
  const wide = await page.evaluate(() => {
    const rect = e => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
    const stats = [...document.querySelectorAll('.brief-stat')];
    return { stats: stats.map(rect), clipped: stats.filter(d => [...d.querySelectorAll('dt, dd')].some(e => e.scrollWidth > e.clientWidth)).length, scrollW: document.documentElement.scrollWidth, innerW: innerWidth };
  });
  check(r + '1100 px: the five figures sit in one row, none clipped, nothing sideways', wide.stats.length === 5 && new Set(wide.stats.map(b => b[1])).size === 1 && wide.stats.every((b, i) => i === 0 || b[0] > wide.stats[i - 1][0]) && wide.clipped === 0 && wide.scrollW <= wide.innerW, JSON.stringify(wide));
  await shot(page, `${reg}-rest`);
  await calm(page);
  const restAxe = await h.axe(page);
  check(r + 'axe: the page at rest', restAxe.length === 0, restAxe.join(' | '));

  // ── the action: one response, three regions, focus on the card ──
  await page.click('#more-bridal summary');
  await page.waitForFunction(() => document.querySelector('#more-bridal-d').open);
  await page.click('#handle-bridal');
  await page.waitForFunction(() => document.querySelector('#item-bridal')?.dataset.state === 'handled' && document.querySelector('sg-toast-region sg-toast'), null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(400);
  s = await read(page);
  check(r + 'Mark done: one request updates the card (Done, no button), the strip (3 open, 4 done, ₹15,400 to pay, ₹0 to receive) and a toast', s.requests.filter(x => x.startsWith('POST')).join() === 'POST /brief/items/bridal/handled' && s.bridal?.state === 'handled' && s.bridal.badge === 'Done' && !s.bridal.button && s.stats.open === '3' && s.stats.handled === '4' && s.stats.pay === '₹15,400' && s.stats.receive === '₹0' && s.toasts.some(t => t.includes('Marked done') && t.includes('Fernandes')), JSON.stringify({ req: s.requests, bridal: s.bridal, stats: s.stats, toasts: s.toasts }));
  check(r + 'Mark handled: focus lands on the handled card\'s heading, and the detail the person opened inside that card stays open on the same element', s.focus === 'item-bridal-h' && s.bridalAcc.open && s.bridalAcc.same && s.bridalAcc.host && s.bridalAcc.drawn && s.bridalAcc.summary, JSON.stringify({ focus: s.focus, acc: s.bridalAcc }));
  check(r + 'Mark handled: the region is not left busy', s.busy === 0, `${s.busy}`);
  const box = await page.evaluate(() => { const t = document.querySelector('sg-toast-region sg-toast')?.getBoundingClientRect(); const f = document.activeElement.getBoundingClientRect(); return { toast: t && [Math.round(t.top), Math.round(t.bottom)], focus: [Math.round(f.top), Math.round(f.bottom)], vh: innerHeight }; });
  check(r + 'Mark handled: the toast does not cover the focused heading', !box.toast || box.focus[1] <= box.toast[0] || box.focus[0] >= box.toast[1], JSON.stringify(box));
  await shot(page, `${reg}-after-action`);
  await calm(page);
  const actAxe = await h.axe(page);
  check(r + 'axe: after the action (toast showing, detail open)', actAxe.length === 0, actAxe.join(' | '));

  // ── the stream: the bar moves only when an event arrives ──
  await page.click('#more-cloth summary');
  await page.waitForFunction(() => document.querySelector('#more-cloth-d').open);
  await page.focus('#handle-licence');
  await page.click('#check');
  await page.focus('#handle-licence'); // the person moves on while it runs
  const first = await barIs(page, '0.25');
  await page.waitForTimeout(900); // nothing arrives; the bar must not move
  s = await read(page);
  check(r + 'stream: the first event puts the bar at 25% and the line says what is being read', first && s.bar?.value === '0.25' && s.line === 'Checking shared inbox.', JSON.stringify({ bar: s.bar, line: s.line }));
  check(r + 'stream: with no event for 900 ms the bar stays at 0.25 (it never invents progress)', s.bar?.value === '0.25' && s.bar.shown !== null, JSON.stringify(s.bar));
  check(r + 'stream: the region is not left busy while it streams', s.busy === 0, `${s.busy}`);
  await release(page);
  const second = await barIs(page, '0.6');
  await page.waitForTimeout(500);
  s = await read(page);
  check(r + 'stream: the second event moves it to 60% and the line follows', second && s.bar?.value === '0.6' && s.line === 'Reading bank statement.', JSON.stringify({ bar: s.bar, line: s.line }));
  await release(page);
  const third = await barIs(page, '0.85');
  await page.waitForFunction(() => document.querySelector('#item-dsouza'), null, { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(500);
  s = await read(page);
  check(r + 'stream: the third event adds the new card at the end of the list and moves the strip to 4 open, ₹15,400 to pay, ₹600 to receive', third && s.cards.at(-1) === 'item-dsouza' && s.dsouza?.badge === 'New' && s.stats.open === '4' && s.stats.pay === '₹15,400' && s.stats.receive === '₹600' && s.stats.next === 'Fri 13 Nov', JSON.stringify({ cards: s.cards, d: s.dsouza, stats: s.stats }));
  check(r + 'stream: mid-stream, the detail the person opened is still open on the same element, and focus is where they left it', s.accordion.open && s.accordion.same && s.accordion.host && s.accordion.drawn && s.bridalAcc.open && s.focus === 'handle-licence', JSON.stringify({ acc: s.accordion, focus: s.focus }));
  await shot(page, `${reg}-mid-stream`);
  await calm(page);
  const midAxe = await h.axe(page);
  check(r + 'axe: mid-stream (bar at 85%, new card in the list)', midAxe.length === 0, midAxe.join(' | '));
  await release(page);
  const last = await barIs(page, '1');
  await page.waitForTimeout(500);
  s = await read(page);
  check(r + 'stream: the closing line reads "Checked just now. 1 new item." with the bar full, and the page is not busy', last && s.line === 'Checked just now. 1 new item.' && s.bar?.value === '1' && s.busy === 0, JSON.stringify({ line: s.line, bar: s.bar, busy: s.busy }));
  check(r + 'stream: after it ends the detail is open, focus has not moved, and the POSTs were exactly the action and the check', s.accordion.open && s.focus === 'handle-licence' && s.requests.filter(x => x.startsWith('POST')).join() === 'POST /brief/items/bridal/handled,POST /brief/check', JSON.stringify({ acc: s.accordion, focus: s.focus, req: s.requests }));
  await shot(page, `${reg}-after-stream`);
  await ctx.close();
}

// The button that started the stream keeps focus when a person never leaves it (keyboard use).
{
  const { ctx, page } = await open('quiet', { extra: '&step=60' });
  await page.focus('#check');
  await page.keyboard.press('Enter');
  await barIs(page, '1');
  await page.waitForTimeout(300);
  const s = await read(page);
  check('keyboard: Enter on Check for updates leaves focus on the button through and after the stream', s.focus === 'check' && s.line === 'Checked just now. 1 new item.', JSON.stringify({ focus: s.focus, line: s.line }));
  // a second check finds nothing new and adds no second card
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('#check-status')?.textContent.includes('No updates since'), null, { timeout: 8000 }).catch(() => {});
  const t = await read(page);
  check('keyboard: a second check says no updates and does not add the card again', t.line === 'Checked just now. No updates since the last check.' && t.cards.filter(c => c === 'item-dsouza').length === 1, JSON.stringify({ line: t.line, cards: t.cards }));
  await ctx.close();
}

// Two quick presses of Check for changes make one stream: one POST, a bar that never goes backwards, a closing line that
// agrees with the list. The bar is sampled every frame while the second press lands 100 ms after the first.
for (const reg of ['quiet', 'playful']) {
  const { ctx, page } = await open(reg, { extra: '&step=250' });
  await page.evaluate(() => {
    window.__bars = []; window.__lines = [];
    let last; const tick = () => { const v = document.querySelector('#check-progress progress')?.getAttribute('value'); if (v != null && v !== last) { last = v; window.__bars.push(Number(v)); } const l = document.querySelector('#check-status')?.textContent; if (l !== window.__lines.at(-1)) window.__lines.push(l); requestAnimationFrame(tick); };
    tick();
  });
  await page.focus('#check');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  await page.keyboard.press('Enter');
  await barIs(page, '1');
  await page.waitForTimeout(800); // a second stream, if one ran, would be mid-way by now
  const d = await page.evaluate(() => ({ bars: window.__bars, lines: window.__lines, post: window.__requests.filter(x => x === 'POST /brief/check').length, focus: document.activeElement.id, final: document.querySelector('#check-status').textContent, cards: [...document.querySelectorAll('#cards > article')].map(c => c.id) }));
  const rising = d.bars.every((v, i) => i === 0 || v >= d.bars[i - 1]);
  check(`${reg}: two quick presses of Check for changes make exactly one POST /brief/check, the bar only rises (${d.bars.join(' ')}), and the closing line agrees with the list`, d.post === 1 && rising && d.bars.at(-1) === 1 && d.final === 'Checked just now. 1 new item.' && d.cards.filter(c => c === 'item-dsouza').length === 1 && d.focus === 'check', JSON.stringify(d));
  await ctx.close();
}

// Reduced motion: the finished states, with nothing moving.
{
  const { ctx, page } = await open('playful', { reduced: true, extra: '&step=60' });
  await page.click('#handle-bridal');
  await page.waitForFunction(() => document.querySelector('sg-toast-region sg-toast'), null, { timeout: 8000 }).catch(() => {});
  await page.click('#check');
  await barIs(page, '1');
  await page.waitForTimeout(1200);
  const s = await read(page);
  const moving = await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').map(a => `${a.effect?.target?.localName ?? '?'}.${a.animationName ?? a.constructor.name}`));
  check('reduced motion: the finished states show (card handled, bar full, new card, closing line, toast)', s.bridal?.state === 'handled' && s.bar?.value === '1' && !!s.dsouza && s.line === 'Checked just now. 1 new item.' && s.toasts.length >= 1, JSON.stringify({ bridal: s.bridal, bar: s.bar, line: s.line, toasts: s.toasts.length }));
  check('reduced motion: nothing on the page is animating', moving.length === 0, JSON.stringify(moving));
  await ctx.close();
}

// A phone: 390 px, nothing scrolls sideways, the five figures wrap two to a row, the buttons are 44 px.
for (const reg of ['quiet', 'playful']) {
  const { ctx, page } = await open(reg, { width: 390, height: 844, extra: '&step=60' });
  await page.click('#check');
  await barIs(page, '1');
  await page.waitForTimeout(500);
  const m = await page.evaluate(() => {
    const rect = e => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
    const stats = [...document.querySelectorAll('.brief-stat')].map(rect);
    return {
      scrollW: document.documentElement.scrollWidth, innerW: innerWidth,
      stats, clipped: [...document.querySelectorAll('.brief-stat')].filter(d => [...d.querySelectorAll('dt, dd')].some(e => e.scrollWidth > e.clientWidth)).length, buttons: [...document.querySelectorAll('.brief-button')].map(b => Math.round(b.getBoundingClientRect().height)),
      cardsRight: Math.max(...[...document.querySelectorAll('.brief-card')].map(c => Math.round(c.getBoundingClientRect().right))),
    };
  });
  check(`${reg} 390 px: nothing scrolls sideways, the five figures sit two by two with the fifth alone on its row, none clipped, every card fits and every button is 44 px or taller`, m.stats.length === 5 && m.scrollW <= m.innerW && m.stats[0][1] === m.stats[1][1] && m.stats[2][1] === m.stats[3][1] && m.stats[2][1] > m.stats[0][1] && m.stats[4][1] > m.stats[2][1] && m.stats[4][2] > m.stats[0][2] && m.clipped === 0 && m.cardsRight <= m.innerW && Math.min(...m.buttons) >= 44, JSON.stringify(m));
  await shot(page, `${reg}-390`);
  await ctx.close();
}

// The adapter off (shot only): what the page looks like when htmx's plain morph meets the pieces.
if (shots && !BREAK) {
  const { ctx, page } = await open('warm', { extra: '&hold=1&adapter=off' });
  await page.click('#more-bridal summary');
  await page.click('#handle-bridal');
  await page.waitForTimeout(800);
  await shot(page, 'warm-adapter-off');
  await ctx.close();
}

if (BREAK && BREAK !== 'adapter-off' && !served) { console.error(`break "${BREAK}" was never served`); process.exit(2); }
await h.done({ expectRed: !!BREAK });
