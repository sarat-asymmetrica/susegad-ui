// Palm, the drawing half: a posed coconut (palm.js) in the
// house hand. Ink contours with a slight waver, hatching for form from one
// shared sun, colour as washes under the ink, grain over the colour.
//
// How it is built, and why (round 2 was craft and speed together):
//  - The trunk is painted once, straight, into a texture (grain, shade, leaf
//    scars, hatching, the woven fibre at the crown) and then laid along the
//    swaying curve in thin slices. Only its two inked edges are live.
//  - A frond is a soft grainy wash (the envelope of its leaflets, pulled in a
//    little so the ink pokes out of it) with every leaflet inked over it as a
//    hairline. Hairlines (<= 1 device pixel) rasterise about seven times
//    faster than anything wider, so the look and the speed agree.
//  - Close views (zoom 2x and up) switch to lens leaflets with inked midribs.
//  - Nuts are pointed ovoids with three ridges on a branched stalk.
//
// Techniques copied from the library, not changed there: ink() (engine/ink.js),
// hatch() and grainPattern() (engine/hatch.js, paper.js), the washes under ink
// that rampon, dar and chai use, and rampon's cadence of one inked contour and
// short strokes for form.

import { ink, hatch, grainPattern, rgba, hexToRgb, rng, lerp, clamp, smoothstep, TAU } from '../engine/index.js';

// colour mix that returns a hex string (grain patterns need hex), memoised
const mixMemo = new Map();
const hx = v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0');
const mix = (a, b, t) => {
  const k = `${a}|${b}|${t}`; let v = mixMemo.get(k);
  if (!v) { const A = hexToRgb(a), B = hexToRgb(b); v = `#${hx(lerp(A[0], B[0], t))}${hx(lerp(A[1], B[1], t))}${hx(lerp(A[2], B[2], t))}`; mixMemo.set(k, v); }
  return v;
};

// device pixels per palm height above which fills take a grain pattern
const PT = 1800;

export const PAPER = '#f3ebd9', INK = '#18214a', WARM = '#e2a126';

// Three registers, three ways of spending colour. quiet is ink alone.
const STYLE = {
  quiet: {
    trunk: '#efe5cc', trunkShade: INK, shade: INK, wash: 0, ink: [0.72, 0.44, 0.2], keep: 0.62, ticks: 1,
    petiole: [PAPER, PAPER, PAPER, PAPER], nut: [PAPER, PAPER, PAPER, PAPER], nutShade: INK, stalk: INK, rim: null,
  },
  warm: {
    trunk: '#a99467', trunkShade: '#3d3427', shade: '#233a3a', wash: 0.55, ink: [0.88, 0.72, 0.78], keep: 1, ticks: 0.8,
    petiole: ['#b7bf6a', '#c5b96b', '#d0b05a', '#a07a46'], nut: ['#8f9c3e', '#bdb343', '#d1a63c', '#7f5129'], nutShade: '#2d3a1e', stalk: '#6a5a34', rim: null,
  },
  playful: {
    trunk: '#b8935a', trunkShade: '#40291a', shade: '#1d3f48', wash: 0.66, ink: [0.9, 0.78, 0.85], keep: 1, ticks: 1,
    petiole: ['#bccb62', '#cdbf62', '#dcb350', '#a87c42'], nut: ['#93a53a', '#c4b93f', '#dba93a', '#85522a'], nutShade: '#2d3a1e', stalk: '#74592e', rim: '#ffd77a',
  },
};
// leaf colours by age: [shade, mid, lit]
const LEAF = {
  young: ['#2f5a2a', '#68a334', '#bcd45a'], mature: ['#173d33', '#337a3e', '#93ba4c'],
  old: ['#2d3a2a', '#6d8132', '#cdbb4a'], dead: ['#3a2814', '#80552a', '#bb8d47'],
};

/** The sun, as a unit vector in the picture plane pointing toward it (x right, y down). */
export const sunVec = side => [side * 0.82, -0.32];

// ── Caches ────────────────────────────────────────────────────────────────

const patMemo = new Map();
const pat = (g, color, lo = 0.6) => {
  const k = `${color}|${g.getTransform().a.toFixed(3)}|${lo}`; let p = patMemo.get(k);
  if (!p) { if (patMemo.size > 300) patMemo.clear(); p = grainPattern(g, color, { lo, hi: 1 }); patMemo.set(k, p); }
  return p;
};
const layers = new Map();
/** A painted bitmap kept by key (device pixels). */
export function layer(key, w, h, paint) {
  let c = layers.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
    paint(c.getContext('2d'), c.width, c.height); layers.set(key, c);
    if (layers.size > 60) layers.delete(layers.keys().next().value);
  }
  return c;
}

// ── The palm ──────────────────────────────────────────────────────────────

/**
 * Draw a posed palm. (ox, oy) is the foot of the trunk in the canvas; S is
 * pixels per palm height. `boil` is an integer that re-rolls the inked lines;
 * pass 0 for a still.
 * @param {CanvasRenderingContext2D} g
 * @param {ReturnType<import('./palm.js').posePalm>} pose
 */
export function drawCoconut(g, pose, { ox, oy, S, register = 'warm', sunSide = -1, boil = 0, seed = 1, shadow = true, skip = '', ribs: ribsOpt } = {}) {
  const st = STYLE[register] ?? STYLE.warm, sun = sunVec(sunSide);
  const k = g.getTransform().a || 1, sd = S * k; // device pixels per palm height
  const C = {
    g, st, sun, X: x => ox + x * S, Y: y => oy + y * S, S, k, sd, register, bs: boil * 7 + seed * 13, seed,
    skip, small: sd < 400, fine: ribsOpt ?? sd > 1500, hair: 1 / k, quiet: register === 'quiet', lightLeft: sun[0] < 0,
  };
  if (shadow) groundShadow(C, ox, oy, sunSide);
  const back = [], front = [];
  for (const f of pose.fronds) (f.depth < 0 ? back : front).push(f);
  if (!skip.includes('f')) { if (C.fine) { frondWashes(C, back, true); for (const f of back) drawFrond(C, pose, f, true); } else drawFrondPass(C, pose, back, true); }
  if (!skip.includes('t')) drawTrunk(C, pose);
  drawBoots(C, pose);
  for (const sp of pose.spathes) drawSpathe(C, sp);
  if (!skip.includes('n')) for (const b of [...pose.bunches].sort((a, c) => a.depth - c.depth)) drawBunch(C, b);
  if (!skip.includes('f')) { if (C.fine) { frondWashes(C, front, false); for (const f of front) drawFrond(C, pose, f, false); } else drawFrondPass(C, pose, front, false); }
}

function groundShadow(C, ox, oy, sunSide) {
  // a long low shadow thrown away from the sun, as hatching, and a soft contact patch (painted once)
  const { g, S, k, register } = C, L = S * 0.34, dir = -sunSide, Wl = L * 1.25 + 8, Hl = S * 0.045 + 6;
  const lx0 = dir > 0 ? 4 : Wl - 4, ly0 = Hl / 2;
  const c = layer(`shadow|${register}|${dir}|${Math.round(S)}|${k.toFixed(2)}`, Wl * k, Hl * k, (lg) => {
    lg.scale(k, k);
    lg.fillStyle = rgba(INK, register === 'quiet' ? 0.06 : 0.1);
    lg.beginPath(); lg.ellipse(lx0 + dir * L * 0.45, ly0 + S * 0.004, L * 0.55, S * 0.013, 0, 0, TAU); lg.fill();
    const poly = new Path2D(); poly.ellipse(lx0 + dir * L * 0.45, ly0 + S * 0.002, L * 0.5, S * 0.011, 0, 0, TAU);
    hatch(lg, poly, { angle: -0.05, spacing: Math.max(1.6, S * 0.007), seg: [S * 0.02, S * 0.07], width: Math.max(0.5, S * 0.0012), color: INK, alpha: 0.32, seed: 4, bounds: { x: 0, y: 0, w: Wl, h: Hl } });
  });
  g.drawImage(c, ox - lx0, oy - ly0, Wl, Hl);
}

// ── Trunk: painted once, straight; laid along the curve in slices ─────────

function paintTrunk(g, Wt, Ht, C, rings) {
  const { st, quiet, lightLeft, seed } = C, rr = rng(seed * 17 + 3);
  g.fillStyle = quiet ? st.trunk : grainPattern(g, st.trunk, { lo: 0.7, hi: 1 }); g.fillRect(0, 0, Wt, Ht);
  // the form: light on the sun side, a deep wash on the other
  const gr = g.createLinearGradient(lightLeft ? 0 : Wt, 0, lightLeft ? Wt : 0, 0);
  gr.addColorStop(0, rgba(PAPER, quiet ? 0 : 0.3)); gr.addColorStop(0.3, rgba(PAPER, 0));
  gr.addColorStop(0.5, rgba(st.trunkShade, 0)); gr.addColorStop(1, rgba(st.trunkShade, quiet ? 0.1 : 0.52));
  g.fillStyle = gr; g.fillRect(0, 0, Wt, Ht);
  // leaf scars: curved bands, bowing up a little more toward the crown, a darker lip under each
  const lw = Math.max(0.7, Wt * 0.042);
  g.lineCap = 'round';
  for (const s of rings) {
    const y = (1 - s) * Ht, sag = Wt * (0.02 + 0.16 * smoothstep(0.05, 1, s)), j = (rr() - 0.5) * Wt * 0.1;
    g.beginPath(); g.moveTo(0, y + j); g.quadraticCurveTo(Wt / 2, y - 2 * sag + j * 0.5, Wt, y - j);
    g.strokeStyle = rgba(quiet ? INK : st.trunkShade, quiet ? 0.5 : 0.62); g.lineWidth = lw; g.stroke();
    g.beginPath(); g.moveTo(0, y + lw * 1.4 + j); g.quadraticCurveTo(Wt / 2, y - 2 * sag + lw * 1.4 + j * 0.5, Wt, y + lw * 1.4 - j);
    g.strokeStyle = rgba(quiet ? INK : st.trunkShade, 0.16); g.lineWidth = lw * 1.8; g.stroke();
    if (rr() < 0.75) { const a = 0.1 + 0.7 * rr(), b = Math.min(1, a + 0.12 + 0.2 * rr()); g.beginPath(); g.moveTo(Wt * a, y - sag + lw * 2); g.lineTo(Wt * b, y - sag + lw * 2.6); g.strokeStyle = rgba(quiet ? INK : st.trunkShade, 0.3); g.lineWidth = lw * 0.6; g.stroke(); }
  }
  // hatching for form, along the stem, thickening toward the shade edge, then a crossing set at the very edge
  const x0 = lightLeft ? Wt * 0.38 : 0, x1 = lightLeft ? Wt : Wt * 0.62, span = x1 - x0;
  const dens = x => { const t = clamp(lightLeft ? (x - x0) / span : 1 - (x - x0) / span); return 0.08 + 0.92 * t * t; };
  const bnd = { x: x0, y: 0, w: span, h: Ht };
  const sp = Math.max(1.6, Wt * 0.07);
  hatch(g, (() => { const p = new Path2D(); p.rect(x0, 0, span, Ht); return p; })(), { angle: Math.PI / 2 + 0.06, spacing: sp, seg: [Ht * 0.015, Ht * 0.06], gap: 0.35, width: Math.max(0.55, Wt * 0.03), color: quiet ? INK : st.trunkShade, alpha: quiet ? 0.5 : 0.52, seed: seed * 5 + 1, density: x => dens(x), wobble: 1.2, bounds: bnd });
  const cx0 = lightLeft ? Wt * 0.7 : 0, cx1 = lightLeft ? Wt : Wt * 0.3;
  hatch(g, (() => { const p = new Path2D(); p.rect(cx0, 0, cx1 - cx0, Ht); return p; })(), { angle: Math.PI / 2 + 0.95, spacing: sp * 1.5, seg: [Wt * 0.15, Wt * 0.5], gap: 0.5, width: Math.max(0.5, Wt * 0.025), color: quiet ? INK : st.trunkShade, alpha: quiet ? 0.35 : 0.4, seed: seed * 5 + 2, density: x => dens(x) * 0.8, wobble: 1.5, bounds: { x: cx0, y: 0, w: cx1 - cx0, h: Ht } });
  // fibre
  g.strokeStyle = rgba(quiet ? INK : st.trunkShade, 0.28); g.lineWidth = Math.max(0.45, Wt * 0.018);
  g.beginPath();
  for (let i = 0, n = Wt * Ht / 500; i < n; i++) { const x = rr() * Wt, y = rr() * Ht, l = rr.range(Wt * 0.15, Wt * 0.7); g.moveTo(x, y); g.lineTo(x + rr.range(-0.5, 0.5), y + l); }
  g.stroke();
  g.strokeStyle = rgba(quiet ? PAPER : '#fff3d0', 0.3);
  g.beginPath();
  for (let i = 0, n = Wt * Ht / 900; i < n; i++) { const x = lightLeft ? rr() * Wt * 0.45 : Wt - rr() * Wt * 0.45, y = rr() * Ht, l = rr.range(Wt * 0.15, Wt * 0.5); g.moveTo(x, y); g.lineTo(x + rr.range(-0.5, 0.5), y + l); }
  g.stroke();
  // the woven fibre of old leaf bases where the crown starts: a darker straw, a diagonal lattice, subtle
  const hTop = Ht * 0.085;
  g.save(); g.beginPath(); g.rect(0, 0, Wt, hTop); g.clip();
  const fg = g.createLinearGradient(0, 0, 0, hTop);
  fg.addColorStop(0, rgba(quiet ? PAPER : '#6e5530', quiet ? 0.9 : 0.78)); fg.addColorStop(1, rgba(quiet ? PAPER : '#6e5530', 0));
  g.fillStyle = fg; g.fillRect(0, 0, Wt, hTop);
  g.strokeStyle = rgba(quiet ? INK : '#2d2416', quiet ? 0.32 : 0.34); g.lineWidth = Math.max(0.5, Wt * 0.022);
  const cell = Math.max(3, Wt * 0.17);
  g.beginPath();
  for (let u = -hTop; u < Wt + hTop; u += cell) { g.moveTo(u, 0); g.lineTo(u + hTop * 0.9, hTop); g.moveTo(u, 0); g.lineTo(u - hTop * 0.9, hTop); }
  g.stroke();
  g.restore();
}

function drawTrunk(C, pose) {
  const { g, X, Y, S, st, sd, k, hair, lightLeft, register } = C, pts = pose.trunk, n = pts.length;
  const P = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let tx = X(b[0]) - X(a[0]), ty = Y(b[1]) - Y(a[1]); const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    return { x: X(p[0]), y: Y(p[1]), tx, ty, w: p[2] * S, s: i / (n - 1) };
  });
  // the texture, at device resolution (bucketed so a zoom slider does not rebuild it each tick)
  const dev = Math.max(40, Math.round(sd / 40) * 40), Ht = Math.min(4096, Math.round(pose.height * dev)), Wt = Math.max(10, Math.round(2 * 0.0135 * pose.height * dev));
  const tex = layer(`trunk|${register}|${lightLeft}|${C.seed}|${Ht}|${Wt}`, Wt, Ht, tg => paintTrunk(tg, Wt, Ht, C, pose.rings));
  g.save();
  const stp = C.small ? 3 : 1;
  for (let i = 0; i < n - 1; i += stp) {
    const A = P[i], B = P[Math.min(n - 1, i + stp)], dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1;
    const tx = dx / len, ty = dy / len, nx = -ty, ny = tx, w = (A.w + B.w) / 2;
    const nx2 = -ty, ny2 = tx; void nx2; void ny2;
    const sy0 = (1 - B.s) * Ht, sy1 = (1 - A.s) * Ht, e0 = Math.max(0, sy0 - 1), e1 = Math.min(Ht, sy1 + 1);
    const sc = len / (sy1 - sy0), exx = nx * (2 * w / Wt), exy = ny * (2 * w / Wt), eyx = -tx * sc, eyy = -ty * sc;
    const Ox = B.x - nx * w, Oy = B.y - ny * w;
    g.save();
    g.transform(exx, exy, eyx, eyy, Ox - eyx * sy0, Oy - eyy * sy0);
    g.drawImage(tex, 0, e0, Wt, e1 - e0, 0, e0, Wt, e1 - e0);
    g.restore();
  }
  g.restore();
  drawRoots(C, pose, P[0]);
  // the contour: inked, with a slight waver; the sun side thin and half lost, the shade side firm
  const Lp = P.map(p => [p.x - -p.ty * p.w, p.y - p.tx * p.w]), Rp = P.map(p => [p.x + -p.ty * p.w, p.y + p.tx * p.w]);
  const lw = Math.max(0.9 * hair, S * 0.0021), freq = 0.03 / Math.max(1, S / 520);
  const wob = 0.5 * Math.min(1, 1040 / sd); // the hand's wobble is a hand's, not the magnifier's: it stays a pixel or two on screen at any zoom
  const litEdge = lightLeft ? Lp : Rp, darkEdge = lightLeft ? Rp : Lp;
  ink(g, litEdge, { width: lw * 0.55, color: INK, alpha: 0.62, jitter: wob, seed: C.bs + 1, taper: S * 0.2, step: 3, freq });
  ink(g, darkEdge, { width: lw * 1.05, color: INK, alpha: 0.92, jitter: wob, seed: C.bs + 2, taper: 0, step: 3, freq });
  void k; void st;
}

function drawRoots(C, pose, foot) {
  const { g, S } = C;
  const half = foot.w;
  for (const [i, rt] of pose.roots.entries()) {
    const x0 = foot.x + rt.a * half * 0.9, x1 = foot.x + rt.a * (half + rt.len * S), cy = foot.y;
    const pts = [[x0, cy - S * rt.lift], [(x0 + x1) / 2, cy + S * 0.002], [x1, cy + S * (0.004 + 0.003 * Math.abs(rt.a))]];
    ink(g, pts, { width: Math.max(1, S * 0.0042), color: INK, alpha: 0.85, jitter: 0.4, seed: C.seed * 13 + i * 3, taper: S * 0.02, step: 2 }); // seeded by the palm, not the boil: roots are planted, they do not shiver
  }
}

// ── Fronds ────────────────────────────────────────────────────────────────

let scratch = new Float32Array(9 * 120);
const polyA = new Float32Array(600), polyB = new Float32Array(600);

const frondSet = f => (f.dead ? LEAF.dead : f.age < 0.18 ? LEAF.young : f.age > 0.72 ? LEAF.old : LEAF.mature);
const petioleColour = (st, f) => (f.dead ? st.petiole[3] : f.age < 0.18 ? st.petiole[0] : f.age > 0.72 ? st.petiole[2] : st.petiole[1]);

/** The washes under a set of fronds: one flat fill per colour, the envelopes of every leaflet row pulled in so the ink pokes out past them. */
function frondWashes(C, list, back) {
  const { g, st, sun, X, Y, sd } = C;
  if (!st.wash || C.fine || C.skip.includes('w')) return;
  const groups = new Map();
  let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
  for (const f of list) {
    const L = f.leaflets, nL = L.length / 7, rows = f.lrow, rp = f.rachis, nr = rp.length;
    if (nL < 4) continue;
    let fdx = X(rp[nr - 1][0]) - X(rp[0][0]), fdy = Y(rp[nr - 1][1]) - Y(rp[0][1]); const fl = Math.hypot(fdx, fdy) || 1; fdx /= fl; fdy /= fl;
    const facing = fdx * sun[0] + fdy * sun[1], pal = frondSet(f);
    let base = facing > 0.3 ? mix(pal[1], pal[2], 0.45) : facing < -0.3 ? mix(pal[1], pal[0], 0.5) : pal[1];
    if (back) base = mix(base, '#2a4a5a', 0.4);
    let path = groups.get(base); if (!path) groups.set(base, path = new Path2D());
    const skipEvery = sd < 400;
    for (let row = 0; row < 2; row++) {
      let n = 0, px = 0, py = 0, run = 0;
      const flush = () => {
        if (n >= 3) {
          for (let pass = 0; pass < 2; pass++) { // smooth the outline: a wash has no teeth
            let ax = polyA[0], ay = polyA[1];
            for (let i = 1; i < n - 1; i++) { const cx = polyA[i * 2], cy = polyA[i * 2 + 1]; polyA[i * 2] = (ax + 2 * cx + polyA[i * 2 + 2]) / 4; polyA[i * 2 + 1] = (ay + 2 * cy + polyA[i * 2 + 3]) / 4; ax = cx; ay = cy; }
          }
          path.moveTo(polyB[0], polyB[1]);
          for (let i = 0; i < n; i++) path.lineTo(polyA[i * 2], polyA[i * 2 + 1]);
          for (let i = n - 1; i >= 0; i--) path.lineTo(polyB[i * 2], polyB[i * 2 + 1]);
          path.closePath();
        }
        n = 0; run = 0;
      };
      for (let i = 0; i < nL; i++) {
        if (rows[i] !== row) continue;
        if (skipEvery && (i & 2)) continue;
        const o = i * 7, bx = X(L[o]), by = Y(L[o + 1]), ex = X(L[o + 4]), ey = Y(L[o + 5]);
        // a torn run of leaflets ends the polygon, so the wash never bridges a gap
        if (n >= 3 && Math.hypot(bx - px, by - py) > 2.6 * (run / n + 0.5)) flush();
        if (n) run += Math.hypot(bx - px, by - py);
        px = bx; py = by;
        polyA[n * 2] = bx + (ex - bx) * 0.74; polyA[n * 2 + 1] = by + (ey - by) * 0.74; polyB[n * 2] = bx; polyB[n * 2 + 1] = by; n++;
        if (ex < bx0) bx0 = ex; if (ex > bx1) bx1 = ex; if (ey < by0) by0 = ey; if (ey > by1) by1 = ey;
      }
      flush();
    }
  }
  if (bx1 < bx0) return;
  g.save(); g.globalAlpha = st.wash * (back ? 0.85 : 1);
  for (const [col, path] of groups) { g.fillStyle = sd > (PT) ? pat(g, col, 0.5) : col; g.fill(path); }
  g.restore();
}

function drawFrond(C, pose, f, back) {
  const { g, st, sun, X, Y, S, sd, k, hair, quiet, register } = C;
  const pal = frondSet(f), L = f.leaflets, nL = L.length / 7, rows = f.lrow;
  const rp = f.rachis, nr = rp.length;
  // how the whole frond faces the sun: its foot to its tip
  let fdx = X(rp[nr - 1][0]) - X(rp[0][0]), fdy = Y(rp[nr - 1][1]) - Y(rp[0][1]); const fl = Math.hypot(fdx, fdy) || 1; fdx /= fl; fdy /= fl;
  const facing = fdx * sun[0] + fdy * sun[1];
  const dark = back ? 0.4 : 0;
  const colShade = mix(pal[0], INK, 0.2 + dark * 0.6), colMid = mix(pal[1], INK, 0.12 + dark), colLit = dark ? mix(pal[2], INK, dark) : pal[2];
  const petCol = petioleColour(st, f);

  if (!back && !C.small && !C.skip.includes('s')) sheath(C, pose, f, petCol);

  // 2. the leaflets, inked
  if (scratch.length < nL * 9) scratch = new Float32Array(nL * 9 + 900);
  const sc = scratch, tone = new Uint8Array(nL);
  for (let i = 0; i < nL; i++) {
    const o = i * 7, q = i * 9;
    const bx = X(L[o]), by = Y(L[o + 1]), cx = X(L[o + 2]), cy = Y(L[o + 3]), ex = X(L[o + 4]), ey = Y(L[o + 5]);
    let dx = ex - bx, dy = ey - by; const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
    const lit = dx * sun[0] + dy * sun[1];
    tone[i] = lit > 0.38 ? 2 : lit < -0.15 ? 0 : 1;
    sc[q] = bx; sc[q + 1] = by; sc[q + 2] = cx; sc[q + 3] = cy; sc[q + 4] = ex; sc[q + 5] = ey;
    sc[q + 6] = Math.max(0.35 * hair, L[o + 6] * S); sc[q + 7] = dx; sc[q + 8] = dy;
  }
  g.save();
  g.lineCap = 'round';
  if (C.fine) {
    // close view: lens leaflets in wash colours, then an inked midrib on each
    const col = [colShade, colMid, colLit], pad = Math.max(0.35 * hair, S * 0.0008);
    for (let b = 0; b < 3; b++) {
      g.globalAlpha = (quiet ? 0 : [0.62, 0.66, 0.7][b]) * (back ? 0.9 : 1); g.fillStyle = quiet ? PAPER : pat(g, col[b], 0.55);
      for (let i = 0; i < nL; i++) {
        if (tone[i] !== b) continue;
        const q = i * 9, w = Math.max(pad, sc[q + 6]), dx = sc[q + 7], dy = sc[q + 8];
        g.beginPath(); g.moveTo(sc[q] - dy * w, sc[q + 1] + dx * w);
        g.quadraticCurveTo(sc[q + 2] - dy * w * 0.5, sc[q + 3] + dx * w * 0.5, sc[q + 4], sc[q + 5]);
        g.quadraticCurveTo(sc[q + 2] + dy * w * 0.5, sc[q + 3] - dx * w * 0.5, sc[q] + dy * w, sc[q + 1] - dx * w);
        g.fill();
      }
    }
  }
  const paths = [new Path2D(), new Path2D(), new Path2D()], ticks = new Path2D(), rim = new Path2D();
  const keep = st.keep, wantTicks = sd > 330 && st.ticks > 0 && !C.skip.includes('k');
  for (let i = 0; i < nL; i++) {
    if (keep < 1 && ((i * 7 + f.k * 3) % 10) / 10 >= keep) continue;
    const q = i * 9, t = tone[i];
    paths[t].moveTo(sc[q], sc[q + 1]); paths[t].quadraticCurveTo(sc[q + 2], sc[q + 3], sc[q + 4], sc[q + 5]);
    if (t === 2 && st.rim && !back) { rim.moveTo(sc[q] + sun[0] * hair * 1.1, sc[q + 1] + sun[1] * hair * 1.1); rim.quadraticCurveTo(sc[q + 2] + sun[0] * hair * 1.1, sc[q + 3] + sun[1] * hair * 1.1, sc[q + 4] + sun[0] * hair * 1.1, sc[q + 5] + sun[1] * hair * 1.1); }
    if (wantTicks && t === 0 && i % 5 === 0) {
      // hatching for form on the shaded leaflets: short strokes crossing at about 40 degrees
      const mx = (sc[q] + sc[q + 4]) / 2 + (sc[q + 2] - (sc[q] + sc[q + 4]) / 2) * 0.5, my = (sc[q + 1] + sc[q + 5]) / 2 + (sc[q + 3] - (sc[q + 1] + sc[q + 5]) / 2) * 0.5;
      const dx = sc[q + 7], dy = sc[q + 8], len = Math.hypot(sc[q + 4] - sc[q], sc[q + 5] - sc[q + 1]) * 0.3, sg = (i & 2) ? 1 : -1, ca = 0.77, sa = 0.64 * sg;
      ticks.moveTo(mx, my); ticks.lineTo(mx + (dx * ca - dy * sa) * len, my + (dx * sa + dy * ca) * len);
    }
  }
  const lw = C.fine ? Math.max(0.6 * hair, S * 0.0007) : hair; // hairline: 1 device pixel
  g.lineWidth = lw;
  const a = st.ink, ba = back ? 0.8 : 1;
  const strokeCols = quiet ? [INK, INK, INK] : [colShade, colMid, colLit];
  for (let b = 0; b < 3; b++) { g.globalAlpha = a[b] * ba * (C.fine ? 0.7 : 1); g.strokeStyle = strokeCols[b]; g.stroke(paths[b]); }
  if (wantTicks) { g.globalAlpha = (quiet ? 0.42 : 0.5) * ba; g.strokeStyle = quiet ? INK : colShade; g.stroke(ticks); }
  if (st.rim && !back) { g.globalAlpha = 0.55; g.strokeStyle = st.rim; g.stroke(rim); }
  g.restore();

  // 3. the petiole and rachis
  if (!C.skip.includes('r')) stalkRibbon(C, f, rp, petCol, pal, back);
}


// ── Fronds, batched: a pass draws every frond of a depth in a handful of calls ──
// The cost of a draw call, not its pixels, dominates a palm this thin, so the
// leaflets of all fronds go into one path per tone and palette, the ribbons
// into one per colour. Depth between fronds of one pass is lost to the wash
// that sits under all of them, which is how a painter would do it too.

const acc = (m, k) => { let v = m.get(k); if (!v) m.set(k, v = new Path2D()); return v; };
const PALS = [LEAF.young, LEAF.mature, LEAF.old, LEAF.dead];
const palIdx = f => (f.dead ? 3 : f.age < 0.18 ? 0 : f.age > 0.72 ? 2 : 1);

function drawFrondPass(C, pose, list, back) {
  const { g, st, sun, X, Y, S, sd, hair, quiet } = C;
  if (!list.length) return;
  frondWashes(C, list, back);
  const dark = back ? 0.4 : 0, ba = back ? 0.8 : 1;
  const leaf = new Map(), ticks = new Map(), rim = new Path2D();
  const keep = st.keep, wantTicks = sd > 330 && st.ticks > 0 && !C.skip.includes('k');
  const rach = new Map(), petM = new Map(), shadeP = new Path2D(), contour = new Path2D(), tkP = new Path2D(), fbP = new Path2D();
  const sh = { fill: new Map(), fib: new Path2D(), out: new Path2D() };
  for (const f of list) {
    const pi = palIdx(f), L = f.leaflets, nL = L.length / 7;
    if (!back && !C.small && !C.skip.includes('s')) sheathInto(C, pose, f, sh, pi);
    // leaflets
    for (let i = 0; i < nL; i++) {
      if (keep < 1 && ((i * 7 + f.k * 3) % 10) / 10 >= keep) continue;
      const o = i * 7;
      const bx = X(L[o]), by = Y(L[o + 1]), cx = X(L[o + 2]), cy = Y(L[o + 3]), ex = X(L[o + 4]), ey = Y(L[o + 5]);
      let dx = ex - bx, dy = ey - by; const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
      const lit = dx * sun[0] + dy * sun[1], t = lit > 0.38 ? 2 : lit < -0.15 ? 0 : 1;
      const p = acc(leaf, pi * 3 + t);
      p.moveTo(bx, by); p.quadraticCurveTo(cx, cy, ex, ey);
      if (t === 2 && st.rim && !back) { const rx = sun[0] * hair * 1.1, ry = sun[1] * hair * 1.1; rim.moveTo(bx + rx, by + ry); rim.quadraticCurveTo(cx + rx, cy + ry, ex + rx, ey + ry); }
      if (wantTicks && t === 0 && i % 5 === 0) {
        const mx = bx + (cx - bx) * 0.5 + (ex - bx) * 0.25, my = by + (cy - by) * 0.5 + (ey - by) * 0.25, tl = len * 0.3, sg = (i & 2) ? 1 : -1, ca = 0.77, sa = 0.64 * sg;
        const tp = acc(ticks, pi); tp.moveTo(mx, my); tp.lineTo(mx + (dx * ca - dy * sa) * tl, my + (dx * sa + dy * ca) * tl);
      }
    }
    if (!C.skip.includes('r')) ribbonInto(C, f, pi, back, rach, petM, shadeP, contour, tkP, fbP);
  }
  g.save(); g.lineCap = 'round'; g.lineWidth = hair;
  // 1. sheaths
  if (sh.fill.size) {
    g.globalAlpha = 0.96;
    for (const [pc, path] of sh.fill) { g.fillStyle = quiet ? PAPER : mix(pc, '#6e5530', 0.3); g.fill(path); }
    if (sd > 250) { g.globalAlpha = quiet ? 0.4 : 0.42; g.strokeStyle = quiet ? INK : '#2d2416'; g.stroke(sh.fib); }
    g.globalAlpha = quiet ? 0.7 : 0.55; g.strokeStyle = INK; g.stroke(sh.out);
  }
  // 2. leaflets, inked
  for (const [key, path] of leaf) {
    const pi = (key / 3) | 0, t = key % 3, pal = PALS[pi];
    const col = quiet ? INK : t === 0 ? mix(pal[0], INK, 0.2 + dark * 0.6) : t === 1 ? mix(pal[1], INK, 0.12 + dark) : (dark ? mix(pal[2], INK, dark) : pal[2]);
    g.globalAlpha = st.ink[t] * ba; g.strokeStyle = col; g.stroke(path);
  }
  for (const [pi, path] of ticks) { g.globalAlpha = (quiet ? 0.42 : 0.5) * ba; g.strokeStyle = quiet ? INK : mix(PALS[pi][0], INK, 0.2 + dark * 0.6); g.stroke(path); }
  if (st.rim && !back) { g.globalAlpha = 0.55; g.strokeStyle = st.rim; g.stroke(rim); }
  // 3. rachis and petiole ribbons
  g.globalAlpha = back ? 0.9 : 1;
  for (const [c, path] of rach) { g.fillStyle = c; g.fill(path); }
  for (const [c, path] of petM) { g.fillStyle = sd > (PT) && !quiet ? pat(g, c, 0.7) : c; g.fill(path); }
  if (!quiet && !C.small) { g.fillStyle = rgba(st.shade, 0.34); g.fill(shadeP); }
  if (sd > 700) { g.strokeStyle = quiet ? INK : '#2a2418'; g.globalAlpha = 0.45; g.stroke(tkP); g.globalAlpha = 0.22; g.stroke(fbP); }
  if (!C.small) { g.globalAlpha = quiet ? 0.75 : 0.6; g.strokeStyle = INK; g.stroke(contour); }
  g.restore();
}

function sheathInto(C, pose, f, sh, pi) {
  const { X, Y, S, sd, st } = C, rp = f.rachis, tr = pose.trunk, nt = tr.length;
  let dx = X(tr[nt - 3][0]) - X(tr[nt - 1][0]), dy = Y(tr[nt - 3][1]) - Y(tr[nt - 1][1]); const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
  const px = -dy, py = dx, bx = X(rp[0][0]), by = Y(rp[0][1]);
  const hw = S * 0.016 * (0.75 + 0.5 * (f.len / 0.36)), drop = S * (0.05 + 0.02 * f.age), tipx = bx + dx * drop, tipy = by + dy * drop;
  const pc = st.petiole[pi], p = acc(sh.fill, pc);
  const seg = q => {
    q.moveTo(bx - px * hw * 0.55 - dx * S * 0.006, by - py * hw * 0.55 - dy * S * 0.006);
    q.quadraticCurveTo(bx - px * hw * 1.15 + dx * drop * 0.35, by - py * hw * 1.15 + dy * drop * 0.35, tipx, tipy);
    q.quadraticCurveTo(bx + px * hw * 1.15 + dx * drop * 0.35, by + py * hw * 1.15 + dy * drop * 0.35, bx + px * hw * 0.55 - dx * S * 0.006, by + py * hw * 0.55 - dy * S * 0.006);
    q.closePath();
  };
  seg(p); seg(sh.out);
  if (sd > 250) {
    const w = sh.fib;
    for (let i = -2; i <= 2; i++) { const o = i * 0.24; w.moveTo(bx + px * hw * o, by + py * hw * o); w.quadraticCurveTo(bx + px * hw * o * 2.1 + dx * drop * 0.4, by + py * hw * o * 2.1 + dy * drop * 0.4, tipx + px * hw * o * 0.2, tipy + py * hw * o * 0.2); }
    for (const u of [0.28, 0.52]) {
      const cx = bx + dx * drop * u, cy = by + dy * drop * u, ww = hw * (1.05 - u * 1.0);
      w.moveTo(cx - px * ww, cy - py * ww); w.lineTo(cx + px * ww + dx * drop * 0.12, cy + py * ww + dy * drop * 0.12);
      w.moveTo(cx + px * ww, cy + py * ww); w.lineTo(cx - px * ww + dx * drop * 0.12, cy - py * ww + dy * drop * 0.12);
    }
  }
}

function ribbonInto(C, f, pi, back, rach, petM, shadeP, contour, tkP, fbP) {
  const { X, Y, S, st, sun, sd, hair, quiet } = C, rp = f.rachis, n = rp.length;
  const pal = PALS[pi], petCol = st.petiole[pi];
  const pet = Math.round((n - 1) * 0.27), uP = pet / (n - 1), lf = f.len / 0.36;
  const wB = S * (f.dead ? 0.0105 : 0.0125) * (0.65 + 0.35 * lf), wP = S * 0.0044 * (0.7 + 0.3 * lf), wT = Math.max(0.5 * hair, S * 0.0007);
  const Lr = [], Rr = [], Cc = [];
  for (let i = 0; i < n; i++) {
    const a = rp[Math.max(0, i - 1)], b = rp[Math.min(n - 1, i + 1)];
    let tx = X(b[0]) - X(a[0]), ty = Y(b[1]) - Y(a[1]); const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    const u = i / (n - 1);
    let w = u < uP ? lerp(wB, wP, Math.pow(u / uP, 0.7)) : lerp(wP, wT, Math.pow((u - uP) / (1 - uP), 0.85));
    w *= 1 + 0.07 * Math.sin(i * 2.3 + f.k * 1.7); w /= 2;
    const x = X(rp[i][0]), y = Y(rp[i][1]);
    Lr.push([x - ty * w, y + tx * w]); Rr.push([x + ty * w, y - tx * w]); Cc.push([x, y]);
  }
  const ribbon = (p, i0, i1) => {
    for (let i = i0; i <= i1; i++) (i === i0 ? p.moveTo(Lr[i][0], Lr[i][1]) : p.lineTo(Lr[i][0], Lr[i][1]));
    for (let i = i1; i >= i0; i--) p.lineTo(Rr[i][0], Rr[i][1]);
    p.closePath();
  };
  const rachCol = quiet ? INK : mix(mix(petCol, pal[0], 0.55), INK, back ? 0.45 : 0.12);
  const petFill = quiet ? PAPER : mix(petCol, INK, back ? 0.4 : 0);
  { const q = acc(rach, rachCol), i0 = Math.max(0, pet - 1); q.moveTo(Lr[i0][0], Lr[i0][1]); for (let i = i0 + 1; i < n; i += 2) q.lineTo(Lr[i][0], Lr[i][1]); q.lineTo(Lr[n - 1][0], Lr[n - 1][1]); q.lineTo(Rr[n - 1][0], Rr[n - 1][1]); for (let i = n - 1 - ((n - 1 - i0) & 1); i >= i0; i -= 2) q.lineTo(Rr[i][0], Rr[i][1]); q.closePath(); }
  ribbon(acc(petM, petFill), 0, pet);
  if (C.small) return;
  ribbon(contour, 0, pet);
  if (quiet) ribbon(contour, Math.max(0, pet - 1), n - 1);
  const mid = Math.max(1, pet >> 1), nx = -(Cc[mid + 1][1] - Cc[mid - 1][1]), ny = Cc[mid + 1][0] - Cc[mid - 1][0];
  const E = (nx * sun[0] + ny * sun[1]) < 0 ? Lr : Rr;
  for (let i = 0; i <= pet; i++) (i ? shadeP.lineTo(E[i][0], E[i][1]) : shadeP.moveTo(E[i][0], E[i][1]));
  for (let i = pet; i >= 0; i--) shadeP.lineTo((E[i][0] + Cc[i][0]) / 2, (E[i][1] + Cc[i][1]) / 2);
  shadeP.closePath();
  if (sd > 700) {
    for (const o of [-0.35, 0.35]) for (let i = 0; i <= pet; i++) { const x = Cc[i][0] + (Rr[i][0] - Lr[i][0]) * 0.5 * o, y = Cc[i][1] + (Rr[i][1] - Lr[i][1]) * 0.5 * o; i ? fbP.lineTo(x, y) : fbP.moveTo(x, y); }
  }
}

/** Frond foot: a fibrous sheath that broadens where it clasps the stem. */
function sheath(C, pose, f, petCol) {
  const { g, X, Y, S, st, sd, quiet, hair } = C, rp = f.rachis, tr = pose.trunk, nt = tr.length;
  let dx = X(tr[nt - 3][0]) - X(tr[nt - 1][0]), dy = Y(tr[nt - 3][1]) - Y(tr[nt - 1][1]); const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
  const px = -dy, py = dx, bx = X(rp[0][0]), by = Y(rp[0][1]);
  const hw = S * 0.016 * (0.75 + 0.5 * (f.len / 0.36)), drop = S * (0.05 + 0.02 * f.age);
  const tipx = bx + dx * drop, tipy = by + dy * drop;
  const p = new Path2D();
  p.moveTo(bx - px * hw * 0.55 - dx * S * 0.006, by - py * hw * 0.55 - dy * S * 0.006);
  p.quadraticCurveTo(bx - px * hw * 1.15 + dx * drop * 0.35, by - py * hw * 1.15 + dy * drop * 0.35, tipx, tipy);
  p.quadraticCurveTo(bx + px * hw * 1.15 + dx * drop * 0.35, by + py * hw * 1.15 + dy * drop * 0.35, bx + px * hw * 0.55 - dx * S * 0.006, by + py * hw * 0.55 - dy * S * 0.006);
  p.closePath();
  g.save();
  g.fillStyle = quiet ? PAPER : (sd > (PT) ? pat(g, mix(petCol, '#6e5530', 0.3), 0.6) : mix(petCol, '#6e5530', 0.3)); g.globalAlpha = 0.96; g.fill(p);
  if (sd > 600) {
    // the woven fibre: strands down the sheath, crossed by two diagonal courses
    g.globalAlpha = quiet ? 0.4 : 0.42; g.strokeStyle = quiet ? INK : '#2d2416'; g.lineWidth = hair; g.lineCap = 'round';
    const w = new Path2D();
    for (let i = -2; i <= 2; i++) { const o = i * 0.24; w.moveTo(bx + px * hw * 0.5 * o * 2, by + py * hw * 0.5 * o * 2); w.quadraticCurveTo(bx + px * hw * o * 2.1 + dx * drop * 0.4, by + py * hw * o * 2.1 + dy * drop * 0.4, tipx + px * hw * o * 0.2, tipy + py * hw * o * 0.2); }
    for (const u of [0.28, 0.52]) {
      const cx = bx + dx * drop * u, cy = by + dy * drop * u, ww = hw * (1.05 - u * 1.0);
      w.moveTo(cx - px * ww, cy - py * ww + 0.0); w.lineTo(cx + px * ww + dx * drop * 0.12, cy + py * ww + dy * drop * 0.12);
      w.moveTo(cx + px * ww, cy + py * ww); w.lineTo(cx - px * ww + dx * drop * 0.12, cy - py * ww + dy * drop * 0.12);
    }
    g.stroke(w);
  }
  g.globalAlpha = quiet ? 0.7 : 0.55; g.strokeStyle = INK; g.lineWidth = hair; g.stroke(p);
  g.restore();
  void st;
}

/** The bare petiole (broad, pale straw to green, a darker shade side) running into the tapering rachis. */
function stalkRibbon(C, f, rp, petCol, pal, back) {
  const { g, X, Y, S, st, sun, sd, hair, quiet } = C, n = rp.length;
  const pet = Math.round((n - 1) * 0.27), uP = pet / (n - 1), lf = f.len / 0.36;
  const wB = S * (f.dead ? 0.0105 : 0.0125) * (0.65 + 0.35 * lf), wP = S * 0.0044 * (0.7 + 0.3 * lf), wT = Math.max(0.5 * hair, S * 0.0007);
  const Lr = [], Rr = [], Cc = [];
  for (let i = 0; i < n; i++) {
    const a = rp[Math.max(0, i - 1)], b = rp[Math.min(n - 1, i + 1)];
    let tx = X(b[0]) - X(a[0]), ty = Y(b[1]) - Y(a[1]); const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    const u = i / (n - 1);
    let w = u < uP ? lerp(wB, wP, Math.pow(u / uP, 0.7)) : lerp(wP, wT, Math.pow((u - uP) / (1 - uP), 0.85));
    w *= 1 + 0.07 * Math.sin(i * 2.3 + f.k * 1.7); // a slight waver
    w /= 2;
    const x = X(rp[i][0]), y = Y(rp[i][1]);
    Lr.push([x - ty * w, y + tx * w]); Rr.push([x + ty * w, y - tx * w]); Cc.push([x, y]);
  }
  const ribbon = (i0, i1) => {
    const p = new Path2D();
    for (let i = i0; i <= i1; i++) (i === i0 ? p.moveTo(Lr[i][0], Lr[i][1]) : p.lineTo(Lr[i][0], Lr[i][1]));
    for (let i = i1; i >= i0; i--) p.lineTo(Rr[i][0], Rr[i][1]);
    p.closePath(); return p;
  };
  const rachCol = quiet ? INK : mix(mix(petCol, pal[0], 0.55), INK, back ? 0.45 : 0.12);
  const petFill = quiet ? PAPER : mix(petCol, INK, back ? 0.4 : 0);
  g.save();
  g.globalAlpha = back ? 0.9 : 1;
  g.fillStyle = rachCol; g.fill(ribbon(Math.max(0, pet - 1), n - 1));
  const pp = ribbon(0, pet);
  if (C.small) { g.fillStyle = petFill; g.fill(pp); g.restore(); return; }
  g.fillStyle = sd > (PT) && !quiet ? pat(g, petFill, 0.7) : petFill; g.fill(pp);
  // form: the half away from the sun in a wash, and strokes across it
  const mid = Math.max(1, pet >> 1), nx = -(Cc[mid + 1][1] - Cc[mid - 1][1]), ny = Cc[mid + 1][0] - Cc[mid - 1][0];
  const shadeIsL = (nx * sun[0] + ny * sun[1]) < 0;
  const E = shadeIsL ? Lr : Rr;
  const sh = new Path2D();
  for (let i = 0; i <= pet; i++) (i ? sh.lineTo(E[i][0], E[i][1]) : sh.moveTo(E[i][0], E[i][1]));
  for (let i = pet; i >= 0; i--) sh.lineTo((E[i][0] + Cc[i][0]) / 2 + (E[i][0] - Cc[i][0]) * 0.0, (E[i][1] + Cc[i][1]) / 2);
  sh.closePath();
  if (!quiet) { g.fillStyle = rgba(st.shade, 0.34); g.fill(sh); }
  g.lineCap = 'round'; g.lineWidth = hair; g.strokeStyle = quiet ? INK : mix(petFill, INK, 0.75);
  if (sd > 700) {
    const tk = new Path2D();
    for (let i = 1; i < pet; i++) { if (quiet && (i & 1)) continue; tk.moveTo(E[i][0], E[i][1]); tk.lineTo((E[i][0] + Cc[i][0]) / 2 + (Cc[i][0] - E[i][0]) * 0.25, (E[i][1] + Cc[i][1]) / 2 + (Cc[i][1] - E[i][1]) * 0.25); }
    g.globalAlpha = 0.5; g.stroke(tk);
    // two long fibre lines run down the bare stalk
    const fb = new Path2D();
    for (const o of [-0.35, 0.35]) for (let i = 0; i <= pet; i++) { const x = Cc[i][0] + (Rr[i][0] - Lr[i][0]) * 0.5 * o, y = Cc[i][1] + (Rr[i][1] - Lr[i][1]) * 0.5 * o; i ? fb.lineTo(x, y) : fb.moveTo(x, y); }
    g.globalAlpha = 0.22; g.stroke(fb);
  }
  // the contour: one hairline round the whole piece
  g.globalAlpha = quiet ? 0.75 : 0.6; g.strokeStyle = INK; g.stroke(pp);
  if (quiet) g.stroke(ribbon(Math.max(0, pet - 1), n - 1));
  g.restore();
}

// ── The mass of old leaf bases at the top of the stem ─────────────────────

function drawBoots(C, pose) {
  const { g, X, Y, S, st, quiet, hair, seed, sd } = C, cx = X(pose.crown[0]), cy = Y(pose.crown[1]), r = S * 0.026;
  g.save();
  g.fillStyle = quiet ? PAPER : mix(st.trunk, '#2d2416', 0.5);
  g.globalAlpha = 0.95;
  g.beginPath(); g.ellipse(cx, cy + r * 0.5, r, r * 1.2, 0, 0, TAU); g.fill();
  if (sd > 250) {
    // woven fibre: two diagonal courses, then loose strands
    g.save(); g.beginPath(); g.ellipse(cx, cy + r * 0.5, r, r * 1.2, 0, 0, TAU); g.clip();
    g.strokeStyle = quiet ? INK : '#d9c58f'; g.globalAlpha = quiet ? 0.4 : 0.3; g.lineWidth = hair; g.beginPath();
    const c = r * 0.34;
    for (let u = -2 * r; u < 2 * r; u += c) { g.moveTo(cx + u, cy - r); g.lineTo(cx + u + r * 1.6, cy + r * 2); g.moveTo(cx + u, cy - r); g.lineTo(cx + u - r * 1.6, cy + r * 2); }
    g.stroke(); g.restore();
    const rr = rng(seed * 3 + 9);
    g.strokeStyle = quiet ? INK : '#e8d9a8'; g.globalAlpha = 0.45; g.lineCap = 'round'; g.beginPath();
    for (let i = 0; i < 16; i++) { const a = rr() * TAU, d = r * rr.range(0.5, 1.0), l = r * rr.range(0.4, 0.8); const x = cx + Math.cos(a) * d, y = cy + r * 0.5 + Math.sin(a) * d * 1.2; g.moveTo(x, y); g.lineTo(x + Math.cos(a + 0.6) * l, y + Math.sin(a + 0.6) * l + l * 0.3); }
    g.stroke();
  }
  g.globalAlpha = quiet ? 0.7 : 0.55; g.strokeStyle = INK; g.lineWidth = hair; g.beginPath(); g.ellipse(cx, cy + r * 0.5, r, r * 1.2, 0, 0, TAU); g.stroke();
  g.restore();
}

function drawSpathe(C, sp) {
  const { g, X, Y, S, quiet, hair } = C;
  const ax = X(sp.a[0]), ay = Y(sp.a[1]), bx = X(sp.b[0]), by = Y(sp.b[1]);
  let dx = bx - ax, dy = by - ay; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
  const w = sp.w * S, p = new Path2D();
  p.moveTo(ax - dy * w, ay + dx * w);
  p.quadraticCurveTo((ax + bx) / 2 - dy * w * 1.5, (ay + by) / 2 + dx * w * 1.5, bx, by);
  p.quadraticCurveTo((ax + bx) / 2 + dy * w * 1.5, (ay + by) / 2 - dx * w * 1.5, ax + dy * w, ay - dx * w);
  g.save();
  g.fillStyle = quiet ? PAPER : '#ecdca6'; g.fill(p);
  g.strokeStyle = INK; g.globalAlpha = 0.8; g.lineWidth = Math.max(hair, S * 0.0013); g.stroke(p);
  g.restore();
}

// ── Nuts: pointed ovoids, three-sided, clustered on a branched stalk ───────

const nutColour = (st, c) => (c < 0.58 ? st.nut[0] : c < 0.85 ? st.nut[1] : c < 0.95 ? st.nut[2] : st.nut[3]);

function drawBunch(C, b) {
  const { g, X, Y, S, st, sun, sd, quiet, hair } = C;
  const ax = X(b.anchor[0]), ay = Y(b.anchor[1]), ex = X(b.end[0]), ey = Y(b.end[1]);
  g.save();
  g.lineCap = 'round';
  // the main stalk, then a branch to each nut from a point up the stalk, the nearest nuts clasped close
  const cxs = ax + (ex - ax) * 0.2, cys = ay + (ey - ay) * 0.7;
  g.strokeStyle = quiet ? INK : st.stalk; g.lineWidth = Math.max(hair * 1.2, S * 0.0026);
  g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo(cxs, cys, ex, ey); g.stroke();
  const nuts = b.nuts.slice().sort((p, q) => p.z - q.z), nn = nuts.length;
  g.lineWidth = hair; g.globalAlpha = 0.9;
  g.beginPath();
  for (const n of b.nuts) {
    const u = 0.25 + 0.7 * (n.u ?? 0.5), tt = u, px = (1 - tt) * (1 - tt) * ax + 2 * (1 - tt) * tt * cxs + tt * tt * ex, py = (1 - tt) * (1 - tt) * ay + 2 * (1 - tt) * tt * cys + tt * tt * ey;
    g.moveTo(px, py); g.quadraticCurveTo(px + (X(n.x) - px) * 0.3, py + (Y(n.y) - py) * 0.8, X(n.x), Y(n.y) - S * 0.004);
  }
  g.stroke();
  g.globalAlpha = 1;
  const fineNut = sd > 300 && !C.small;
  for (let i = 0; i < nn; i++) {
    const n = nuts[i], x = X(n.x), y = Y(n.y), r = n.r * S;
    let ax2 = x - ex, ay2 = y - ey + r * 1.2; const al = Math.hypot(ax2, ay2) || 1; ax2 /= al; ay2 /= al; // the pointed end looks away from the stalk
    const nxv = -ay2, nyv = ax2; // across
    const P = (lx, ly) => [x + lx * nxv + ly * ax2, y + lx * nyv + ly * ay2];
    const path = new Path2D();
    let p = P(0, -r * 0.96); path.moveTo(p[0], p[1]);
    let c1 = P(r * 0.66, -r * 1.0), c2 = P(r * 1.02, -r * 0.22), e = P(r * 0.84, r * 0.45); path.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], e[0], e[1]);
    c1 = P(r * 0.6, r * 0.95); c2 = P(r * 0.1, r * 1.34); e = P(0, r * 1.6); path.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], e[0], e[1]);
    c1 = P(-r * 0.1, r * 1.34); c2 = P(-r * 0.6, r * 0.95); e = P(-r * 0.84, r * 0.45); path.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], e[0], e[1]);
    c1 = P(-r * 1.02, -r * 0.22); c2 = P(-r * 0.66, -r * 1.0); e = P(0, -r * 0.96); path.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], e[0], e[1]);
    path.closePath();
    const col = nutColour(st, n.c);
    g.fillStyle = quiet ? PAPER : sd > (PT) ? pat(g, col, 0.7) : mix(col, st.nutShade, 0.16); g.fill(path);
    // the side away from the sun, in shade: a wash through a clip, then hatching
    const away = (nxv * sun[0] + nyv * sun[1]) > 0 ? -1 : 1; // which across-side faces away
    if (fineNut) {
      const clipIt = sd > (PT);
      g.save(); if (clipIt) g.clip(path);
      if (!quiet && clipIt) { g.fillStyle = rgba(st.nutShade, 0.42); const q = P(away * r * 0.95, r * 0.1); g.beginPath(); g.ellipse(q[0], q[1], r * 0.95, r * 1.3, Math.atan2(ay2, ax2) - Math.PI / 2, 0, TAU); g.fill(); }
      g.strokeStyle = quiet ? INK : st.nutShade; g.globalAlpha = 0.55; g.lineWidth = hair; g.beginPath();
      for (let j = 0; j < 4; j++) { const a0 = P(away * r * 0.95, -r * 0.5 + j * r * 0.45), a1 = P(away * r * 0.25, -r * 0.2 + j * r * 0.5); g.moveTo(a0[0], a0[1]); g.lineTo(a1[0], a1[1]); }
      g.stroke();
      g.restore();
      // three-sided: the facet toward the sun a touch lighter, the one away a touch darker, apex to shoulder
      { const fa = new Path2D(), fb = new Path2D(); const s2 = -away;
        let q0 = P(0, r * 1.5), q1 = P(s2 * r * 0.78, r * 0.35), q2 = P(s2 * r * 0.4, -r * 0.7), q3 = P(0.02 * r, -r * 0.55);
        fa.moveTo(q0[0], q0[1]); fa.lineTo(q1[0], q1[1]); fa.lineTo(q2[0], q2[1]); fa.lineTo(q3[0], q3[1]); fa.closePath();
        q1 = P(away * r * 0.78, r * 0.35); q2 = P(away * r * 0.4, -r * 0.7);
        fb.moveTo(q0[0], q0[1]); fb.lineTo(q1[0], q1[1]); fb.lineTo(q2[0], q2[1]); fb.lineTo(q3[0], q3[1]); fb.closePath();
        g.globalAlpha = 1; g.fillStyle = rgba(PAPER, quiet ? 0 : 0.18); g.fill(fa); g.fillStyle = rgba(st.nutShade, quiet ? 0 : 0.16); g.fill(fb); }
      // the three ridges: two show, running from the point toward the stalk
      g.strokeStyle = quiet ? INK : mix(col, INK, 0.7); g.globalAlpha = 0.5; g.beginPath();
      for (const o of [-0.36, 0.3]) { const a0 = P(o * r, r * 1.3), a1 = P(o * r * 1.5, r * 0.2), a2 = P(o * r * 0.9, -r * 0.7); g.moveTo(a0[0], a0[1]); g.quadraticCurveTo(a1[0], a1[1], a2[0], a2[1]); }
      g.stroke(); g.globalAlpha = 1;
      // a dab of light on the sun side
      const hl = P(-away * r * 0.38, -r * 0.35); g.fillStyle = rgba(PAPER, quiet ? 0.0 : 0.5); g.beginPath(); g.ellipse(hl[0], hl[1], r * 0.18, r * 0.11, Math.atan2(ay2, ax2), 0, TAU); g.fill();
    }
    g.strokeStyle = INK; g.globalAlpha = 0.72; g.lineWidth = Math.max(hair, S * 0.0011); g.stroke(path); g.globalAlpha = 1;
  }
  g.restore();
}
