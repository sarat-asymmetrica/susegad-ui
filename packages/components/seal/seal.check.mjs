// Browser checks for <sg-seal>: every register in light and dark at desktop and phone width, no sideways scroll,
// axe, the ring's text really sits inside its band (each glyph's centre measured, not assumed), the ink meets 4.5:1
// on the page's own surface, nothing animates, hostile strings stay text, a bad seal says so and draws nothing,
// and the icons: a 512 px PNG of each written to .shots/seal/, sized, with the maskable one solid to its corners
// and its ink inside the 80% safe circle. The safe-circle probe is run on the ordinary icon too, to show it can fail.
//
//   node packages/components/seal/seal.check.mjs

import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { harness, settle } from '../../../tools/lib/component-check.mjs';
import { sidewaysScroll } from '../../../tools/lib/overflow.mjs';

const { check, open, openHtml, axe, done } = await harness();
const DEMO = '/packages/components/seal/demo.html';
const OUT = new URL('../../../.shots/seal/', import.meta.url);
await mkdir(OUT, { recursive: true });
const shot = (name) => new URL(name, OUT).pathname.replace(/^\/([A-Za-z]:)/, '$1').replaceAll('%20', ' ');

/** Where every glyph of every ring text sits, in the seal's own 200 x 200 box: its centre's distance from the middle. */
const glyphRadii = page => page.evaluate(() => [...document.querySelectorAll('sg-seal')].map(host => {
  const svg = host.querySelector('svg');
  const out = [];
  for (const t of svg.querySelectorAll('text')) {
    const n = t.getNumberOfChars();
    const onPath = !!t.querySelector('textPath');
    for (let i = 0; i < n; i++) {
      if (t.textContent[i] === ' ') continue;
      const e = t.getExtentOfChar(i);
      out.push({ onPath, r: Math.hypot(e.x + e.width / 2 - 100, e.y + e.height / 2 - 100) });
    }
  }
  return { label: svg.getAttribute('aria-label'), glyphs: out, count: out.length };
}));

for (const theme of ['light', 'dark']) for (const width of [1280, 390]) for (const register of ['quiet', 'warm', 'playful']) {
  const tag = `${register} ${theme} ${width} px`;
  const { ctx, page, errors } = await open(`${DEMO}?register=${register}&theme=${theme}`, { width });
  await page.waitForFunction(r => [...document.querySelectorAll('sg-seal')].every(e => e.dataset.skin), register);
  await settle(page);
  const o = await sidewaysScroll(page, width);
  check(`${tag}: the page does not scroll sideways`, o.scrollWidth <= width, String(o.scrollWidth));
  check(`${tag}: no console or page errors`, !errors.length, errors.join(' | '));
  const facts = await page.evaluate(() => [...document.querySelectorAll('sg-seal')].map(e => {
    const s = e.querySelector('svg');
    return { role: s?.getAttribute('role'), name: s?.getAttribute('aria-label') ?? '', invalid: e.hasAttribute('data-invalid'), w: e.getBoundingClientRect().width };
  }));
  check(`${tag}: ${facts.length} seals, each an svg role=img whose name starts "Seal:"`, facts.every(f => f.role === 'img' && f.name.startsWith('Seal: ')), JSON.stringify(facts.filter(f => f.role !== 'img').slice(0, 2)));
  check(`${tag}: every seal fits the page width`, facts.every(f => f.w <= width), `max ${Math.max(...facts.map(f => f.w))}`);
  const moving = await page.evaluate(() => ({ anims: document.getAnimations().length, smil: document.querySelectorAll('sg-seal animate, sg-seal set, sg-seal animateTransform').length }));
  check(`${tag}: nothing animates (still in every register)`, moving.anims === 0 && moving.smil === 0, JSON.stringify(moving));
  const v = await axe(page);
  check(`${tag}: axe finds no violations`, !v.length, v.join('; '));

  if (width === 1280) {
    const rings = await glyphRadii(page);
    const bad = [];
    for (const r of rings) {
      if (!r.count) bad.push(`${r.label}: no glyphs`);
      for (const g of r.glyphs) {
        if (g.onPath ? !(g.r > 56 && g.r < 88.5) : !(g.r < 56)) bad.push(`${r.label}: glyph at ${g.r.toFixed(1)}`);
      }
    }
    check(`${tag}: every glyph's centre is inside its band (ring text between the rules, middle text inside the inner rule)`, !bad.length, `${rings.length} seals; ${bad.slice(0, 2).join(' | ')}`);

    // the ink against the page's own surface
    const ratio = await page.evaluate(() => {
      const rgb = c => { const k = document.createElement('canvas').getContext('2d'); k.fillStyle = c; k.fillRect(0, 0, 1, 1); return [...k.getImageData(0, 0, 1, 1).data].slice(0, 3); };
      const lum = ([r, g, b]) => { const f = x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      const ink = rgb(getComputedStyle(document.querySelector('sg-seal svg text')).fill);
      const bg = rgb(getComputedStyle(document.body).backgroundColor);
      const [a, b] = [lum(ink), lum(bg)].sort((x, y) => y - x);
      return { ratio: (a + 0.05) / (b + 0.05), ink, bg };
    });
    check(`${tag}: the ink is 4.5:1 or more on the page surface`, ratio.ratio >= 4.5, `${ratio.ratio.toFixed(2)} (ink ${ratio.ink}, surface ${ratio.bg})`);

    // screenshots to look at
    if ((register === 'quiet' && theme === 'light') || (register === 'warm' && theme === 'dark') || register === 'playful') {
      await page.screenshot({ path: shot(`seal-${register}-${theme}-${width}.png`), fullPage: true });
    }
  } else if (register === 'quiet' || register === 'playful') {
    if (theme === 'light') await page.screenshot({ path: shot(`seal-${register}-${theme}-${width}.png`), fullPage: true });
  }
  await ctx.close();
}

// 390 px dark warm too, for the contact sheet
{
  const { ctx, page } = await open(`${DEMO}?register=warm&theme=dark`, { width: 390 });
  await page.waitForFunction(() => [...document.querySelectorAll('sg-seal')].every(e => e.dataset.skin));
  await page.screenshot({ path: shot('seal-warm-dark-390.png'), fullPage: true });
  await ctx.close();
}

// reduced motion: still, and the same seal
{
  const { ctx, page } = await open(`${DEMO}?register=playful`, { reduced: true });
  await page.waitForFunction(() => [...document.querySelectorAll('sg-seal')].every(e => e.dataset.skin));
  const n = await page.evaluate(() => document.getAnimations().length);
  check('reduced motion: still, no animations', n === 0, String(n));
  await ctx.close();
}

// hostile strings stay text; a bad seal draws nothing and says so
{
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><link rel="stylesheet" href="/packages/tokens/tokens.css"><link rel="stylesheet" href="/packages/components/seal/seal.css"></head><body>
  <sg-seal id="evil" name="&lt;img src=x onerror=&quot;window.__pwned=1&quot;&gt;&lt;script&gt;window.__pwned=2&lt;/script&gt;" date="2026-12-02" number="&quot;&gt;&lt;svg onload=window.__pwned=3&gt;" hash="a1b2c3d4"></sg-seal>
  <sg-seal id="bad" name="No hash here" date="2026-12-02" number="1"></sg-seal>
  <script type="module">import '/packages/components/seal/seal.js'; window.__ready2 = true;</script></body></html>`;
  const { ctx, page, errors } = await openHtml('seal-hostile', html);
  await page.waitForFunction(() => window.__ready2 && [...document.querySelectorAll('sg-seal')].every(e => e.dataset.skin), null, { timeout: 10000 });
  const r = await page.evaluate(() => ({
    pwned: window.__pwned ?? null,
    scripts: document.querySelectorAll('sg-seal script, sg-seal img').length,
    handlers: [...document.querySelectorAll('sg-seal *')].filter(e => [...e.attributes].some(a => /^on/i.test(a.name))).length,
    label: document.querySelector('#evil svg')?.getAttribute('aria-label'),
    badSvg: !!document.querySelector('#bad svg'), badInvalid: document.querySelector('#bad').hasAttribute('data-invalid'),
    badShown: getComputedStyle(document.querySelector('#bad')).display,
  }));
  check('hostile name and number: nothing runs, no script/img/handler elements', r.pwned === null && r.scripts === 0 && r.handlers === 0, JSON.stringify(r));
  check('hostile name: the words are still in the accessible name, as text', r.label?.includes('<img src=x') && r.label.includes('<script>'), r.label);
  check('a seal missing its hash draws nothing and is marked invalid', !r.badSvg && r.badInvalid && r.badShown === 'none', JSON.stringify(r));
  await ctx.close();
}

// icons: PNGs from the browser
{
  const { ctx, page, errors } = await open(DEMO);
  const png = (maskable) => page.evaluate(async maskable => {
    const { toIcon } = await import('/packages/components/seal/seal.core.js');
    const svg = toIcon({ name: 'Casa Exemplo', date: '2026-12-02', number: '0042', hash: 'a1b2c3d4e5f60718', size: 512, maskable });
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();
    const c = document.createElement('canvas'); c.width = c.height = 512;
    c.getContext('2d').drawImage(img, 0, 0, 512, 512);
    return c.toDataURL('image/png').split(',')[1];
  }, maskable);
  const files = {};
  for (const maskable of [false, true]) {
    const buf = Buffer.from(await png(maskable), 'base64');
    const name = maskable ? 'seal-icon-maskable-512.png' : 'seal-icon-512.png';
    await writeFile(shot(name), buf);
    files[maskable ? 'maskable' : 'any'] = buf;
  }
  const info = Object.fromEntries(await Promise.all(Object.entries(files).map(async ([k, b]) => [k, await sharp(b).metadata()])));
  check('icon: the ordinary PNG is 512 x 512', info.any.width === 512 && info.any.height === 512, `${info.any.width}x${info.any.height}`);
  check('icon: the maskable PNG is 512 x 512', info.maskable.width === 512 && info.maskable.height === 512, `${info.maskable.width}x${info.maskable.height}`);

  const raw = async b => ({ ...(await sharp(b).ensureAlpha().raw().toBuffer({ resolveWithObject: true })).info, data: (await sharp(b).ensureAlpha().raw().toBuffer()) });
  const m = await raw(files.maskable), a = await raw(files.any);
  const px = (im, x, y) => { const i = (y * im.width + x) * im.channels; return [im.data[i], im.data[i + 1], im.data[i + 2], im.data[i + 3]]; };
  const corners = [[0, 0], [511, 0], [0, 511], [511, 511], [3, 3], [508, 508]];
  check('icon: the maskable one has no transparent pixels at the corners', corners.every(([x, y]) => px(m, x, y)[3] === 255), corners.map(([x, y]) => px(m, x, y)[3]).join(','));
  let transparent = 0;
  for (let i = 3; i < m.data.length; i += 4) if (m.data[i] < 255) transparent++;
  check('icon: the maskable one has no transparent pixel anywhere', transparent === 0, String(transparent));
  check('icon: the ordinary one has transparent corners (so the probe above could fail)', a.data[3] === 0 && px(a, 511, 511)[3] === 0, `alpha ${px(a, 0, 0)[3]}`);
  const cream = px(m, 0, 0);
  check('icon: the maskable background is the cream token', cream[0] === 0xF1 && cream[1] === 0xED && cream[2] === 0xE4, cream.join(','));

  // ink beyond the 80% safe circle (radius 204.8 of 512), measured as pixels unlike the cream
  const beyond = im => {
    let n = 0, far = 0;
    for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) {
      const p = px(im, x, y);
      const unlike = p[3] > 40 && (Math.abs(p[0] - 0xF1) + Math.abs(p[1] - 0xED) + Math.abs(p[2] - 0xE4) > 60);
      if (!unlike) continue;
      const d = Math.hypot(x + 0.5 - 256, y + 0.5 - 256);
      if (d > 0.4 * 512 + 1) n++;
      far = Math.max(far, d);
    }
    return { n, far: +far.toFixed(1) };
  };
  const bm = beyond(m), ba = beyond(a);
  check('icon: no ink of the maskable one lies outside the safe circle', bm.n === 0, `farthest ink ${bm.far} px of 204.8`);
  check('icon: the same probe finds ink outside it on the ordinary icon (the probe can fail)', ba.n > 0, `farthest ink ${ba.far} px`);
  check('icon page: no errors', !errors.length, errors.join(' | '));
  await ctx.close();
}

await done();
