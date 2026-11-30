// Browser checks for Pataka that a Node test cannot reach:
//
//   node packages/scenes/pataka/pataka.check.mjs
//
// 1. the still (reduced motion) has words printed on it, in warm and playful, on the banner and on pennants, light and dark:
//    the same still with other captions is a different picture (a cloth with no print is the same picture whatever it is told);
// 2. in dark, the caption ink holds 4.5:1 against the cloth beside it, in every register, at 390 px, on the banner;
//    the cloth is found in the pixels (bright cream against a dark shore) and the ink is the darkest 2% of its middle band;
// 3. the page draws its print where its own model says it is (tools/print-check.mjs, the page's window.__printCheck): on the banner
//    and on the pennants, warm and playful;
// 4. no console errors, and axe on the page the harness draws.
//
// Each was watched failing first (see the commit): 1 on the still that gathered the cloth, 2 on the whole-frame dusk wash.

import { harness } from '../../../tools/lib/component-check.mjs';
import { ratio } from '../../../tools/lib/contrast.mjs';
import { runPrintCheck } from '../../../tools/print-check.mjs';

const s = await harness();
const { check } = s;
const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** In the page: find the lit cloth in the canvas and read its colour and the darkest ink in its middle band. */
const readCloth = () => {
  const cv = window.__piece.shadowRoot.querySelector('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
  const { width: w, height: h } = cv, d = g.getImageData(0, 0, w, h).data;
  const bright = i => d[i] > 170 && d[i + 1] > 160 && d[i + 2] > 120;
  const rows = new Uint16Array(h), cols = new Uint16Array(w);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (bright((y * w + x) * 4)) { rows[y]++; cols[x]++; }
  const first = (a, n) => { for (let i = 0; i < a.length; i++) if (a[i] > n) return i; return -1; };
  const last = (a, n) => { for (let i = a.length - 1; i >= 0; i--) if (a[i] > n) return i; return -1; };
  const x0 = first(cols, 3), x1 = last(cols, 3), y0 = first(rows, 3), y1 = last(rows, 3);
  if (x0 < 0 || y0 < 0 || x1 - x0 < 40 || y1 - y0 < 10) return null;
  // the middle band of the cloth: clear of the saffron rule, the hem and the ropes
  const bx0 = Math.round(x0 + (x1 - x0) * 0.15), bx1 = Math.round(x1 - (x1 - x0) * 0.15), by0 = Math.round(y0 + (y1 - y0) * 0.25), by1 = Math.round(y0 + (y1 - y0) * 0.65);
  const px = [];
  for (let y = by0; y < by1; y++) for (let x = bx0; x < bx1; x++) { const i = (y * w + x) * 4; px.push([d[i], d[i + 1], d[i + 2]]); }
  const L = p => 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2];
  px.sort((a, b) => L(a) - L(b));
  const mean = list => list.reduce((a, p) => [a[0] + p[0] / list.length, a[1] + p[1] / list.length, a[2] + p[2] / list.length], [0, 0, 0]);
  const ink = mean(px.slice(0, Math.max(1, Math.floor(px.length * 0.02))));
  const cloth = px[Math.floor(px.length * 0.75)]; // the cloth beside the words
  return { ink, cloth, box: [x0, y0, x1, y1], w, h };
};

// 1: the still is printed
const STILL = { carrier: 'banner' };
for (const [carrier, caps] of [['banner', ['Welcome to the feast', 'Sorpotel and sannas']], ['pennants', ['Welcome', 'Sit down']]]) {
  for (const register of ['warm', 'playful']) {
    for (const theme of ['light', 'dark']) {
      const p = await s.scene('pataka', { register, theme, reduced: true, carrier, captions: caps[0], seed: 1 });
      await p.wait(400);
      await p.snap('a');
      await p.page.evaluate(c => window.__piece.setAttribute('captions', c), caps[1]);
      await p.wait(900);
      await p.snap('b');
      const diff = await p.changed('a', 'b');
      check(`the still is printed: ${register} ${carrier} ${theme}, reduced motion (other words, other picture)`, diff > 0.004, `${(diff * 100).toFixed(2)}% of the canvas differs`);
      if (theme === 'dark' && carrier === 'banner') {
        const r = await p.page.evaluate(readCloth);
        check(`the still has dark ink inside the cloth: ${register} dark, reduced motion`, !!r && r.ink[0] < 80 && lum(...r.cloth) > 170, r ? `cloth ${r.cloth.map(Math.round)}, ink ${r.ink.map(Math.round)}` : 'no lit cloth found');
      }
      await p.close();
    }
  }
}

// 2: contrast in dark, at a phone's width
for (const register of ['quiet', 'warm', 'playful']) {
  const p = await s.scene('pataka', { register, theme: 'dark', width: 390, height: 800, ...STILL, captions: 'Welcome to the feast', seed: 1, reduced: true });
  await p.wait(900);
  const r = await p.page.evaluate(readCloth);
  const c = r ? ratio(r.cloth, r.ink) : 0;
  check(`caption contrast in dark at 390 px: ${register} holds 4.5:1`, c >= 4.5, r ? `${c.toFixed(2)}:1 (cloth ${r.cloth.map(Math.round)}, ink ${r.ink.map(Math.round)})` : 'no lit cloth found');
  check(`no console errors (${register} dark)`, p.errors.length === 0, p.errors.join(' | '));
  if (register === 'warm') {
    const v = await s.axe(p.page);
    check('axe: no violations on the warm dark page', v.length === 0, v.join('; '));
  }
  await p.close();
}

// 3: the print is where the model says
for (const [label, query] of [
  ['banner, warm', 'register=warm&seed=1'],
  ['pennants, playful', 'register=playful&carrier=pennants&captions=Welcome|Come in|Sit down|Cold drink&seed=3'],
]) {
  const errors = [];
  const { ctx, page } = await s.open(`/packages/scenes/pataka/demo.html?${query}`, { width: 1280, height: 900, errors });
  const lines = [];
  const run = await runPrintCheck(page, { log: l => lines.push(l) });
  check(`print-check: the print lies on the cloth where the model puts it (${label})`, run.ok, `${run.samples.length} samples; ${lines.filter(l => /FAIL/.test(l)).slice(0, 2).join(' | ') || lines[1]}`);
  check(`no page errors (print-check, ${label})`, !errors.length, errors.join(' | '));
  await ctx.close();
}

await s.done();
