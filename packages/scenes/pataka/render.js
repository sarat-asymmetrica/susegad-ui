// Pataka: canvas renderer (palms via packages/palm, carrier/koel via packages/bunting, Goan dusk shore backdrop).
// Backdrop & rest palms are cached; live palms repaint every 3rd frame and shear with the trunk so ropes stay on painted bark.

import { stage, paper, hatch, wash, ink, rng, clamp, lerp, rgba, ellipse, TAU } from '../../engine/index.js';
import { readColors } from '../../core/colors.js';
import { createPretextOracle } from '../../type/measure.js';
import { fontReady } from '../../type/index.js';
import { looseBits } from '../../palm/palm.js';
import { drawCoconut, PAPER, INK, WARM } from '../../palm/draw.js';
import { poseOf, tieOn, shadowOf, groundPoint, PLACES } from '../../bunting/bunting.js';
import { drawPennants, drawBanner, drawTie, drawGroundShadow, drawTrunkShadow } from '../../bunting/draw.js';
import { drawKoelFlying, drawKoelPerched, koelShadow, KOEL_SCALE } from '../../bunting/koel.js';
import { W, H, setMeasure, frameOf, floorFor, readingNow } from './model.js';

const BLUE = '#2a4596';
const STAGE = { horizon: 690, sandY: 800 };

// ── Backdrop: paper, dusk sky, a calm sea, sand ───────────────────────────

function backdrop(g, { reg, seed }) {
  const { horizon, sandY } = STAGE, key = typeof seed === 'number' ? seed : [...String(seed)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
  paper(g, W, H, { base: PAPER, seed: key, vignette: 0.05, mottle: reg === 'quiet' ? 0.03 : 0.06 });
  const sunX = W * 0.83, sunY = horizon - 30, sunR = 62;
  if (reg !== 'quiet') {
    const hz = g.createRadialGradient(sunX, sunY, sunR * 0.6, sunX, sunY, W * 0.7);
    hz.addColorStop(0, rgba(WARM, reg === 'playful' ? 0.5 : 0.34)); hz.addColorStop(0.35, rgba(WARM, 0.12)); hz.addColorStop(1, rgba(WARM, 0));
    g.fillStyle = hz; g.fillRect(0, 0, W, H);
  }
  const glow = (x, y) => Math.exp(-((x - sunX) ** 2 + ((y - sunY) * 1.6) ** 2) / (2 * (W * 0.16) ** 2));
  hatch(g, [[0, 0], [W, 0], [W, horizon], [0, horizon]], {
    angle: -0.025, spacing: 6.2, seg: [16, 64], gap: 0.5, width: 0.7, color: BLUE, alpha: 0.4, wobble: 0.8, seed: key * 3 + 1,
    // lighter than the palms' sky: the cloth and its words are read against it
    density: (x, y) => clamp((0.06 + 0.7 * Math.pow(1 - y / horizon, 1.6)) * 0.6) * (1 - 0.96 * glow(x, y)),
  });
  g.save(); g.beginPath(); g.rect(0, 0, W, horizon); g.clip();
  wash(g, ellipse(sunX, sunY, sunR, sunR, { n: 64 }), { color: reg === 'quiet' ? '#efe5cc' : WARM, alpha: 0.95 });
  g.restore();
  const rr = rng(`sea:${seed}`);
  g.save(); g.lineCap = 'round'; g.strokeStyle = BLUE;
  for (let k = 0; k < 26; k++) {
    const u = k / 25, y = horizon + 2 + (sandY - horizon - 6) * Math.pow(u, 1.7);
    g.globalAlpha = lerp(0.35, 0.75, u); g.lineWidth = lerp(0.5, 1.2, u);
    g.beginPath();
    for (let x = rr() * 30 - 40; x < W + 40; x += lerp(8, 60, u) * rr.range(0.9, 1.9)) {
      const len = lerp(5, 46, u) * rr.range(0.5, 1.3);
      if (Math.abs(x - sunX) < lerp(10, W * 0.11, u) && reg !== 'quiet') continue;
      g.moveTo(x, y); g.lineTo(x + len, y + rr.range(-0.5, 0.5));
    }
    g.stroke();
    if (reg !== 'quiet') {
      g.strokeStyle = WARM; g.globalAlpha = 0.8; g.lineWidth = lerp(0.8, 1.6, u); g.beginPath();
      for (let x = sunX - lerp(10, W * 0.11, u); x < sunX + lerp(10, W * 0.11, u); x += lerp(6, 24, u) * rr.range(0.8, 1.6)) { const len = lerp(4, 26, u) * rr.range(0.4, 1.1); g.moveTo(x, y); g.lineTo(x + len, y); }
      g.stroke(); g.strokeStyle = BLUE;
    }
  }
  g.restore();
  g.fillStyle = reg === 'quiet' ? rgba('#efe5cc', 0.7) : rgba('#d9c08a', 0.5);
  g.beginPath(); g.moveTo(0, sandY); g.lineTo(W, sandY + 4); g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill();
  ink(g, [[-5, sandY], [W * 0.5, sandY + 3], [W + 5, sandY + 2]], { width: 1.3, color: INK, alpha: 0.8, jitter: 1, seed: key, taper: 0 });
  const sr = rng(`sand:${seed}`);
  g.save(); g.strokeStyle = INK; g.lineCap = 'round'; g.globalAlpha = 0.3; g.lineWidth = 0.7; g.beginPath();
  for (let i = 0; i < W * (H - sandY) / 700; i++) { const x = sr() * W, y = sandY + 10 + sr() * (H - sandY - 12), l = sr.range(2, 9); g.moveTo(x, y); g.lineTo(x + l, y + sr.range(-0.4, 0.4)); }
  g.stroke(); g.restore();
}

/** Wind-coupled cat's paws on the sea (horizon..sandY) and lifting sand flecks at the palm bases. */
function drawSeaPaws(g, field, t) {
  const { horizon, sandY } = STAGE, seaMid = (horizon + sandY) * 0.5;
  g.save(); g.lineCap = 'round'; g.strokeStyle = '#1f3380'; g.lineWidth = 1.1;
  for (const p of field.puffs(t, t)) {
    const cx = field.center - field.span / 2 - p.R + p.speed * (t - p.born);
    if (cx < -p.R || cx > W + p.R) continue;
    const env = Math.sin(Math.PI * clamp((t - p.born) / p.life)) * p.strength, cy = seaMid + p.lane * 0.1, ry = 20 + p.R * 0.06, r = rng(`paw:${p.id}`);
    const bins = [new Path2D(), new Path2D(), new Path2D()];
    for (let i = 0; i < 48; i++) {
      const a = r() * TAU, d = Math.sqrt(r()), x = cx + Math.cos(a) * d * p.R * 0.95, y = cy + Math.sin(a) * d * ry;
      if (y < horizon + 4 || y > sandY - 4) continue;
      const u = (y - horizon) / (sandY - horizon), len = lerp(5, 24, u) * r.range(0.6, 1.2), q = clamp(env * (1 - d * d) * 0.6);
      const b = bins[q > 0.3 ? 2 : q > 0.15 ? 1 : 0];
      b.moveTo(x, y); b.lineTo(x + len, y + r.range(-0.4, 0.4));
    }
    [0.14, 0.3, 0.5].forEach((a, i) => { g.globalAlpha = Math.min(0.6, a * (0.4 + env * 0.6)); g.stroke(bins[i]); });
  }
  g.restore();
}

function drawSandFlecks(g, data, t) {
  g.save(); g.fillStyle = '#b8995a';
  for (let i = 0; i < PLACES.length; i++) {
    const p = PLACES[i], k = p.S / 270;
    for (const b of looseBits(data.scene.palms[i], data.scene.field, t, { leaves: false, dust: true })) {
      g.globalAlpha = 0.55 * b.a;
      g.beginPath(); g.arc(p.x + b.x * p.S, p.base + b.y * p.S, 0.8 * b.s * k, 0, TAU); g.fill();
    }
  }
  g.restore();
}

// ── Text kit: Pretext for the lines, a canvas for the widths of words and clusters ──

function makeKit(stack) {
  const mctx = document.createElement('canvas').getContext('2d'), memo = new Map(), fontOf = px => `400 ${px}px ${stack}`;
  return {
    oracle: createPretextOracle(), fontOf,
    width(text, px) {
      if (!text) return 0;
      const k = `${px}|${text}`; let w = memo.get(k);
      if (w === undefined) { if (memo.size > 4000) memo.clear(); mctx.font = fontOf(px); w = mctx.measureText(text).width; memo.set(k, w); }
      return w;
    },
  };
}

// ── The renderer ──────────────────────────────────────────────────────────

export function createRenderer(host, { scene: sceneEl = null, invalidate = () => {} } = {}) {
  const st = stage(host, { W, H });
  let colors = null, bg = null, bgKey = '', built = false, builder = null, pumping = false, dead = false, resolveReady;
  let tick = 0, lastFr = null, lastKey = '', fontsFor = '', fontsOk = false, kit = null, saidCap = null, saidEpoch = -1;
  // the caption on the cloth, said once, politely, as it comes (the status line already names the whole list); outside the picture,
  // which is an image to a screen reader, so its children would not be read
  const live = document.createElement('div');
  live.className = 'vh'; live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite');
  (host.parentNode ?? host).appendChild(live);
  const ready = new Promise(r => (resolveReady = r));
  const tap = document.createElement('canvas').getContext('2d');
  // one bitmap per palm; `pose` is the pose it was painted from, `prev` the one before, for carrying the trunk on between repaints
  const palms = PLACES.map(() => ({ cv: document.createElement('canvas'), key: '', at: -1, pose: null, prev: null, tPaint: 0, tPrev: -1e9, shear: 0 }));
  const virt = [null, null];

  const palette = () => (colors ??= readColors(sceneEl ?? host, { dark: 'light-dark(#000000, #ffffff)' }));
  const isDark = () => palette().dark !== '#000000';
  const stack = () => getComputedStyle(sceneEl ?? host).getPropertyValue('--sg-font-display').trim() || 'Georgia, serif';

  /** Lay words with Pretext only once the faces for these very words are loaded. Until then the shore is drawn without the carrier. */
  function wantFonts(data) {
    const text = data.captions.map(c => c.text).join(' '), key = `${stack()}|${text}`;
    if (key === fontsFor) return fontsOk;
    fontsFor = key; fontsOk = false;
    kit = makeKit(stack());
    fontReady(kit.fontOf(34), text).then(() => {
      if (dead || fontsFor !== key) return;
      setMeasure(kit, { minPx: floorFor(st.el.clientWidth) }); fontsOk = true; lastKey = ''; invalidate();
    });
    return false;
  }

  const geom = p => ({ R: p.S * 0.85, T: p.S * 1.5, B: p.S * 0.12 });
  function paintPalm(i, data, t, still, boil) {
    const p = PLACES[i], { R, T, B } = geom(p), sp = palms[i], reg = data.register;
    const key = `${reg}|${st.px.toFixed(3)}|${still}|${data.seed}|${data.strength}`;
    const rebuilt = sp.key !== key;
    if (rebuilt) { sp.cv.width = Math.ceil(R * 2 * st.px); sp.cv.height = Math.ceil((T + B) * st.px); sp.key = key; sp.at = -1; sp.prev = null; sp.pose = null; }
    const lg = sp.cv.getContext('2d');
    lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, sp.cv.width, sp.cv.height); lg.scale(st.px, st.px);
    const pose = poseOf(data.scene, i, t, { still, flutter: data.look.flutter });
    drawCoconut(lg, pose, { ox: R, oy: T, S: p.S, register: reg, sunSide: 1, boil, seed: 20 + i });
    sp.at = tick; sp.prev = rebuilt ? null : sp.pose; sp.tPrev = sp.tPaint; sp.pose = pose; sp.tPaint = t;
  }

  /** Palm i's trunk carried from its last painted pose to time t by its own last step; the painted pose itself when that is not safe. */
  function carrierPose(i, t, still) {
    const sp = palms[i], A = sp.prev, B = sp.pose, span = sp.tPaint - sp.tPrev;
    if (still || !A || !B || !(span > 1e-4) || span > 0.5 || t <= sp.tPaint || t - sp.tPaint > 0.2 || A.trunk.length !== B.trunk.length) { virt[i] = null; return B; }
    const f = (t - sp.tPaint) / span, a = A.trunk, b = B.trunk, tr = new Array(b.length);
    for (let k = 0; k < b.length; k++) tr[k] = [b[k][0] + (b[k][0] - a[k][0]) * f, b[k][1] + (b[k][1] - a[k][1]) * f, b[k][2]];
    virt[i] = { ...B, trunk: tr };
    return virt[i];
  }
  /** Shear each carrying palm's bitmap about its foot so that, at the tie's height, the pixels are where the rope now ties. */
  function shearPalms(rig) {
    const key = rig.mode === 'pennant' ? 'cord' : 'banner';
    [0, 1].forEach(i => {
      const sp = palms[i], v = virt[i];
      let c = 0;
      if (v && sp.pose) { const s = rig.ties[key][i], side = i === 0 ? +1 : -1, a = tieOn(sp.pose, PLACES[i], s, side), b = tieOn(v, PLACES[i], s, side); c = (b.x - a.x) / (a.y - PLACES[i].base); }
      sp.shear = c;
    });
  }
  function blitPalm(g, i) {
    const p = PLACES[i], { R, T, B } = geom(p), sp = palms[i];
    g.save(); g.translate(p.x, p.base);
    if (sp.shear) g.transform(1, 0, sp.shear, 1, 0, 0);
    g.drawImage(sp.cv, -R, -T, R * 2, T + B);
    g.restore();
  }

  function drawKoel(g, k, boil) {
    if (k.sitting) {
      const look = Math.max(0, k.since - 0.8) * 0.45; // she turns her head now and then
      drawKoelPerched(g, k.x, k.y, k.dir, KOEL_SCALE, k.female, { t: k.since, look: Math.floor(look) % 2 ? look % 1 : 0, hop: k.hop, boil });
    } else drawKoelFlying(g, k.x, k.y, k.dir, k.flap, KOEL_SCALE, k.female);
  }

  function* build(data) {
    bg = st.layer(g => backdrop(g, { reg: data.register, seed: data.seed }));
    yield bg;
    for (let i = 0; i < PLACES.length; i++) { paintPalm(i, data, 0, true, 0); yield palms[i].cv; }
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
  function ensureBuilt(data) {
    const key = `${st.canvas.width}x${st.canvas.height}|${isDark()}|${data.register}|${data.seed}`;
    if (key !== bgKey) { bgKey = key; built = false; bg = null; builder = build(data); }
    if (!built) pumpBuild(9);
    if (!built && !pumping) { pumping = true; setTimeout(pump, 0); }
    return built;
  }
  st.onresize = () => {
    palms.forEach(p => { p.key = ''; });
    lastKey = '';
    if (fontsOk) setMeasure(kit, { minPx: floorFor(st.el.clientWidth) }); // the floor moves with the width the scene is shown at
    invalidate();
  };

  function render(data, frame) {
    const still = !!frame.still || data.settled, dark = isDark(), q = frame.quality ?? 1, reg = data.register;
    if (!ensureBuilt(data)) { const g = st.begin(); g.fillStyle = dark ? '#171a24' : PAPER; g.fillRect(0, 0, W, H); return; }
    const withCarrier = wantFonts(data);
    lastFr = null;
    // a still shore, a quiet one, or wind 0 is drawn once and then not at all
    const key = `${frame.layer ?? ''}|${still ? 'rest' : 'play'}|${st.canvas.width}|${dark}|${reg}|${data.seed}|${withCarrier}|${data.captions.map(c => c.text).join('|')}|${data.params.carrier}|${data.params.show}|${data.strength}`;
    if (still && key === lastKey) { resolveReady?.(); resolveReady = null; return; }
    lastKey = key;
    tick++;
    const t = still ? 0 : data.time, boil = data.look.fps && !still ? Math.floor(t * data.look.fps) : 0;
    const every = data.look.pal + (q > 0.5 ? 0 : 2);
    PLACES.forEach((p, i) => { if (still || frame.exact || palms[i].at < 0 || palms[i].key === '' || (tick + i) % every === 0) paintPalm(i, data, t, still, boil); });
    const g = st.begin();
    // frame.layer is the print-check's: the carrier alone on a cleared canvas, with ('print') or without ('cloth') its words
    const solo = frame.layer === 'cloth' || frame.layer === 'print';
    const showGust = !still && reg !== 'quiet' && !solo && q >= 0.5 && data.strength > 0;
    if (solo) g.clearRect(0, 0, W, H); else { st.blit(bg); if (showGust) drawSeaPaws(g, data.scene.field, t); }
    // Dusk wash under the cloth so dark-mode banner ink keeps >= 7:1 contrast.
    const dusk = () => { g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgba(48,62,120,0.82)'; g.fillRect(0, 0, W, H); g.restore(); };
    if (withCarrier) {
      const fr = lastFr = frameOf(data, [carrierPose(0, t, still), carrierPose(1, t, still)]);
      shearPalms(data.rig);
      const sh = shadowOf(fr);
      if (!solo) {
        drawGroundShadow(g, sh, reg, boil);
        if (fr.koel) { const g0 = groundPoint(fr.koel.x, fr.koel.y, 0, [0, 0]); koelShadow(g, g0[0] + 4, g0[1], KOEL_SCALE, 0.16); }
        for (const i of [2, 0, 1]) blitPalm(g, i);
        drawTrunkShadow(g, sh.trunk, reg, boil);
        if (showGust) drawSandFlecks(g, data, t);
        if (dark) dusk();
      }
      const ctx = { reg, sunSide: 1, boil, px: st.px, fontOf: kit.fontOf, seed: typeof data.seed === 'number' ? data.seed : 7, noPrint: frame.layer === 'cloth' };
      if (fr.mode === 'pennant') drawPennants(g, fr, data.rig, ctx); else drawBanner(g, fr, data.rig, ctx);
      if (!solo) {
        drawTie(g, fr.ties.l, reg, boil, 1); drawTie(g, fr.ties.r, reg, boil, 2);
        if (fr.koel) drawKoel(g, fr.koel, boil);
      }
    } else {
      palms.forEach(p => { p.shear = 0; });
      for (const i of [2, 0, 1]) blitPalm(g, i);
      if (showGust) drawSandFlecks(g, data, t);
      if (dark) dusk();
    }
    if (withCarrier) { resolveReady?.(); resolveReady = null; }
    if (withCarrier && !still && !solo) announce(data, frame);
  }

  /** The first time round only, and once per caption (not per beat): a loop that said every caption forever would talk over the page. */
  function announce(data, frame) {
    if (frame.epoch !== saidEpoch) { saidEpoch = frame.epoch; saidCap = null; }
    const { phase } = data, ph = data.rig.phrases[phase.index];
    if (phase.cycle !== 0 || (phase.phase !== 'enter' && phase.phase !== 'hold') || !ph || ph.cap === saidCap) return;
    saidCap = ph.cap;
    live.textContent = readingNow(data);
  }

  return {
    render,
    ready,
    /** The carrier's frame from the last render (null before the fonts are in): what a check predicts the ink from. */
    lastFrame: () => lastFr,
    canvas: st.canvas,
    setRegister() { lastKey = ''; palms.forEach(p => { p.key = ''; }); },
    restyle() { colors = null; bgKey = ''; lastKey = ''; fontsFor = ''; },
    destroy() { dead = true; palms.forEach(p => { p.cv.width = 0; }); live.remove(); st.destroy(); },
  };
}

