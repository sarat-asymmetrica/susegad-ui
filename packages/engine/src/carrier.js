// The carrier contract, the pure half. Plain JS, no canvas, no DOM, no stored state: a carrier is a function of its own
// time t, and the kit never holds it.
//
// A CARRIER is anything words are printed on and physics moves: a cloth banner, a pennant, a canoe's strake, a patch of
// wet sand. The words are laid once, in the carrier's own flat rectangle (its UV, in layout px), and stay still there.
// All the motion is in the map from that rectangle to the screen.
//
//   dims            { w, h }  the UV rectangle in layout px (the calm rectangle pretext lays into)
//   at(a, b, out?)  [x, y]    the screen point of the PRINT layer at fractions a (across, 0..1) and b (down, 0..1).
//                             If the carrier turns its print inside the cloth (a pennant levels its word), that turn
//                             is folded into at(): at() is where printed things go, not where the cloth is.
//   outline()       [[x,y]..] the carrier's drawn edge as a closed screen polygon (what the print must stay inside).
//                             Default: the edge of the UV rectangle sampled through at().
//   world?(a, b)    [x,y,z]   the same point in 3D (x right, y down, z toward the viewer; screen y is y + sp*z).
//                             Only the edge-on gauge needs it; a flat carrier may leave it out.
//   tautness?(a, b) 0..1      the legibility field at t: 1 = drawn flat and calm, 0 = free to flap. Words are placed where
//                             this is high (carrier-text.js readingRect). Default: 1 everywhere (a rigid sign).
//   jac?(a, b)      [j11,j21,j12,j22]  an analytic Jacobian of at() in UV px (columns: d/du, d/dv). Default: the secant over
//                             the glyph's own box (jacobianAt), which is what a reader sees.
//   print?          0..1      how much of the printing shows now (a gathered banner folds its print away). Default 1.
//   sp?             screen y per unit z (default 0.2, the palm sketch's camera pitch).
//
// Graduated from the lab's carrier kit (lab/scapes, carrier-kit/), which lifted these from the bunting sketch:
//   glyphJacobians  -> jacobianAt / svd2 here (same secant, same singular values)
//   outlineOf       -> outlineFromAt
// A carrier is a function of its own time; the kit holds none. A scene writes one carrier per frame.

export const SP = 0.2;

/** The singular values of the 2x2 [[j11, j12], [j21, j22]], and what they mean for reading. Lifted from bunting.js glyphJacobians. */
export function svd2(j11, j21, j12, j22) {
  const A = j11 * j11 + j21 * j21 + j12 * j12 + j22 * j22, D = j11 * j22 - j12 * j21, rt = Math.sqrt(Math.max(0, A * A - 4 * D * D));
  const smax = Math.sqrt((A + rt) / 2), smin = Math.sqrt(Math.max(0, (A - rt) / 2));
  return { smin, smax, cond: smax / Math.max(1e-9, smin), tilt: Math.atan2(j21, j11), sx: Math.hypot(j11, j21), sy: Math.hypot(j12, j22), det: D };
}

/**
 * The Jacobian of the UV -> screen map over a box centred at (cx, cy) UV px with half extents (hx, hy): the secant through three
 * corners, as bunting measures a glyph. Returns the svd2 record (smin, smax, cond, tilt, sx, sy, det).
 */
export function jacobianAt(c, cx, cy, hx = 2, hy = 2, p00 = [0, 0], p10 = [0, 0], p01 = [0, 0]) {
  const { w, h } = c.dims;
  if (c.jac) { const j = c.jac(cx / w, cy / h); return svd2(j[0], j[1], j[2], j[3]); }
  c.at((cx - hx) / w, (cy - hy) / h, p00); c.at((cx + hx) / w, (cy - hy) / h, p10); c.at((cx - hx) / w, (cy + hy) / h, p01);
  return svd2((p10[0] - p00[0]) / (2 * hx), (p10[1] - p00[1]) / (2 * hx), (p01[0] - p00[0]) / (2 * hy), (p01[1] - p00[1]) / (2 * hy));
}

/** The outline of a carrier from its own at(): n samples along each side of the UV rectangle, clockwise from the top left. */
export function outlineFromAt(at, n = 16) {
  const o = [], p = [0, 0];
  const push = (a, b) => { at(a, b, p); o.push([p[0], p[1]]); };
  for (let i = 0; i < n; i++) push(i / n, 0);
  for (let i = 0; i < n; i++) push(1, i / n);
  for (let i = 0; i < n; i++) push(1 - i / n, 1);
  for (let i = 0; i < n; i++) push(0, 1 - i / n);
  return o;
}

/**
 * Make a carrier from a spec, filling the optional parts with their defaults. The spec's functions may write into `out`
 * (to avoid allocating); the defaults do.
 * @param {{ name?: string, dims: {w:number,h:number}, at: Function, outline?: Function|number[][], world?: Function, tautness?: Function, jac?: Function, print?: number, sp?: number, t?: number }} s
 */
export function defineCarrier(s) {
  if (!s || !s.dims || !(s.dims.w > 0) || !(s.dims.h > 0)) throw new Error('carrier: dims {w, h} must be positive');
  if (typeof s.at !== 'function') throw new Error('carrier: at(a, b, out) is required');
  const at = (a, b, out = [0, 0]) => s.at(a, b, out) ?? out;
  const outlineSpec = s.outline;
  let memoOutline = null;
  const c = {
    name: s.name ?? 'carrier', dims: s.dims, at, t: s.t ?? 0,
    world: s.world ?? null, jac: s.jac ?? null, print: s.print ?? 1, sp: s.sp ?? SP,
    tautness: s.tautness ?? (() => 1),
    outline: typeof outlineSpec === 'function' ? outlineSpec : () => (memoOutline ??= Array.isArray(outlineSpec) ? outlineSpec : outlineFromAt(at)),
  };
  return c;
}

/**
 * Does a carrier keep the contract? Returns the list of problems (empty = fine). Cheap enough for a test or a dev overlay.
 * Checks: at() finite and non-degenerate on a grid; outline a closed polygon of at least 3 finite points; tautness in 0..1;
 * print in 0..1; world (if given) agrees with at() through sp; the UV map is not folded over itself at the centre (det != 0).
 */
export function checkCarrier(c, n = 8) {
  const bad = [];
  const p = [0, 0], q = [0, 0, 0];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const a = i / n, b = j / n;
    c.at(a, b, p);
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) { bad.push(`at(${a}, ${b}) is not finite`); continue; }
    const tt = c.tautness(a, b);
    if (!(tt >= 0 && tt <= 1)) bad.push(`tautness(${a}, ${b}) = ${tt} is outside 0..1`);
    if (c.world) {
      c.world(a, b, q);
      if (Math.abs(q[0] - p[0]) > 1e-6 || Math.abs(q[1] + c.sp * q[2] - p[1]) > 1e-6) bad.push(`world(${a}, ${b}) disagrees with at() through sp`);
    }
  }
  const o = c.outline();
  if (!Array.isArray(o) || o.length < 3 || o.some(pt => !Number.isFinite(pt[0]) || !Number.isFinite(pt[1]))) bad.push('outline is not a polygon of finite points');
  if (!(c.print >= 0 && c.print <= 1)) bad.push(`print = ${c.print} is outside 0..1`);
  const J = jacobianAt(c, c.dims.w / 2, c.dims.h / 2, 6, 6);
  if (!(J.smin > 1e-6)) bad.push('the map is degenerate at the centre (smin ~ 0)');
  return bad;
}

/** Point in polygon (even-odd), screen px. Lifted from bunting's tools/outside.mjs. */
export function inPoly(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** Distance from a point to a polygon's edge. */
export function distToPoly(poly, x, y) {
  let d = 1e9;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length], dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    d = Math.min(d, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return d;
}

