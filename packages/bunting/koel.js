// The koel, for the bunting sketch, in the palm sketch's hand: a fill, an ink line round every part, hatching where the form turns,
// a thin wash for the sheen. The flying drawing's pose comes from the palm sketch's (palm/main.js drawKoel, a page script that cannot
// be imported); round 4 gave it the house line and shrank it (round 3's flat, saturated cartoon had lost it); the perched one is new:
// wings folded, tail hanging, legs to the cord. Both face +x before the flip (dir -1 turns her to face left).
// The male: glossy black, a *subtle* blue-green sheen in the wash, a pale green bill, a red eye. The female: brown, spotted cream, barred in hatch.

import { TAU, lerp, clamp } from '../engine/index.js';
import { INK } from '../palm/draw.js';

/** How big she is drawn (the palm sketch's flying one is 1.7): about 70% of round 3's 5.2, still a bird you can read across a hall. */
export const KOEL_SCALE = 3.65;
const CREAM = '#f1e2bd', BILL = '#cfe0a0', RED = '#c8202a', SHEEN = '#3a7f7c';
const palette = female => (female
  ? { body: '#7b5637', dark: '#4b3120', wing: '#8f6a45' }
  : { body: '#16181e', dark: '#0b0c10', wing: '#1e2228' });

/** Fill the current path, then the house ink line round it. */
function inked(g, fill, lw = 0.42, alpha = 0.92) { g.fillStyle = fill; g.fill(); g.strokeStyle = INK; g.globalAlpha = alpha; g.lineWidth = lw; g.stroke(); g.globalAlpha = 1; }
/** A little run of hatch strokes in ink: n lines from (x0, y0) stepping by (dx, dy), each the vector (lx, ly) long. */
function hatch(g, x0, y0, dx, dy, lx, ly, n, alpha = 0.55, lw = 0.3) {
  g.strokeStyle = INK; g.globalAlpha = alpha; g.lineWidth = lw; g.beginPath();
  for (let i = 0; i < n; i++) { g.moveTo(x0 + dx * i, y0 + dy * i); g.lineTo(x0 + dx * i + lx, y0 + dy * i + ly); }
  g.stroke(); g.globalAlpha = 1;
}
/** The sheen: a thin blue-green wash laid along a curve, soft and low (the male only: glossy black takes it, brown does not). */
function sheen(g, female, pts, a = 0.34, lw = 1.5) {
  if (female) return;
  g.strokeStyle = SHEEN; g.globalAlpha = a; g.lineWidth = lw; g.beginPath(); g.moveTo(pts[0], pts[1]); g.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]); g.stroke(); g.globalAlpha = 1;
}
const spots = (g, female, pts) => {
  if (!female) return;
  for (const [px, py, r] of pts) { g.fillStyle = CREAM; g.beginPath(); g.arc(px, py, r, 0, TAU); g.fill(); g.strokeStyle = INK; g.globalAlpha = 0.5; g.lineWidth = 0.2; g.stroke(); g.globalAlpha = 1; }
};
const eye = (g, x, y, r) => {
  g.beginPath(); g.arc(x, y, r, 0, TAU); inked(g, RED, 0.3);
  g.fillStyle = '#0a0b10'; g.beginPath(); g.arc(x + 0.15, y, r * 0.42, 0, TAU); g.fill();
};

/** An Asian koel in flight: a long graduated tail, a blade of a wing swung by the flap, the head and bill forward. */
export function drawKoelFlying(g, x, y, dir, flap, s, female = false) {
  g.save(); g.translate(x, y); g.scale(dir * s, s); g.lineJoin = 'round'; g.lineCap = 'round';
  const wing = Math.sin(flap), { body, dark, wing: wcol } = palette(female);
  const wingPath = a => {
    const ty = -13 * wing * a, tx = -4 - 5 * Math.abs(wing) * a;
    g.beginPath(); g.moveTo(4, -1.4);
    g.quadraticCurveTo(-1, -2 + ty * 0.7, tx, ty);
    g.quadraticCurveTo(tx + 5, ty * 0.45, -5.5, 0.6); g.closePath();
    return [tx, ty];
  };
  // the far wing, a shade down and behind
  g.globalAlpha = 0.85; wingPath(0.8); inked(g, dark, 0.38, 0.8); g.globalAlpha = 1;
  // tail: long and graduated, the koel's best feature; the female's is barred, the male's takes a thread of sheen
  g.beginPath(); g.moveTo(-5, -1.3); g.quadraticCurveTo(-15, -1.6, -27, 2.4); g.quadraticCurveTo(-28.5, 3.8, -26, 4.4); g.quadraticCurveTo(-14, 3.6, -4.5, 2.2); g.closePath(); inked(g, dark);
  if (female) { g.strokeStyle = CREAM; g.globalAlpha = 0.9; g.lineWidth = 0.65; for (let i = 0; i < 4; i++) { const u = -9 - i * 4.4; g.beginPath(); g.moveTo(u, -0.5 + i * 0.5); g.lineTo(u - 0.6, 3 + i * 0.5); g.stroke(); } g.globalAlpha = 1; }
  else sheen(g, false, [-8, 0.2, -17, 0.6, -25, 3], 0.3, 0.7);
  // body, a teardrop; the head over it
  g.beginPath(); g.moveTo(10, -1.4); g.quadraticCurveTo(7, -3.8, -1, -3); g.quadraticCurveTo(-8, -2, -7, 0.6); g.quadraticCurveTo(0, 3.6, 8, 2); g.closePath(); inked(g, body);
  g.beginPath(); g.arc(8.6, -1.1, 2.9, 0, TAU); inked(g, body);
  // under the body the form turns from the sun: hatch; the sheen runs along the back
  hatch(g, 6, 1.2, -2.3, 0.2, -1, 1.6, 5, female ? 0.6 : 0.5);
  sheen(g, female, [6.2, -3.1, 0, -3.9, -5.4, -2.3]);
  sheen(g, female, [9.2, -3.2, 8.2, -3.8, 6.6, -3.2], 0.3, 1.1);
  spots(g, female, [[3, -1.4, 0.55], [0, -2, 0.5], [-3, -1.3, 0.55], [5.2, 0.6, 0.5], [1.4, 1, 0.5], [-2, 1, 0.45]]);
  // bill, pale green; the eye red
  g.beginPath(); g.moveTo(10.8, -2.4); g.quadraticCurveTo(14.4, -2.1, 15.4, -0.4); g.quadraticCurveTo(13, 0.5, 10.5, 0.1); g.closePath(); inked(g, BILL, 0.34);
  eye(g, 9, -1.8, 1.15);
  // the near wing, lighter so it reads against the body; hatched along its feathers, the sheen on its leading edge
  const [tx, ty] = wingPath(1); inked(g, wcol, 0.42);
  hatch(g, 2.4, -1.2, -1.3, 0.1, (tx - 2) * 0.7, ty * 0.5, 4, 0.5, 0.3);
  sheen(g, female, [3.4, -1.9, -1.4, -2.4 + ty * 0.65, tx + 0.8, ty + 0.6], 0.4, 1.2);
  spots(g, female, [[-3, -3.5 - wing * 2.5, 0.5], [-5.5, -5 - wing * 5, 0.5], [-1, -2.6 - wing * 1.2, 0.45]]);
  g.restore();
}

/**
 * The koel sitting on the cord, her feet at (x, y). `t` is seconds since she landed: the tail bobs and settles; `hop` 0..1
 * is the little hop to her second spot; the head turns now and then (`look`, from t). Drawn at the size of the flying one.
 */
export function drawKoelPerched(g, x, y, dir, s, female, { t = 0, look = 0, hop = 0, boil = 0 } = {}) {
  g.save(); g.translate(x, y); g.scale(dir * s, s); g.lineJoin = 'round'; g.lineCap = 'round';
  const { body, dark, wing: wcol } = palette(female);
  const settle = Math.exp(-Math.max(0, t) * 1.6), bob = Math.sin(Math.max(0, t) * 9) * settle; // she lands, rocks and settles
  const tilt = -0.46 + 0.1 * bob - 0.05 * hop;                                                   // body held up at the front
  // legs: two short strokes from the belly down to the cord, with a toe, in ink
  g.strokeStyle = INK; g.lineWidth = 1.3; g.globalAlpha = 0.9;
  for (const lx of [-0.8, 3.2]) { g.beginPath(); g.moveTo(lx, -3.8); g.lineTo(lx - 0.3, -0.2); g.moveTo(lx - 1.6, -0.1); g.lineTo(lx + 1.6, 0); g.stroke(); }
  g.globalAlpha = 1;
  g.save(); g.translate(0.6, -7.4); g.rotate(tilt);
  // tail: long, hanging down behind her; it twitches as she settles
  const tw = 0.1 * bob + 0.05 * Math.sin(boil * 0.9);
  g.save(); g.translate(-5, 0.4); g.rotate(1.0 + tw);
  g.beginPath(); g.moveTo(0, -1.5); g.quadraticCurveTo(-10, -1.9, -25, 2.3); g.quadraticCurveTo(-26.6, 3.7, -24, 4.3); g.quadraticCurveTo(-11, 3.6, 0, 2.4); g.closePath(); inked(g, dark, 0.45);
  if (female) { g.strokeStyle = CREAM; g.globalAlpha = 0.9; g.lineWidth = 0.65; for (let i = 0; i < 4; i++) { const u = -7 - i * 4.4; g.beginPath(); g.moveTo(u, -0.5 + i * 0.5); g.lineTo(u - 0.6, 3 + i * 0.5); g.stroke(); } g.globalAlpha = 1; }
  else sheen(g, false, [-5, 0.2, -14, 0.8, -22, 3], 0.28, 0.7);
  g.restore();
  // body, a teardrop; the belly turns from the sun, and the female's breast is barred
  g.beginPath(); g.moveTo(10.5, -1.6); g.quadraticCurveTo(8, -5.6, -1, -5); g.quadraticCurveTo(-9.5, -3.4, -7.8, 1.2); g.quadraticCurveTo(0, 5.6, 9, 2.6); g.closePath(); inked(g, body, 0.48);
  hatch(g, 7, 2.6, -2.4, 0.15, -1.2, 1.7, 5, 0.5, 0.32);
  if (female) hatch(g, 7.6, -0.2, -2.2, 0.35, -0.6, 2.1, 4, 0.45, 0.3);
  // the folded wing, a blade lying along the back to the tail
  g.beginPath(); g.moveTo(6, -3.8); g.quadraticCurveTo(-1, -5.2, -10.5, 0.4); g.quadraticCurveTo(-1, 2, 4.6, 0.4); g.closePath(); inked(g, wcol, 0.42);
  hatch(g, 4.6, -1.6, -1.1, 0.5, -3.2, 0.6, 4, 0.55, 0.3);
  sheen(g, female, [6.4, -4.2, 0, -5.1, -7.6, -1.4], 0.4, 1.3);
  spots(g, female, [[3, -2, 0.8], [0, -3, 0.8], [-3, -1.6, 0.8], [5.2, 0.4, 0.75], [1.4, 1.4, 0.75], [-2, 1.8, 0.7], [-5.5, -0.6, 0.6], [6, -3, 0.6]]);
  // head: raised, bill pointing a little down, the eye red
  const hx = 8.6, hy = -1.6 - 0.8 * Math.sin(look * TAU * 0.5) * 0.6;
  g.save(); g.translate(hx, hy); g.rotate(-tilt * 0.6 + 0.12 * Math.sin(look * TAU));
  g.beginPath(); g.arc(0, 0, 3.8, 0, TAU); inked(g, body, 0.48);
  sheen(g, female, [2.6, -3, 0.2, -3.8, -2.6, -2.4], 0.34, 1.1);
  g.beginPath(); g.moveTo(2.4, -1.8); g.quadraticCurveTo(7.4, -1.5, 8.8, 1.1); g.quadraticCurveTo(5.8, 2.2, 2, 1.9); g.closePath(); inked(g, BILL, 0.36);
  eye(g, 0.7, -1, 1.5);
  g.fillStyle = '#fff6e0'; g.beginPath(); g.arc(0.35, -1.5, 0.28, 0, TAU); g.fill();
  g.restore();
  g.restore();
  g.restore();
}

/** Her little shadow on the sand, under where she is: a soft dash, drawn on the shadow layer. */
export function koelShadow(g, x, y, s, alpha) { g.save(); g.globalAlpha = alpha; g.fillStyle = '#18214a'; g.beginPath(); g.ellipse(x, y, 9 * s, 1.6 * s, 0, 0, TAU); g.fill(); g.restore(); void lerp; void clamp; }
