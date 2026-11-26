// Browser checks for <sg-issue-card>. Run by hand or with `npm run check`:
//
//   node packages/components/issue-card/issue-card.check.mjs            (Chromium: the card is not pressed, no WebKit owed)
//   node packages/components/issue-card/issue-card.check.mjs --break     (plants faults; every clause that cares must go red)
//
// What it proves in a real page: the second-person lint and the page's own forbidden words refuse the seeded cards
// (the production line names no word and no field; the event and the development console do) and pass the fixture and
// the consumer's own fixture with forbid="Wright"; the finished text of the fixture holds no second-person word; figures
// are tabular; no radius, shadow, motion or filter anywhere; every text colour is 7:1 (AAA) on its paper, light and
// dark, three registers, bar the words "no figure", which take the faint ink and hold 4.5:1 (AA); the title sits between a
// thick and a thin rule; the foot has the code and address on the left, the seal on the right and clear space above its
// borders; the page's artwork fills the slots; nothing is under 18 px at 390 px and nothing scrolls sideways; a rise and
// a fall are one style; a source sits under each row; the A6 and A4 prints are one page each with four windows (a page
// counter that is shown to count two when there are two), the up and down word is 7 pt or more; the 1080 x 1350 picture is
// that size, nothing leaves the frame and its QR reads; axe on the closed card, the refused card, the picture and the page
// with scripts off.

import { writeFile, mkdir } from 'node:fs/promises';
import jsQR from 'jsqr';
import { harness, settle, tab } from '../../../tools/lib/component-check.mjs';
import { sidewaysScroll } from '../../../tools/lib/overflow.mjs';
import { findSecondPerson, REFUSED } from './issue-card.core.js';

const BREAK = process.argv.includes('--break');
const { check, open, axe, axeNoJs, openHtml, server, done, engine } = await harness();
const DEMO = '/packages/components/issue-card/demo.html';
const RENDER = '/packages/components/issue-card/render.html';
const SHOTS = new URL('../../../.shots/issue-card/', import.meta.url);
await mkdir(SHOTS, { recursive: true });
const shot = n => new URL(n, SHOTS);
const ready = page => page.waitForFunction(() => window.__ready === true, null, { timeout: 15000 });

// WCAG luminance and ratio
const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

/** Every element that holds its own text, with its computed colour and its card's paper, as numbers. Runs in the page. */
const textFacts = () => {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = css => { c.clearRect(0, 0, 1, 1); c.fillStyle = '#000'; c.fillStyle = css; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3]]; };
  const card = document.querySelector('#card');
  const paper = rgb(getComputedStyle(card).backgroundColor);
  const out = [];
  for (const el of card.querySelectorAll('*')) {
    const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (!own || el.closest('.sg-ic-sr') || [...card.children].some(k => k.hasAttribute('slot') && k.contains(el))) continue; // the page's slot originals are hidden: the card draws copies
    const cs = getComputedStyle(el);
    // the QR plate is a drawing, not text; its own text is outside it
    out.push({ tag: el.tagName.toLowerCase() + (el.className ? '.' + String(el.className).split(' ')[0] : ''), text: el.textContent.trim().slice(0, 24), fg: rgb(cs.color), opacity: +cs.opacity, size: parseFloat(cs.fontSize), paper, faint: !!el.closest('.sg-ic-none') });
  }
  return out;
};

// ── 1. the lint, in the page ──
{
  const errors = [];
  const { ctx, page } = await open(`${DEMO}?register=warm`, { errors });
  await ready(page);
  const r = await page.evaluate(async () => {
    const seeded = document.querySelector('#seeded'), good = document.querySelector('#card'), forb = document.querySelector('#forbidden');
    // the word and the place are in the event, not on the page: read it by drawing the refused cards again
    const detail = c => new Promise(res => { c.addEventListener('sg-issue-card-refused', e => res(e.detail), { once: true }); c.data = structuredClone(c.data); });
    const sd = await detail(seeded), fd = await detail(forb);
    return {
      seededState: seeded.cardState, seededInvalid: seeded.dataset.invalid, seededHasCard: !!seeded.querySelector('.sg-ic'), seededLine: seeded.querySelector('.sg-ic-refused')?.textContent.trim(), seededText: seeded.innerText,
      sd: { reason: sd.reason, words: sd.words, hits: sd.hits.map(h => `${h.word}|${h.kind}|${h.where}`), detail: sd.detail },
      lintHits: seeded.lint.hits.length,
      forbInvalid: forb.dataset.invalid, forbLine: forb.querySelector('.sg-ic-refused')?.textContent.trim(), forbHasCard: !!forb.querySelector('.sg-ic'), fd: { reason: fd.reason, words: fd.words, detail: fd.detail },
      goodState: good.cardState, goodInvalid: good.dataset.invalid ?? null, goodText: good.innerText, goodAria: [...good.querySelectorAll('[aria-label],[title]')].map(e => e.getAttribute('aria-label') ?? e.title).join(' '),
    };
  });
  check('production: the seeded card marks itself data-invalid="second-person"', r.seededInvalid === 'second-person' && r.seededState === 'refused', `${r.seededInvalid}/${r.seededState}`);
  check(`production: the refusal line is exactly "${REFUSED}", with no word and no field in it`, r.seededLine === 'This card could not be shown.' && !/your|we|our|source|label|method|“/i.test(r.seededLine), JSON.stringify(r.seededLine));
  check('the event sg-issue-card-refused carries the word and the place, and so does lint.hits', r.sd.words.includes('your') && r.sd.hits.some(h => /^your\|second-person\|the source line of "Strong white flour/.test(h)) && /“your”/.test(r.sd.detail) && r.lintHits >= 3, JSON.stringify(r.sd).slice(0, 220));
  check('production: none of the card is shown (no title, no figure, no seal)', !r.seededHasCard && !/198\.58|Sealed|Cost card|Issue 3/.test(r.seededText), r.seededText.slice(0, 80));
  check('the clean fixture is drawn, with no data-invalid', r.goodState === 'drawn' && r.goodInvalid === null);
  const words = findSecondPerson(r.goodText + ' ' + r.goodAria);
  check('every word the browser renders for the fixture (text, aria-label, title) is free of you, your, yours, we, our, ours, us', words.length === 0 && r.goodText.length > 700, `${r.goodText.length} chars; ${JSON.stringify(words)}`);
  // control: the same reader finds the word in the developer sentence, so the probe could have failed; and finds nothing in the production line
  check('control: the same word reader finds "your" in the developer sentence, so it can fail, and finds nothing on the refused page', findSecondPerson(r.sd.detail).length >= 1 && findSecondPerson(r.seededText).length === 0, r.sd.detail);
  check('forbid="flour": the card is refused as data-invalid="forbidden-word", with the same one line and none of the card; the word is in the event only', r.forbInvalid === 'forbidden-word' && r.forbLine === 'This card could not be shown.' && !r.forbHasCard && r.fd.words.join() === 'flour' && /forbidden word/.test(r.fd.detail), JSON.stringify([r.forbInvalid, r.forbLine, r.fd]));
  const v = await axe(page);
  check('axe: the page with drawn cards, a refused card and a forbidden-word card: 0 violations', !v.length, v.join('; '));
  check('no console or page errors in production mode', !errors.length, errors.join(' | '));
  await page.screenshot({ path: shot('refused-card.png').pathname.replace(/^\/([A-Za-z]:)/, '$1'), fullPage: true });
  await ctx.close();
}
{
  // development: the error goes to the console (a page error), and nothing is drawn
  const errors = [];
  const { ctx, page } = await open(`${DEMO}?dev&register=warm`, { errors });
  await ready(page);
  const r = await page.evaluate(() => { const s = document.querySelector('#seeded'); return { state: s.cardState, invalid: s.dataset.invalid, kids: [...s.children].filter(n => !n.hasAttribute('slot')).map(n => n.className), text: s.innerText.trim() }; });
  check('development (?dev): the seeded card throws to the console, naming the word and where it sits', errors.some(e => /SecondPersonError|refused/.test(e) && /your/.test(e) && /source line/.test(e)), errors.join(' | ').slice(0, 200));
  check('development: the forbidden-word card throws too, naming "flour"', errors.some(e => /flour/.test(e) && /forbidden word/.test(e)), errors.join(' | ').slice(0, 200));
  check('development: nothing is rendered for it (no children besides its slot, no text)', r.kids.length === 0 && r.text === '', JSON.stringify(r));
  check('development: the clean card still draws', await page.evaluate(() => document.querySelector('#card').cardState === 'drawn'));
  await ctx.close();
  const e2 = [];
  const b = await open(`${DEMO}?register=warm`, { errors: e2 });
  await ready(b.page);
  await b.page.evaluate(() => { document.querySelector('#seeded').setAttribute('data-dev', ''); document.querySelector('#seeded').data = { ...document.querySelector('#card').data, headline: 'What you pay' }; });
  await b.page.waitForTimeout(100);
  const dd = await b.page.evaluate(() => [...document.querySelector('#seeded').children].filter(c => !c.hasAttribute('slot')).length);
  check('development by data-dev on the element (no ?dev in the address): also throws and renders nothing', dd === 0 && e2.some(e => /you/.test(e)), `${dd} children; ${e2.length} errors`);
  await b.ctx.close();
}

// ── 1b. the consumer's own fixture, read only, with forbid="Wright": drawn; a seeded copy is refused ──
{
  const shell = `<!doctype html><html lang="en" data-register="warm"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/packages/tokens/fonts.css"><link rel="stylesheet" href="/packages/tokens/tokens.css"><link rel="stylesheet" href="/packages/components/hand/hand.css"><link rel="stylesheet" href="/packages/components/qr/qr.css"><link rel="stylesheet" href="/packages/components/issue-card/issue-card.css"><script type="module" src="/packages/components/issue-card/issue-card.js"></script></head><body style="margin:0"><sg-issue-card id="card" forbid="Wright"><span slot="title">Cost card</span></sg-issue-card></body></html>`;
  const { ctx, page } = await openHtml('joinery', shell);
  await page.waitForFunction(() => customElements.get('sg-issue-card'));
  const r = await page.evaluate(async () => {
    const card = document.querySelector('#card');
    const data = await (await fetch('/packages/components/issue-card/fixtures/issue.joinery.json')).json();
    const drawn = () => new Promise(res => card.addEventListener('sg-issue-card', e => res(e.detail.state), { once: true }));
    let p = drawn(); card.data = data; const clean = await p;
    const text = card.innerText, rows = card.querySelectorAll('.sg-ic-line').length, cols = [...card.querySelector('.sg-ic-line').querySelectorAll('dt')].map(e => e.textContent);
    const none = [...card.querySelectorAll('.sg-ic-none')].map(e => e.firstChild.textContent.trim());
    const seeded = structuredClone(data); seeded.lines[1].source.name = 'Wright reading of the timber index';
    p = drawn(); card.data = seeded; const bad = await p;
    const badInvalid = card.dataset.invalid, badLine = card.querySelector('.sg-ic-refused')?.textContent.trim();
    // control: the same seeded card without the page's list is drawn, so the word is the page's and the refusal can only come from forbid
    card.removeAttribute('forbid'); await new Promise(r => setTimeout(r, 50));
    const withoutList = card.cardState;
    return { clean, text, rows, cols, none, bad, badInvalid, badLine, withoutList };
  });
  check(`the consumer's fixture (issue.joinery.json) is drawn with forbid="Wright": ${r.rows} lines, four columns (${r.cols.join(' | ')}), no "Wright" on it`, r.clean === 'drawn' && r.rows === 4 && r.cols.join('|') === 'Now|On the month|3 months|1 year' && !/wright/i.test(r.text), `${r.clean} ${r.rows} ${r.cols}`);
  check(`its absent windows and null levels say "no figure": ${r.none.length} cells`, r.none.length === 8 && r.none.every(t => t === 'no figure'), r.none.join(' | '));
  check('a seeded copy that carries the word is refused (production line, data-invalid="forbidden-word"); without the list the same copy is drawn', r.bad === 'refused' && r.badInvalid === 'forbidden-word' && r.badLine === 'This card could not be shown.' && r.withoutList === 'drawn', JSON.stringify([r.bad, r.badInvalid, r.badLine, r.withoutList]));
  await ctx.close();
}

// ── 2. the look: tabular figures; no radius, shadow, motion or filter; rises and falls alike ──
for (const register of ['quiet', 'warm', 'playful']) {
  const { ctx, page } = await open(`${DEMO}?register=${register}`);
  await ready(page); await settle(page);
  const r = await page.evaluate(() => {
    const card = document.querySelector('#card');
    const figs = [...card.querySelectorAll('.sg-ic-fig, .sg-ic-num')].map(e => getComputedStyle(e).fontVariantNumeric);
    const bad = [];
    for (const el of [card, ...card.querySelectorAll('*')]) {
      if (el.closest('svg') && el.closest('svg') !== el) continue;
      const cs = getComputedStyle(el);
      const radius = ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius'].some(k => parseFloat(cs[k]) > 0);
      if (radius) bad.push('radius ' + el.className);
      if (cs.boxShadow !== 'none') bad.push('shadow ' + el.className);
      if (cs.textShadow !== 'none') bad.push('text-shadow ' + el.className);
      if (cs.filter !== 'none' || cs.backdropFilter !== 'none') bad.push('filter ' + el.className);
      if (cs.transitionDuration.split(',').some(d => parseFloat(d) > 0)) bad.push('transition ' + el.className);
      if (cs.animationName !== 'none') bad.push('animation ' + el.className);
    }
    const style = e => { const cs = getComputedStyle(e); return [cs.fontSize, cs.fontWeight, cs.color, cs.fontStyle, cs.fontFamily, cs.lineHeight].join('|'); };
    const arrows = [...card.querySelectorAll('.sg-ic-arrow')], nums = [...card.querySelectorAll('.sg-ic-num')], words = [...card.querySelectorAll('.sg-ic-word')];
    const up = arrows.findIndex(a => a.textContent === '▲'), down = arrows.findIndex(a => a.textContent === '▼');
    const upRow = arrows[up].closest('.sg-ic-chg'), downRow = arrows[down].closest('.sg-ic-chg');
    return {
      figs, bad, anims: document.getAnimations().length,
      sameArrow: style(arrows[up]) === style(arrows[down]), sameNum: style(nums[up]) === style(nums[down]), sameWord: style(words[up]) === style(words[down]),
      sameCell: style(upRow) === style(downRow),
      sizes: [arrows[up], arrows[down]].map(a => a.getBoundingClientRect().width),
      nums: [nums[up].textContent, nums[down].textContent], wordsText: [words[up].textContent, words[down].textContent],
    };
  });
  check(`${register}: every figure is set in tabular numerals`, r.figs.length >= 10 && r.figs.every(f => f.includes('tabular-nums')), `${r.figs.length} figures; ${r.figs[0]}`);
  check(`${register}: no radius, shadow, filter, transition or animation on any element of the card`, r.bad.length === 0 && r.anims === 0, r.bad.join(', '));
  // one arrow width to a hundredth of a pixel: WebKit lays the two glyphs out 0.00003 px apart (21.235992 against 21.235961)
  check(`${register}: a rise and a fall have one style (size, weight, colour, face) and one arrow width`, r.sameArrow && r.sameNum && r.sameWord && r.sameCell && Math.abs(r.sizes[0] - r.sizes[1]) < 0.01,`${r.nums.join(' / ')} ${r.wordsText.join(' / ')} ${r.sizes.join('/')}`);
  await ctx.close();
}
{
  // the control for the radius probe: a card in a page that does give a radius is caught by the same walk
  const { ctx, page } = await open(`${DEMO}`);
  await ready(page);
  const caught = await page.evaluate(() => { document.querySelector('#card .sg-ic-line').style.borderRadius = '8px'; return [...document.querySelector('#card').querySelectorAll('*')].some(e => parseFloat(getComputedStyle(e).borderTopLeftRadius) > 0); });
  check('control: the radius walk sees a planted 8 px radius', caught);
  await ctx.close();
}

// ── 3. contrast: every text colour, AAA (7:1), light and dark, three registers; the "no figure" words are the faint ink, AA (4.5:1) ──
let worst = { c: 99, where: '' }, worstFaint = { c: 99, where: '' };
for (const theme of ['light', 'dark']) for (const register of ['quiet', 'warm', 'playful']) {
  const { ctx, page } = await open(`${DEMO}?theme=${theme}&register=${register}`);
  await ready(page);
  const facts = await page.evaluate(textFacts);
  let low = { c: 99 }, lowFaint = { c: 99 };
  for (const f of facts) {
    const c = ratio(f.fg, f.paper);
    if (f.faint) { if (c < lowFaint.c) lowFaint = { c, where: `${f.tag} "${f.text}"` }; }
    else if (c < low.c) low = { c, where: `${f.tag} "${f.text}"` };
  }
  if (low.c < worst.c) worst = { ...low, where: `${theme}, ${register}: ${low.where}` };
  if (lowFaint.c < worstFaint.c) worstFaint = { ...lowFaint, where: `${theme}, ${register}: ${lowFaint.where}` };
  const nFaint = facts.filter(f => f.faint).length;
  check(`${theme}, ${register}: all ${facts.length - nFaint} text colours are 7:1 or more on the paper (lowest ${low.c.toFixed(2)}:1, ${low.where}); the ${nFaint} "no figure" texts are 4.5:1 or more (lowest ${lowFaint.c.toFixed(2)}:1)`, facts.length > 25 && low.c >= 7 && nFaint >= 6 && lowFaint.c >= 4.5 && facts.every(f => f.opacity === 1), `${low.c.toFixed(2)} / ${lowFaint.c.toFixed(2)}`);
  await page.screenshot({ path: shot(`card-${register}-${theme}.png`).pathname.replace(/^\/([A-Za-z]:)/, '$1'), fullPage: false, clip: { x: 0, y: 0, width: 1280, height: 900 } });
  await ctx.close();
}
console.log(`lowest contrast measured: ${worst.c.toFixed(2)}:1 at ${worst.where}; lowest faint "no figure": ${worstFaint.c.toFixed(2)}:1 at ${worstFaint.where}`);
{
  // controls: ink at 60% would not pass; a faint ink gone too faint would not pass; the measure sees both
  const { ctx, page } = await open(`${DEMO}?theme=light&register=quiet`);
  await ready(page);
  await page.addStyleTag({ content: 'sg-issue-card .sg-ic-src { opacity: 1; color: #8a8a8a !important } sg-issue-card .sg-ic-none { color: #c4c4c4 !important }' });
  const facts = await page.evaluate(textFacts);
  check('control: a planted grey source line reads under 7:1', facts.some(f => !f.faint && ratio(f.fg, f.paper) < 7));
  check('control: a planted pale "no figure" reads under 4.5:1', facts.some(f => f.faint && ratio(f.fg, f.paper) < 4.5));
  await ctx.close();
}

// ── 4. the phone: 390 px ──
for (const [theme, register] of [['light', 'quiet'], ['dark', 'warm'], ['light', 'playful']]) {
  const { ctx, page } = await open(`${DEMO}?theme=${theme}&register=${register}`, { width: 390, height: 844, touch: true });
  await ready(page);
  const facts = await page.evaluate(textFacts);
  const small = facts.filter(f => f.size < 18);
  check(`390 px, ${theme}, ${register}: no text under 18 px (${facts.length} text elements, smallest ${Math.min(...facts.map(f => f.size)).toFixed(1)} px)`, !small.length, small.map(f => `${f.tag} ${f.size}`).join(', '));
  const s = await sidewaysScroll(page, 390);
  check(`390 px, ${theme}, ${register}: no sideways scroll`, s.overflow === 0, JSON.stringify(s));
  const order = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#card .sg-ic-line')].map(li => { const d = li.querySelector('dl').getBoundingClientRect(), s = li.querySelector('.sg-ic-src').getBoundingClientRect(), l = li.querySelector('.sg-ic-label').getBoundingClientRect(); return { label: l.top, win: d.top, winBottom: d.bottom, src: s.top, left: s.left, right: s.right }; });
    const w = document.querySelector('#card').getBoundingClientRect();
    return { rows, left: w.left, right: w.right };
  });
  check(`390 px, ${theme}, ${register}: in each row the label, then the windows, then its source, top to bottom, inside the card`, order.rows.every(r => r.label < r.win && r.winBottom <= r.src && r.left >= order.left && r.right <= order.right + 0.5), JSON.stringify(order.rows[0]));
  if (theme === 'light' && register === 'quiet') await page.screenshot({ path: shot('card-quiet-390-light.png').pathname.replace(/^\/([A-Za-z]:)/, '$1'), fullPage: true });
  await ctx.close();
}
{
  const { ctx, page } = await open(`${DEMO}?theme=dark&register=playful`, { width: 390, height: 844, touch: true });
  await ready(page);
  const v = await axe(page);
  check('axe at 390 px, dark, playful: 0 violations', !v.length, v.join('; '));
  await ctx.close();
}
for (const theme of ['light', 'dark']) for (const register of ['quiet', 'warm', 'playful']) {
  const { ctx, page } = await open(`${DEMO}?theme=${theme}&register=${register}`);
  await ready(page);
  const v = await axe(page);
  check(`axe, ${theme}, ${register}, desktop: 0 violations`, !v.length, v.join('; '));
  await ctx.close();
}

// ── 5. what is on the card, in words and in position ──
{
  const { ctx, page } = await open(`${DEMO}?register=quiet`);
  await ready(page);
  const r = await page.evaluate(() => {
    const c = document.querySelector('#card');
    const text = c.innerText;
    const a = c.querySelector('.sg-ic-seal a');
    return {
      lines: c.querySelectorAll('.sg-ic-line').length, srcs: c.querySelectorAll('.sg-ic-src').length,
      hasNotYet: /Not yet on this card:/.test(text), sealed: /Sealed 4 November 2026, 09:00 GMT/.test(text), hash: /Hash\s+bff6d511/.test(text), code: /Code\s+BK-BAK-ENG-2611/.test(text),
      link: a?.getAttribute('href'), linkText: a?.textContent,
      qr: !!c.querySelector('sg-qr svg'),
      titles: [...c.querySelector('.sg-ic-line').querySelectorAll('dt')].map(e => e.textContent),
      composite: /average|overall|total/i.test([...c.querySelectorAll('.sg-ic-head, .sg-ic-label, .sg-ic-win')].map(e => e.innerText).join(' ')),
      handLines: c.querySelectorAll('sg-hand-line[hand="printed"]').length,
      pencil: c.querySelectorAll('[hand="pencil"],[hand="ink"]').length,
      sourceLinks: [...c.querySelectorAll('.sg-ic-src a')].map(e => e.getAttribute('href')),
    };
  });
  check('four lines, each with its own source line under it, each in the printed hand', r.lines === 4 && r.srcs === 4 && r.handLines === 4 && r.pencil === 0, JSON.stringify(r));
  check('the windows are Now, On the month, 3 months, 1 year: the level, then each window the data lists, in order', r.titles.join('|') === 'Now|On the month|3 months|1 year', r.titles.join('|'));
  check('"Not yet on this card" is listed; the foot has the code, the sealed time, the short hash, the link and the QR', r.hasNotYet && r.sealed && r.hash && r.code && r.link === 'https://cards.example/c/BK-BAK-ENG-2611' && r.qr, JSON.stringify(r));
  check('a source with an address is a link to it; one without is plain text', r.sourceLinks.length === 2 && r.sourceLinks.every(h => /^https:\/\/www\./.test(h)), r.sourceLinks.join(' '));
  check('no composite number or average appears in the head, labels or windows', !r.composite);
  // keyboard: the links are reachable and visible on focus; the verify link is among them
  // tab(): Tab as far as the engine can press it (tools/lib/tab.mjs; WebKit leaves links out of the tab order)
  const walkCard = async page => {
    const focused = [];
    for (let i = 0; i < 12; i++) {
      await tab(page);
      const f = await page.evaluate(() => { const e = document.activeElement; return e?.closest?.('#card') ? { tag: e.tagName, text: e.textContent, outline: getComputedStyle(e).outlineStyle, w: parseFloat(getComputedStyle(e).outlineWidth) } : null; });
      if (f) focused.push(f);
      if (f && /cards\.example/.test(f.text)) break;
    }
    return focused;
  };
  const focused = await walkCard(page);
  check(`Tab reaches each link in the card in turn (${focused.length}), the verify address among them, each with a visible outline of 2 px or more`, focused.length >= 3 && focused.some(f => /cards\.example\/c\//.test(f.text)) && focused.every(f => f.tag === 'A' && f.outline !== 'none' && f.w >= 2), JSON.stringify(focused));
  // control: the same walk with the verify link taken out of the tab order must not find it, in every engine
  await ctx.close();
  const fresh = await open(`${DEMO}?register=quiet`);
  await ready(fresh.page);
  await fresh.page.evaluate(() => { document.querySelector('#card .sg-ic-seal a').tabIndex = -1; });
  const without = await walkCard(fresh.page);
  check('control: with the verify link taken out of the tab order the same walk never reaches it', !without.some(f => /cards\.example\/c\//.test(f.text)), JSON.stringify(without.map(f => f.text.slice(0, 20))));
  await fresh.ctx.close();
}

// ── 5b. "no figure": the words, in the faint ink, in a box that is there ──
{
  const { ctx, page } = await open(`${DEMO}?theme=light&register=quiet`);
  await ready(page);
  const r = await page.evaluate(() => {
    const c = document.querySelector('#card');
    const probe = document.createElement('i'); probe.style.color = 'var(--sg-text-faint)'; c.append(probe);
    const faint = getComputedStyle(probe).color, ink = getComputedStyle(c.querySelector('.sg-ic-label')).color; probe.remove();
    const cells = [...c.querySelectorAll('.sg-ic-none')].map(e => { const cs = getComputedStyle(e), rc = e.getBoundingClientRect(); return { text: e.firstChild.textContent, color: cs.color, weight: cs.fontWeight, w: Math.round(rc.width), h: Math.round(rc.height), cls: e.className }; });
    const rows = [...c.querySelectorAll('.sg-ic-line')].map(li => [...li.querySelectorAll('dd')].map(d => d.textContent.trim().slice(0, 12)));
    return { faint, ink, cells, rows };
  });
  check(`six cells say "no figure" (the level of one line, five windows), each in the faint ink token (${r.faint}), not the ink (${r.ink}), none empty and none a dash`, r.cells.length === 6 && r.cells.every(x => x.text.trim() === 'no figure' && x.color === r.faint && x.color !== r.ink && x.w > 20 && x.h > 10), JSON.stringify(r.cells[0]));
  check('every cell of every line has text: no gap in any row', r.rows.every(row => row.length === 4 && row.every(t => t.length > 1 && !/^[-\u2013\u2014\u2212]$/.test(t))), JSON.stringify(r.rows));
  await ctx.close();
}

// ── 5c. the title between a thick rule and a thin one; the foot; the page's artwork in the slots ──
for (const width of [1280, 390]) {
  const { ctx, page } = await open(`${DEMO}?theme=light&register=quiet`, width === 390 ? { width: 390, height: 844, touch: true } : {});
  await ready(page);
  const r = await page.evaluate(() => {
    const c = document.querySelector('#card');
    const band = c.querySelector('.sg-ic-titleband'), pub = c.querySelector('.sg-ic-pub'), head = c.querySelector('.sg-ic-head');
    const bs = getComputedStyle(band), ps = getComputedStyle(pub);
    const seal = c.querySelector('.sg-ic-seal'), text = c.querySelector('.sg-ic-seal-text'), mark = c.querySelector('.sg-ic-seal-mark');
    const rules = [...c.querySelectorAll('.sg-ic-rule')], border = c.querySelector('.sg-ic-border');
    const R = e => e.getBoundingClientRect();
    const ruleAbove = R(rules.at(-1).querySelector('hr'));
    const qr = mark.querySelector('.sg-qr-plate') ?? mark.firstElementChild;
    const hr = border.querySelector('hr');
    return {
      top: parseFloat(bs.borderTopWidth), bottom: parseFloat(bs.borderBottomWidth), topStyle: bs.borderTopStyle, bottomStyle: bs.borderBottomStyle,
      caps: ps.textTransform, track: parseFloat(ps.letterSpacing), text: pub.textContent, pubTop: R(pub).top, pubBottom: R(pub).bottom, bandTop: R(band).top, bandBottom: R(band).bottom, headTop: R(head).top,
      textRect: [R(text).left, R(text).right, R(text).top], markRect: [R(mark).left, R(mark).right, R(mark).top], sealTop: R(qr).top, qrBottom: R(qr).bottom,
      gapAbove: R(qr).top - ruleAbove.bottom, gapBelow: R(hr).top - R(seal).bottom, sealBottomToBorder: R(hr).top - R(qr).bottom,
      hairs: c.querySelectorAll('hr.sg-ic-hair').length, hairH: getComputedStyle(hr).borderTopWidth, hairStyle: getComputedStyle(hr).borderTopStyle,
      cardRight: R(c).right, sealRight: R(mark).right,
      label: c.querySelector('.sg-ic').getAttribute('aria-labelledby'), labelText: document.getElementById(c.querySelector('.sg-ic').getAttribute('aria-labelledby'))?.textContent,
    };
  });
  const at = width === 390 ? '390 px' : 'desktop';
  check(`${at}: the title "${r.text}" sits in tracked capitals (${r.caps}, ${r.track.toFixed(1)} px spacing) between a ${r.top} px solid rule above and a ${r.bottom} px solid rule below`, r.top === 4 && r.bottom === 1 && r.topStyle === 'solid' && r.bottomStyle === 'solid' && r.caps === 'uppercase' && r.track > 2 && r.pubTop > r.bandTop + 4 && r.pubBottom < r.bandBottom - 1 && r.headTop >= r.bandBottom - 0.5, JSON.stringify(r).slice(0, 260));
  check(`${at}: the foot has the code and the address on the left and the seal on the right (text ${Math.round(r.textRect[0])} to ${Math.round(r.textRect[1])}, seal ${Math.round(r.markRect[0])} to ${Math.round(r.markRect[1])})`, r.textRect[1] <= r.markRect[0] + 1 && r.sealRight <= r.cardRight - 10, JSON.stringify([r.textRect, r.markRect, r.cardRight]));
  check(`${at}: clear space in the foot: ${r.gapAbove.toFixed(1)} px between the rule above and the seal's top, ${r.sealBottomToBorder.toFixed(1)} px between the seal's bottom and the border below`, r.gapAbove >= 16 && r.sealBottomToBorder >= 16, `${r.gapAbove} / ${r.sealBottomToBorder}`);
  check(`${at}: the default ornaments are plain hairlines (${r.hairs} of them, ${r.hairH} ${r.hairStyle}) and the card is named by its title`, r.hairs === 3 && r.hairH === '1px' && r.hairStyle === 'solid' && /title$/.test(r.label) && r.labelText === 'Cost card', `${r.hairs} ${r.hairH} ${r.label} ${r.labelText}`);
  if (width === 390) await page.screenshot({ path: shot('card-foot-390.png').pathname.replace(/^\/([A-Za-z]:)/, '$1'), fullPage: true });
  await ctx.close();
}
{
  const { ctx, page } = await open(`${DEMO}?theme=light&register=warm`);
  await ready(page);
  const r = await page.evaluate(() => {
    const c = document.querySelector('#dressed'), art = c.querySelector('.sg-ic');
    const hid = [...c.querySelectorAll(':scope > [slot]')].map(e => getComputedStyle(e).display);
    return {
      title: art.querySelector('.sg-ic-pub').textContent, titleSvg: art.querySelectorAll('.sg-ic-pub svg').length,
      ruleSvgs: art.querySelectorAll('[data-slot="rule"] svg').length, ruleHairs: art.querySelectorAll('[data-slot="rule"] hr').length,
      borderSvgs: art.querySelectorAll('[data-slot="border"] svg').length, borderHairs: art.querySelectorAll('[data-slot="border"] hr').length,
      seal: art.querySelectorAll('.sg-ic-seal-mark sg-seal').length, sealSvg: art.querySelectorAll('.sg-ic-seal-mark sg-seal svg').length, qr: art.querySelectorAll('sg-qr').length,
      hidden: hid, ariaHidden: [...art.querySelectorAll('[data-slot="rule"],[data-slot="border"]')].every(e => e.getAttribute('aria-hidden') === 'true'),
      state: c.cardState, plain: document.querySelector('#card').querySelectorAll('hr.sg-ic-hair').length,
    };
  });
  check('the page\'s artwork fills the slots: the rule art in both section places, the border art under the foot, the seal at the bottom right in place of the QR; the originals are not shown twice', r.state === 'drawn' && r.ruleSvgs === 2 && r.ruleHairs === 0 && r.borderSvgs === 1 && r.borderHairs === 0 && r.seal === 1 && r.sealSvg === 1 && r.qr === 0 && r.hidden.every(d => d === 'none') && r.ariaHidden, JSON.stringify(r));
  check('an empty slot leaves the plain hairlines (the first card keeps three, the dressed one none)', r.plain === 3);
  // words in a slot are linted: a second-person word in the title slot refuses the card
  const bad = await page.evaluate(async () => {
    const c = document.querySelector('#dressed');
    c.querySelector('[slot="title"]').textContent = 'Your cost card';
    c.data = structuredClone(c.data);
    await new Promise(r => setTimeout(r, 50));
    return { invalid: c.dataset.invalid, line: c.querySelector('.sg-ic-refused')?.textContent.trim(), hit: c.lint.hits.map(h => h.where).join('|') };
  });
  check('a second-person word in the title slot refuses the card (the words of every slot are read)', bad.invalid === 'second-person' && bad.line === 'This card could not be shown.' && /title slot/.test(bad.hit), JSON.stringify(bad));
  await ctx.close();
}

// ── 6. print: A6 and A4 are one page each ──
/** The number of pages in a PDF's bytes: page objects, not the page tree. */
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page(?![a-zA-Z])/g) || []).length;
if (engine === 'chromium') {
  const { ctx, page } = await open(`${RENDER}?mode=a6&register=warm&theme=light`, { width: 800, height: 900 });
  await ready(page);
  const a6 = await page.pdf({ format: 'A6', printBackground: true });
  await writeFile(shot('issue-a6.pdf'), a6);
  const n6 = pdfPages(a6);
  check(`print A6: the fixture is exactly one page (${n6} counted, ${a6.length} bytes)`, n6 === 1, String(n6));
  const a4 = await page.pdf({ format: 'A4', printBackground: true });
  await writeFile(shot('issue-a4.pdf'), a4);
  const n4 = pdfPages(a4);
  check(`print A4: the fixture is exactly one page (${n4} counted, ${a4.length} bytes)`, n4 === 1, String(n4));
  // the control: a document that is two pages long is counted as two, so the counter could have said otherwise
  await page.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'break-before: page; height: 20px'; d.textContent = 'second page'; document.body.append(d); });
  const two = pdfPages(await page.pdf({ format: 'A6', printBackground: true }));
  check('control: the page counter reads 2 for the same card plus a forced page break', two === 2, String(two));
  // what the print sheet shows: the punch mark on A6, black on white, no sideways spill
  await page.emulateMedia({ media: 'print' });
  const p = await page.evaluate(() => {
    const art = document.querySelector('#card .sg-ic');
    const before = getComputedStyle(art, '::before');
    const cs = getComputedStyle(document.querySelector('#card'));
    return { content: before.content, bg: before.backgroundImage.slice(0, 18), top: before.insetBlockStart ?? before.top, paper: cs.backgroundColor, ink: getComputedStyle(art).color, fs: getComputedStyle(art).fontSize };
  });
  check('print: the punch mark is a drawn ring (a gradient, not a radius) at the top left, on white paper with black ink', p.bg.startsWith('radial-gradient') && p.paper === 'rgb(255, 255, 255)' && p.ink === 'rgb(0, 0, 0)', JSON.stringify(p));
  await page.setViewportSize({ width: 397, height: 559 }); // an A6 page is 105 mm wide: the print layout below 150 mm
  await page.waitForTimeout(150);
  const t = await page.evaluate(() => {
    const pt = e => parseFloat(getComputedStyle(e).fontSize) * 0.75;
    const words = [...document.querySelectorAll('#card .sg-ic-word')].map(pt), metas = [...document.querySelectorAll('#card .sg-ic-meta')].map(pt);
    const none = document.querySelector('#card .sg-ic-none'), cs = getComputedStyle(none);
    return { words: Math.min(...words), nWords: words.length, metas: Math.min(...metas), none: cs.color, wins: document.querySelectorAll('#card .sg-ic-line:first-child dd').length };
  });
  check(`print A6 (397 px wide): the up and down word is ${t.words.toFixed(2)} pt at its smallest (${t.nWords} of them) and the date under a level ${t.metas.toFixed(2)} pt: 7 pt or more; the card carries four windows`, t.words >= 7 && t.metas >= 7 && t.wins === 4, JSON.stringify(t));
  // control: the same measure in the A4 layout reads larger, so it does follow the page width
  await page.setViewportSize({ width: 800, height: 900 }); await page.waitForTimeout(150);
  const big = await page.evaluate(() => Math.min(...[...document.querySelectorAll('#card .sg-ic-word')].map(e => parseFloat(getComputedStyle(e).fontSize) * 0.75)));
  check(`control: at A4 width the same word is ${big.toFixed(2)} pt, so the A6 reading is the A6 layout`, big > t.words + 1, String(big));
  check('print: "no figure" is a dark grey on the white paper whatever the screen theme (rgb(89, 89, 89), 7:1)', t.none === 'rgb(89, 89, 89)', t.none);
  await ctx.close();
}
if (engine === 'chromium') {
  // the consumer's own fixture, also with four windows, fits one A6 page and one A4 page
  const { ctx, page } = await open(`${RENDER}?mode=a6&register=warm&theme=light&src=./fixtures/issue.joinery.json&forbid=Wright`, { width: 800, height: 900 });
  await ready(page);
  const st = await page.evaluate(() => document.querySelector('#card').cardState);
  const a6 = await page.pdf({ format: 'A6', printBackground: true });
  const a4 = await page.pdf({ format: 'A4', printBackground: true });
  check(`print: the consumer's fixture (four windows, null levels, two not-yet lines) is one A6 page (${pdfPages(a6)}) and one A4 page (${pdfPages(a4)}), and is drawn`, st === 'drawn' && pdfPages(a6) === 1 && pdfPages(a4) === 1, `${st} ${pdfPages(a6)} ${pdfPages(a4)}`);
  await ctx.close();
}

// ── 7. the picture: 1080 x 1350 ──
{
  const errors = [];
  const { ctx, page } = await open(`${RENDER}?mode=png&register=warm&theme=light`, { width: 1080, height: 1350, errors });
  await ready(page);
  await settle(page);
  const png = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: 1080, height: 1350 } });
  await writeFile(shot('issue-1080x1350.png'), png);
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
  check(`the picture saved to .shots/issue-card/issue-1080x1350.png is ${w} x ${h}`, w === 1080 && h === 1350 && png.subarray(1, 4).toString() === 'PNG', `${w}x${h}`);
  const fit = await page.evaluate(() => {
    const host = document.querySelector('#card'), art = host.querySelector('.sg-ic');
    const frame = host.getBoundingClientRect();
    const out = [];
    for (const el of host.querySelectorAll('*')) {
      if (el.closest('.sg-ic-sr') || el.closest('svg')) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      if (r.left < frame.left - 0.5 || r.right > frame.right + 0.5 || r.top < frame.top - 0.5 || r.bottom > frame.bottom + 0.5) out.push(`${el.className || el.tagName} ${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}`);
    }
    return { frame: [frame.width, frame.height], scroll: [art.scrollWidth, art.scrollHeight, art.clientWidth, art.clientHeight], size: host.dataset.pngSize, out, docW: document.documentElement.scrollWidth, docH: document.documentElement.scrollHeight, font: getComputedStyle(art).fontSize };
  });
  check('the picture frame is 1080 x 1350 and the card fills exactly it', fit.frame[0] === 1080 && fit.frame[1] === 1350, fit.frame.join('x'));
  check(`nothing overflows the frame: no element outside it, no scroll inside it (type ${fit.font})`, fit.out.length === 0 && fit.scroll[1] <= fit.scroll[3] + 1 && fit.scroll[0] <= fit.scroll[2] + 1 && fit.docW <= 1080 && fit.docH <= 1350, JSON.stringify(fit));
  // the QR in the picture reads back to the verify address
  const dec = await page.evaluate(async b64 => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height); return { w: d.width, h: d.height, data: [...d.data] };
  }, png.toString('base64'));
  const code = jsQR(Uint8ClampedArray.from(dec.data), dec.w, dec.h);
  check('the QR in the picture decodes to the verify address', code?.data === 'https://cards.example/c/BK-BAK-ENG-2611', code?.data ?? 'no code found');
  const fig = await page.evaluate(() => [...document.querySelectorAll('#card .sg-ic-num, #card .sg-ic-fig:not(.sg-ic-none)')].map(e => parseFloat(getComputedStyle(e).fontSize)));
  check(`the picture's figures are large for a phone to hold (smallest ${Math.min(...fig).toFixed(0)} px, about ${(Math.min(...fig) * 390 / 1080).toFixed(0)} px when a 390 px screen shows the whole picture)`, Math.min(...fig) >= 29, String(Math.min(...fig)));
  const ph = await page.evaluate(() => ({ tags: document.querySelectorAll('#card .sg-ic-ph').length, demo: document.querySelector('#card').hasAttribute('demo') }));
  check('the render page marks no placeholder by default (a naive screenshot is clean); ?demo=1 is how the fixture\'s own page opts in', ph.tags === 0 && !ph.demo, JSON.stringify(ph));
  const src = await page.evaluate(() => { const e = [...document.querySelectorAll('#card .sg-ic-src')].map(x => parseFloat(getComputedStyle(x).fontSize)), b = parseFloat(getComputedStyle(document.querySelector('#card .sg-ic')).fontSize); return { src: Math.min(...e), base: b }; });
  check(`the picture's source lines are the base size (${src.src.toFixed(1)} px of a ${src.base.toFixed(1)} px base: about ${(src.src * 390 / 1080).toFixed(1)} px when a 390 px screen shows the whole picture)`, Math.abs(src.src - src.base) < 0.5, JSON.stringify(src));
  const v = await axe(page);
  check('axe on the picture page: 0 violations', !v.length, v.join('; '));
  check('no console or page errors on the picture page', !errors.length, errors.join(' | '));
  await ctx.close();
  // the consumer's fixture, rendered as the picture with four windows: nothing outside the frame, by element
  {
    const q = await open(`${RENDER}?mode=png&register=warm&theme=light&src=./fixtures/issue.joinery.json&forbid=Wright`, { width: 1080, height: 1350 });
    await ready(q.page); await settle(q.page);
    const f2 = await q.page.evaluate(() => {
      const host = document.querySelector('#card'), art = host.querySelector('.sg-ic'), frame = host.getBoundingClientRect(), out = [];
      for (const el of host.querySelectorAll('*')) {
        if (el.closest('.sg-ic-sr') || el.closest('svg')) continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        if (r.left < frame.left - 0.5 || r.right > frame.right + 0.5 || r.top < frame.top - 0.5 || r.bottom > frame.bottom + 0.5) out.push(`${el.className || el.tagName} ${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}`);
      }
      // a figure cell that is wider than its column would spill sideways inside the frame
      const spill = [...host.querySelectorAll('.sg-ic-w dd')].filter(d => d.scrollWidth > d.clientWidth + 1).map(d => d.textContent.trim().slice(0, 20));
      return { state: host.cardState, size: host.dataset.pngSize, out, spill, over: art.scrollHeight - art.clientHeight, fig: Math.min(...[...host.querySelectorAll('.sg-ic-num, .sg-ic-fig')].map(e => parseFloat(getComputedStyle(e).fontSize))) };
    });
    check(`the consumer's fixture as the picture (type ${f2.size} px): nothing outside the frame, no cell spills sideways, nothing scrolls inside it`, f2.state === 'drawn' && f2.out.length === 0 && f2.spill.length === 0 && f2.over <= 1, JSON.stringify(f2));
    await q.page.screenshot({ path: shot('issue-joinery-1080x1350.png').pathname.replace(/^\/([A-Za-z]:)/, '$1'), clip: { x: 0, y: 0, width: 1080, height: 1350 } });
    await q.ctx.close();
  }
  // a long card still fits: the frame shrinks the type, never the frame
  const long = await openHtml('long', `<!doctype html><html lang="en" data-register="warm"><head><meta charset="utf-8"><link rel="stylesheet" href="/packages/tokens/fonts.css"><link rel="stylesheet" href="/packages/tokens/tokens.css"><link rel="stylesheet" href="/packages/components/hand/hand.css"><link rel="stylesheet" href="/packages/components/qr/qr.css"><link rel="stylesheet" href="/packages/components/issue-card/issue-card.css"><script type="module" src="/packages/components/issue-card/issue-card.js"></script></head><body style="margin:0"><sg-issue-card id="card" data-render="png"></sg-issue-card></body></html>`, { width: 1080, height: 1350 });
  await long.page.evaluate(async () => {
    const d = await (await fetch('/packages/components/issue-card/fixtures/issue.json')).json();
    for (let i = 0; i < 3; i++) d.lines.push({ ...d.lines[i], id: 'x' + i, label: d.lines[i].label + ' (second series)' });
    document.querySelector('#card').data = d;
  });
  await long.page.waitForFunction(() => document.querySelector('#card').dataset.pngSize);
  await long.page.evaluate(() => document.fonts.ready);
  await long.page.waitForTimeout(200);
  const l = await long.page.evaluate(() => { const a = document.querySelector('#card .sg-ic'); return { size: document.querySelector('#card').dataset.pngSize, over: a.scrollHeight - a.clientHeight, lines: a.querySelectorAll('.sg-ic-line').length }; });
  check(`a seven-line card is fitted into the same frame by a smaller type (${l.size} px, ${l.over} px over)`, l.lines === 7 && l.over <= 1 && +l.size < 40, JSON.stringify(l));
  await long.ctx.close();
}

// ── 8. a card of the wrong shape is refused in plain words, never half drawn ──
{
  const { ctx, page } = await open(`${DEMO}`);
  await ready(page);
  const r = await page.evaluate(async () => {
    const c = document.querySelector('#card'), d = structuredClone(c.data); delete d.seal; delete d.lines[1].y1;
    const ev = new Promise(res => c.addEventListener('sg-issue-card-refused', e => res(e.detail), { once: true }));
    c.data = d;
    const detail = await ev;
    return { invalid: c.dataset.invalid, text: c.innerText, hasCard: !!c.querySelector('.sg-ic'), errors: detail.errors, detail: detail.detail };
  });
  check('a card with no seal is refused: data-invalid="shape", the same one plain line (no field named), nothing of the card; the faults are in the event', r.invalid === 'shape' && r.text.trim() === 'This card could not be shown.' && !r.hasCard && r.errors.length === 3 && r.errors.some(e => /seal/.test(e)) && r.errors.some(e => /1 year window is missing/.test(e)), JSON.stringify([r.text, r.errors]));
  await ctx.close();
}

// ── 9. scripts off: the page still reads, says why the cards are not drawn, and points at the data ──
{
  const { ctx, page } = await open(DEMO, { js: false });
  await page.waitForLoadState('load');
  const r = await page.evaluate(() => ({
    h1: document.querySelector('h1')?.textContent, ns: document.querySelector('noscript')?.textContent.trim().slice(0, 60), body: document.body.innerText.length,
    noscriptShown: !!document.querySelector('.note a[href$="issue.json"]'), cards: document.querySelectorAll('.sg-ic').length, titles: [...document.querySelectorAll('h2.demo-h')].length,
  }));
  check('with scripts off the demo page still reads: its headings and notes, a plain sentence about why no card is drawn and links to the data', r.h1 === 'Issue card' && r.noscriptShown && r.cards === 0 && r.titles === 4 && r.body > 1500, JSON.stringify(r));
  await ctx.close();
  const v = await axeNoJs(DEMO);
  check('axe on the page as a browser without JavaScript builds it: 0 violations', !v.length, v.join('; '));
}

if (BREAK) {
  // a planted fault the tests must see: a second-person word the lint could miss if it read only the data
  const { ctx, page } = await open(`${DEMO}`);
  await ready(page);
  const r = await page.evaluate(() => { const c = document.querySelector('#card'); c.querySelector('.sg-ic-method').textContent = 'Check your copy'; return c.innerText; });
  check('--break: a second-person word planted in the finished card is found by the word reader', findSecondPerson(r).length === 0, 'expected red');
  await ctx.close();
}

await done({ expectRed: BREAK });
