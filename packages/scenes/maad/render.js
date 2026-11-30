// Maad: the canvas renderer. The palms are drawn by packages/palm (draw.js); the backdrop, the gust's marks, the
// loose leaflets and the koel are ported from the lab's palm sketch (lab/sketches/palm/main.js).
//
// How the frame is kept cheap. The backdrop and every palm at rest are painted once into layers. A palm no gust
// is near is a picture (baked, blitted). A palm in the wind is repainted into its own small bitmap, every second to
// fourth frame by how hard it blows (it sways slowly, 30 fps is plenty). The first paint is spread over slices of time and tells the element
// when it is ready; the governor thins the leaflets and drops the brush marks when frames run slow; and a still
// or a quiet shore is drawn once and then not at all.

import { stage, paper, hatch, wash, ink, rng, N, clamp, lerp, TAU, rgba, ellipse } from '../../engine/index.js';
import { readColors } from '../../core/colors.js';
import { posePalm, looseBits, koelFlight } from '../../palm/palm.js';
import { drawCoconut, PAPER, INK, WARM } from '../../palm/draw.js';
import { W, H, calmWind, palmBox as box } from './model.js';

const BLUE = '#2a4596';

// ── Backdrop: paper, dusk sky, a calm sea, sand ───────────────────────────

function backdrop(g, { reg, sunSide, horizon, sandY, seed }) {
  const key = typeof seed === 'number' ? seed : [...String(seed)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
  paper(g, W, H, { base: PAPER, seed: key, vignette: 0.05, mottle: reg === 'quiet' ? 0.03 : 0.06 });
  const sunX = sunSide < 0 ? W * 0.18 : W * 0.82, sunY = horizon - H * 0.03, sunR = W * 0.05;
  if (reg !== 'quiet') {
    const hz = g.createRadialGradient(sunX, sunY, sunR * 0.6, sunX, sunY, W * 0.9);
    hz.addColorStop(0, rgba(WARM, reg === 'playful' ? 0.5 : 0.34)); hz.addColorStop(0.35, rgba(WARM, 0.12)); hz.addColorStop(1, rgba(WARM, 0));
    g.fillStyle = hz; g.fillRect(0, 0, W, H);
  }
  const glow = (x, y) => Math.exp(-((x - sunX) ** 2 + ((y - sunY) * 1.6) ** 2) / (2 * (W * 0.2) ** 2));
  const sky = [[0, 0], [W, 0], [W, horizon], [0, horizon]];
  hatch(g, sky, {
    angle: -0.025, spacing: 5.4, seg: [16, 64], gap: 0.5, width: 0.7, color: BLUE, alpha: 0.45, wobble: 0.8, seed: key * 3 + 1,
    density: (x, y) => clamp((0.1 + 0.9 * Math.pow(1 - y / horizon, 1.5)) * 0.7) * (1 - 0.96 * glow(x, y)),
  });
  // the sun
  g.save(); g.beginPath(); g.rect(0, 0, W, horizon); g.clip();
  wash(g, ellipse(sunX, sunY, sunR, sunR, { n: 64 }), { color: reg === 'quiet' ? '#efe5cc' : WARM, alpha: 0.95 });
  g.restore();
  // the sea: rows of short dashes, longer toward the shore, and a path of warm dashes under the sun
  const rr = rng(`sea:${seed}`);
  g.save(); g.lineCap = 'round'; g.strokeStyle = BLUE;
  for (let k = 0; k < 30; k++) {
    const u = k / 29, y = horizon + 2 + (sandY - horizon - 6) * Math.pow(u, 1.7);
    g.globalAlpha = lerp(0.35, 0.75, u); g.lineWidth = lerp(0.5, 1.2, u);
    g.beginPath();
    for (let x = rr() * 30 - 40; x < W + 40; x += lerp(8, 60, u) * rr.range(0.9, 1.9)) {
      const len = lerp(5, 46, u) * rr.range(0.5, 1.3);
      if (Math.abs(x - sunX) < lerp(10, W * 0.15, u) && reg !== 'quiet') continue;
      g.moveTo(x, y); g.lineTo(x + len, y + rr.range(-0.5, 0.5));
    }
    g.stroke();
    if (reg !== 'quiet') {
      g.strokeStyle = WARM; g.globalAlpha = 0.8; g.lineWidth = lerp(0.8, 1.6, u); g.beginPath();
      for (let x = sunX - lerp(10, W * 0.15, u); x < sunX + lerp(10, W * 0.15, u); x += lerp(6, 24, u) * rr.range(0.8, 1.6)) { const len = lerp(4, 26, u) * rr.range(0.4, 1.1); g.moveTo(x, y); g.lineTo(x + len, y); }
      g.stroke(); g.strokeStyle = BLUE;
    }
  }
  g.restore();
  // the sand, its edge, and flecks
  g.fillStyle = reg === 'quiet' ? rgba('#efe5cc', 0.7) : rgba('#d9c08a', 0.5);
  g.beginPath(); g.moveTo(0, sandY); g.lineTo(W, sandY + 4); g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill();
  ink(g, [[-5, sandY], [W * 0.5, sandY + 3], [W + 5, sandY + 2]], { width: 1.3, color: INK, alpha: 0.8, jitter: 1, seed: key, taper: 0 });
  const sr = rng(`sand:${seed}`);
  g.save(); g.strokeStyle = INK; g.lineCap = 'round'; g.globalAlpha = 0.3; g.lineWidth = 0.7; g.beginPath();
  for (let i = 0; i < W * (H - sandY) / 700; i++) { const x = sr() * W, y = sandY + 10 + sr() * (H - sandY - 12), l = sr.range(2, 9); g.moveTo(x, y); g.lineTo(x + l, y + sr.range(-0.4, 0.4)); }
  g.stroke(); g.restore();
}

// ── The gust made visible, lightly ────────────────────────────────────────

/** Dry-brush streaks in the sky (pale, faded where they pass a crown) and cat's paws on the sea, darker ripples under each puff. */
function drawWindMarks(g, field, t, boil, L) {
  const { horizon, sandY, palms } = L, seaMid = horizon + (sandY - horizon) * 0.5;
  g.save(); g.lineCap = 'round';
  for (const p of field.puffs(t, t)) {
    const cx = field.center - field.span / 2 - p.R + p.speed * (t - p.born);
    if (cx < -p.R || cx > W + p.R) continue;
    const env = Math.sin(Math.PI * clamp((t - p.born) / p.life)) * p.strength, cy = seaMid + p.lane * 0.1, ry = 20 + p.R * 0.06, r = rng(`paw:${p.id}`);
    const bins = [new Path2D(), new Path2D(), new Path2D()];
    for (let i = 0; i < 48; i++) {
      const a = r() * TAU, d = Math.sqrt(r()), x = cx + Math.cos(a) * d * p.R * 0.95, y = cy + Math.sin(a) * d * ry, u = clamp((y - horizon) / (sandY - horizon));
      const len = lerp(5, 24, u) * r.range(0.6, 1.2), q = clamp(env * (1 - d * d) * 0.6), dy = r.range(-0.4, 0.4);
      if (y < horizon + 4 || y > sandY - 4) continue;
      const b = bins[q > 0.3 ? 2 : q > 0.15 ? 1 : 0];
      b.moveTo(x, y); b.lineTo(x + len, y + dy);
    }
    g.strokeStyle = '#1f3380'; g.lineWidth = 1.1;
    [0.14, 0.3, 0.5].forEach((a, i) => { g.globalAlpha = Math.min(0.6, a * (0.4 + env * 0.6)); g.stroke(bins[i]); });
  }
  const r = rng('streaks');
  g.strokeStyle = '#fffaf0';
  for (let k = 0; k < 64; k++) {
    const y = 14 + r() * (horizon - 30), sp2 = r.range(0.8, 1.35), len = r.range(1, 1.8), ph = r() * 1400;
    const x = ((ph + t * field.speed * sp2) % 1500) - 150, gg = field.at(x, 0, t).gust;
    if (gg < 0.14) continue;
    const Ls = (50 + gg * 90) * len, rr = rng(`dry:${k}:${boil}`);
    let a = clamp((gg - 0.1) * 0.8, 0, 0.6);
    for (const s of palms) if (x + Ls > s.x - s.h * 0.55 && x < s.x + s.h * 0.55 && y > s.base - s.h * 1.28 && y < s.base - s.h * 0.5) a *= 0.2; // never loud across a crown
    const wob = N(x * 0.01, k * 1.7, t * 0.3) * 3;
    // a dry brush: three broken strands, a little apart
    for (let s = 0; s < 3; s++) {
      g.globalAlpha = a * (s === 1 ? 1 : 0.6); g.lineWidth = s === 1 ? 2 : 1.2;
      g.beginPath();
      let u = rr() * 0.1;
      while (u < 1) { const l2 = rr.range(0.1, 0.35); g.moveTo(x + Ls * u, y + wob + (s - 1) * 2.6 - 2.5 * Math.sin(u * 3)); g.lineTo(x + Ls * Math.min(1, u + l2), y + wob + (s - 1) * 2.6 - 2.5 * Math.sin((u + l2) * 3)); u += l2 + rr.range(0.05, 0.2); }
      g.stroke();
    }
  }
  g.restore();
}

/** Sand lifting at the feet of the palms as a gust passes, and (playful) dry leaflets let go from the dead frond. */
function drawLoose(g, field, t, look, L) {
  g.save(); g.lineCap = 'round';
  for (const s of L.palms) {
    const k = s.h / 270; // the bits were drawn for a palm 270 units tall
    for (const b of looseBits(s.palm, field, t, { origin: s.origin, leaves: look.leaves, dust: look.dust })) {
      const x = s.x + b.x * s.h, y = s.base + b.y * s.h;
      if (b.kind === 'dust') { g.globalAlpha = 0.55 * b.a; g.fillStyle = '#b8995a'; g.beginPath(); g.arc(x, y, 0.8 * b.s * k, 0, TAU); g.fill(); }
      else {
        const Ll = 6 * b.s * k, c = Math.cos(b.rot), sn = Math.sin(b.rot);
        g.globalAlpha = 0.9 * b.a; g.fillStyle = '#c29a48'; g.strokeStyle = INK; g.lineWidth = 0.7;
        g.beginPath(); g.moveTo(x - c * Ll, y - sn * Ll); g.quadraticCurveTo(x - sn * Ll * 0.4, y + c * Ll * 0.4, x + c * Ll, y + sn * Ll); g.quadraticCurveTo(x + sn * Ll * 0.3, y - c * Ll * 0.3, x - c * Ll, y - sn * Ll); g.fill(); g.stroke();
      }
    }
  }
  g.restore();
}

/** A koel flits from one palm to the next now and then (playful only). */
function drawKoelFlight(g, t, L) {
  const f = koelFlight(L.seed, t, L.palms.length);
  if (!f) return;
  const A = L.palms[f.from], B = L.palms[f.to];
  const ax = A.x + A.rest.crown[0] * A.h, ay = A.base + A.rest.crown[1] * A.h, bx = B.x + B.rest.crown[0] * B.h, by = B.base + B.rest.crown[1] * B.h;
  const u = f.u, e = u * u * (3 - 2 * u);
  const x = lerp(ax, bx, e), y = lerp(ay, by, e) - Math.sin(Math.PI * u) * 34 * 1.4 + Math.sin(u * 18) * 1.5;
  drawKoel(g, x, y, Math.sign(bx - ax) || 1, f.flap, 2.2, (f.from + f.to) % 2 === 1);
}

/** An Asian koel in flight, facing +x before the flip: the male glossy blue-black with a red eye, a pale bill and a long tail; the female spotted brown and cream. */
function drawKoel(g, x, y, dir, flap, s, female = false) {
  g.save(); g.translate(x, y); g.scale(dir * s, s); g.lineJoin = 'round'; g.lineCap = 'round';
  const wing = Math.sin(flap), body = female ? '#6b4a33' : '#10142e', dark = female ? '#3f2b1d' : '#0a0d20';
  const spots = pts => { if (!female) return; g.fillStyle = '#f1e2bd'; for (const [px, py, r] of pts) { g.beginPath(); g.arc(px, py, r, 0, TAU); g.fill(); } };
  // a wing is a long blade from the shoulder, swung up and down by the flap
  const wingPath = (a, col) => {
    const ty = -13 * wing * a, tx = -4 - 5 * Math.abs(wing) * a;
    g.fillStyle = col; g.beginPath(); g.moveTo(4, -1.4);
    g.quadraticCurveTo(-1, -2 + ty * 0.7, tx, ty);
    g.quadraticCurveTo(tx + 5, ty * 0.45, -5.5, 0.6); g.closePath(); g.fill();
  };
  g.globalAlpha = 0.8; wingPath(0.8, dark); g.globalAlpha = 1; // the far wing
  // tail: long and graduated, the koel's best feature
  g.fillStyle = dark; g.beginPath(); g.moveTo(-5, -1.3); g.quadraticCurveTo(-15, -1.6, -27, 2.4); g.quadraticCurveTo(-28.5, 3.8, -26, 4.4); g.quadraticCurveTo(-14, 3.6, -4.5, 2.2); g.closePath(); g.fill();
  if (female) { g.strokeStyle = '#f1e2bd'; g.lineWidth = 0.7; for (let i = 0; i < 4; i++) { const u = -9 - i * 4.4; g.beginPath(); g.moveTo(u, -0.4 + i * 0.5); g.lineTo(u - 0.6, 3 + i * 0.5); g.stroke(); } }
  // body, a teardrop; head; bill
  g.fillStyle = body; g.beginPath(); g.moveTo(10, -1.4); g.quadraticCurveTo(7, -3.8, -1, -3); g.quadraticCurveTo(-8, -2, -7, 0.6); g.quadraticCurveTo(0, 3.6, 8, 2); g.closePath(); g.fill();
  g.beginPath(); g.arc(8.6, -1.1, 2.7, 0, TAU); g.fill();
  if (!female) { g.strokeStyle = '#4a5cb0'; g.globalAlpha = 0.55; g.lineWidth = 0.7; g.beginPath(); g.moveTo(6, -3); g.quadraticCurveTo(0, -3.9, -5, -2.2); g.stroke(); g.globalAlpha = 1; }
  spots([[3, -1.4, 0.55], [0, -2, 0.5], [-3, -1.3, 0.55], [5.2, 0.6, 0.5], [1.4, 1, 0.5], [-2, 1, 0.45]]);
  g.fillStyle = '#d3df74'; g.beginPath(); g.moveTo(10.6, -2.3); g.quadraticCurveTo(14.4, -2, 15.2, -0.4); g.quadraticCurveTo(13, 0.4, 10.4, 0.1); g.closePath(); g.fill();
  g.fillStyle = '#c1272d'; g.beginPath(); g.arc(8.9, -1.7, 0.95, 0, TAU); g.fill();
  g.fillStyle = '#0a0d20'; g.beginPath(); g.arc(9.05, -1.7, 0.4, 0, TAU); g.fill();
  wingPath(1, female ? '#7d5a3f' : '#1c2458'); // the near wing, a shade lighter so it reads against the body
  spots([[-3, -3.5 - wing * 2.5, 0.5], [-5.5, -5 - wing * 5, 0.5], [-1, -2.6 - wing * 1.2, 0.45]]);
  g.restore();
}

// ── The renderer ──────────────────────────────────────────────────────────

export function createRenderer(host, { scene: sceneEl = null, invalidate = () => {} } = {}) {
  const st = stage(host, { W, H });
  let colors = null, bgKey = '', bg = null, built = false, builder = null, pumping = false, dead = false, resolveReady;
  let tick = 0, lastKey = '';
  const ready = new Promise(r => (resolveReady = r));
  const tap = document.createElement('canvas').getContext('2d');
  const sprites = new Map(); // baked palms, by key
  const live = new Map(); // per palm: the bitmap it is repainted into while a gust is near

  const palette = () => (colors ??= readColors(sceneEl ?? host, { dark: 'light-dark(#000000, #ffffff)' }));
  const isDark = () => palette().dark !== '#000000';

  const detailOf = h => (h < 300 ? 0.45 : 0.5);
  const paintPalm = (lg, s, L, reg, pose, boil) => {
    const { R, T } = box(s.h);
    drawCoconut(lg, pose, { ox: R, oy: T, S: s.h, register: reg, sunSide: L.sunSide, boil, seed: s.i + 1 });
  };
  /** The palm at rest or in the breeze alone, painted once. mode: 'rest' (no wind at all) or 'calm' (the mean breeze). */
  function sprite(s, L, field, reg, mode) {
    const key = `${L.seed}|${s.i}|${reg}|${mode}|${L.sunSide}|${st.px.toFixed(2)}|${mode === 'rest' ? 0 : field.meanSpeed}`;
    let c = sprites.get(key);
    if (!c) {
      const { R, T, B } = box(s.h);
      c = document.createElement('canvas'); c.width = Math.ceil(R * 2 * st.px); c.height = Math.ceil((T + B) * st.px);
      const lg = c.getContext('2d'); lg.scale(st.px, st.px);
      const pose = posePalm(s.palm, mode === 'rest' ? null : calmWind(field, s.palm), 0, { detail: detailOf(s.h), flutter: mode === 'rest' ? 0.6 : undefined });
      paintPalm(lg, s, L, reg, pose, 0);
      if (sprites.size > 40) sprites.delete(sprites.keys().next().value);
      sprites.set(key, c);
    }
    return c;
  }

  function* build(data, still) {
    const { L, register: reg, field } = data;
    bg = st.layer(g => backdrop(g, { reg, sunSide: L.sunSide, horizon: L.horizon, sandY: L.sandY, seed: L.seed }));
    yield bg;
    for (const k of L.order) yield sprite(L.palms[k], L, field, reg, still || !data.winds ? 'rest' : 'calm');
  }
  function pumpBuild(budget) {
    const t0 = performance.now();
    while (!built && performance.now() - t0 < budget) {
      const r = builder.next();
      if (r.value) tap.drawImage(r.value, 0, 0, 1, 1); // read a pixel so the rasteriser works inside this slice
      if (r.done) built = true;
    }
    return built;
  }
  function pump() {
    pumping = false;
    if (dead || built || !builder) return;
    if (pumpBuild(12)) { lastKey = ''; invalidate(); } else { pumping = true; setTimeout(pump, 0); }
  }
  function ensureBuilt(data, still) {
    const key = `${st.canvas.width}x${st.canvas.height}|${isDark()}|${data.register}|${data.seed}|${still}|${!!data.winds}`;
    if (key !== bgKey) { bgKey = key; built = false; bg = null; live.clear(); builder = build(data, still); }
    if (!built) pumpBuild(9);
    if (!built && !pumping) { pumping = true; setTimeout(pump, 0); }
    return built;
  }
  st.onresize = () => { sprites.clear(); live.clear(); lastKey = ''; invalidate(); };

  function render(data, frame) {
    const { L, look, field, winds, register: reg } = data, still = !!frame.still, dark = isDark();
    if (!ensureBuilt(data, still)) { const g = st.begin(); g.fillStyle = dark ? '#171a24' : PAPER; g.fillRect(0, 0, W, H); return; }
    const moving = !still && !!winds, q = frame.quality ?? 1;
    // a still shore, or a quiet one, is drawn once and then not at all
    const key = `${moving ? 'play' : 'rest'}|${st.canvas.width}|${dark}|${reg}|${data.seed}`;
    if (!moving && key === lastKey) { resolveReady?.(); resolveReady = null; return; }
    lastKey = key;
    tick++;
    const t = still ? 0 : data.time, g = st.begin();
    const boil = look.fps && moving ? Math.floor(t * look.fps) : 0;
    st.blit(bg);
    if (moving && look.marks && q > 0.5) drawWindMarks(g, field, t, boil, L);
    for (const k of L.order) {
      const s = L.palms[k], w = moving ? winds[k] : null, { R, T, B } = box(s.h);
      let img;
      if (!w || data.baked[k]) {
        // a calm palm is a picture: baked once, redrawn live only when a gust is near it
        img = sprite(s, L, field, reg, w ? 'calm' : 'rest');
        live.delete(k);
      } else {
        let v = live.get(k);
        if (!v) { v = { cv: document.createElement('canvas'), at: -1 }; v.cv.width = Math.ceil(R * 2 * st.px); v.cv.height = Math.ceil((T + B) * st.px); live.set(k, v); }
        // a live palm is repainted every second frame in a gust, every third in a light wind and every fourth in a breath
        // (a palm sways slowly, and the sway in a calm hour is a few pixels); a slow machine adds one. The others reuse their last.
        const every = (w.gust > 0.5 ? 2 : w.gust > 0.1 ? 3 : 4) + (q > 0.5 ? 0 : 1);
        if (v.at < 0 || (tick + k) % every === 0) {
          const lg = v.cv.getContext('2d'); lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, v.cv.width, v.cv.height); lg.scale(st.px, st.px);
          paintPalm(lg, s, L, reg, posePalm(s.palm, w, t, { detail: detailOf(s.h) * (q > 0.5 ? 1 : 0.8), flutter: look.flutter }), boil);
          v.at = tick;
        }
        img = v.cv;
      }
      g.drawImage(img, s.x - R, s.base - T, R * 2, T + B);
    }
    if (moving && q > 0.25 && (look.dust || look.leaves)) drawLoose(g, field, t, look, L);
    if (moving && look.koel) drawKoelFlight(g, t, L);
    if (dark) {
      // after dark: the same shore under a dusk-blue wash
      g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgba(48,62,120,0.82)'; g.fillRect(0, 0, W, H); g.restore();
    }
    resolveReady?.(); resolveReady = null;
  }

  return {
    render,
    ready,
    setRegister() { lastKey = ''; live.clear(); },
    restyle() { colors = null; bgKey = ''; lastKey = ''; },
    destroy() { dead = true; sprites.clear(); live.clear(); st.destroy(); },
  };
}
