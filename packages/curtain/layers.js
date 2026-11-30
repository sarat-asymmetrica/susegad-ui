// The moving parts as layers (canvas edge). The velvet is painted once and then only translated by the page; the hem
// is a strip repainted while the cloth moves or settles; the footlights and the fairy lights are small additive layers.
// All of them are positioned in the sheet's units (1200 x 800), so a point (x, y) of the sheet is (x - ox, y - oy) in a
// layer whose origin is (ox, oy), at `px` canvas pixels to the unit.

import { rng, lerp } from '../engine/index.js';
import { OPEN, FAIRY } from './stage.js';
import { footLevel, fairyLevel } from './core.js';

export const VELVET = { x0: OPEN.x0, x1: OPEN.x1, top: 140, bodyBottom: 615, hemBase: OPEN.y1 + 30, stripTop: 590, stripBottom: 700 };

export function sizeLayer(canvas, ox, oy, w, h, px, opaque = false) {
  canvas.width = Math.max(1, Math.round(w * px));
  canvas.height = Math.max(1, Math.round(h * px));
  const g = canvas.getContext('2d', opaque ? { alpha: false } : undefined);
  g.setTransform(px, 0, 0, px, -ox * px, -oy * px);
  return g;
}

export function clearLayer(g, ox, oy, w, h) { g.clearRect(ox, oy, w, h); }

// ── velvet ──────────────────────────────────────────────────────────────────
// Irregular folds, each a dark-bright-dark gradient with the highlight a little off centre, the way a hung cloth
// catches the lamps. Deterministic, so the body and the hem strip agree to the pixel.
const FOLDS = (() => {
  const r = rng('tiatr-velvet-2');
  const out = [];
  let x = VELVET.x0 - 6;
  while (x < VELVET.x1 + 6) {
    const w = 50 + r() * 38;
    out.push({ x, w, hi: 0.36 + r() * 0.3, lift: r() });
    x += w;
  }
  return out;
})();

export function paintVelvet(g, ya, yb) {
  g.fillStyle = '#5e0f18';
  g.fillRect(VELVET.x0 - 6, ya, VELVET.x1 - VELVET.x0 + 12, yb - ya);
  for (const f of FOLDS) {
    const gr = g.createLinearGradient(f.x, 0, f.x + f.w, 0);
    const lo = 0.72 + 0.28 * f.lift; // some folds catch more light than others
    gr.addColorStop(0, '#4d0b15');
    gr.addColorStop(Math.max(0.12, f.hi - 0.24), `rgb(${Math.round(136 * lo + 20)},22,34)`);
    gr.addColorStop(f.hi, `rgb(${Math.round(201 * lo + 10)},${Math.round(50 * lo + 8)},${Math.round(62 * lo)})`);
    gr.addColorStop(Math.min(0.9, f.hi + 0.24), '#8a1a24');
    gr.addColorStop(1, '#4d0b15');
    g.fillStyle = gr;
    g.fillRect(f.x, ya, f.w + 0.7, yb - ya);
  }
}

/** Deep pleat trough shadows aligned to FOLDS, faded in during rapid hoist. */
export function paintGather(g, ya, yb) {
  for (const f of FOLDS) {
    const gr = g.createLinearGradient(f.x, 0, f.x + f.w, 0);
    gr.addColorStop(0, 'rgba(20,2,7,.72)');
    gr.addColorStop(f.hi, 'rgba(240,104,108,.18)');
    gr.addColorStop(1, 'rgba(20,2,7,.72)');
    g.fillStyle = gr; g.fillRect(f.x, ya, f.w + 0.7, yb - ya);
  }
}

/** Smooth lower-third air-cushion swell shading for rapid drops. */
export function paintBillow(g, ya, yb) {
  const top = Math.max(ya, VELVET.stripTop - 250), w = VELVET.x1 - VELVET.x0, mx = (VELVET.x0 + VELVET.x1) / 2;
  const r = g.createRadialGradient(mx, VELVET.stripTop - 100, 20, mx, VELVET.stripTop - 100, w * 0.48);
  r.addColorStop(0, 'rgba(255,214,178,.24)'); r.addColorStop(0.6, 'rgba(232,120,110,.1)'); r.addColorStop(1, 'rgba(255,214,178,0)');
  g.fillStyle = r; g.fillRect(VELVET.x0 - 6, top, w + 12, yb - top);
  g.save();
  g.globalCompositeOperation = 'destination-in';
  const m = g.createLinearGradient(0, top, 0, VELVET.stripTop);
  m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(0.5, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = m; g.fillRect(VELVET.x0 - 6, top, w + 12, yb - top);
  g.restore();
}

// ── hem ─────────────────────────────────────────────────────────────────────
/** Repaint the hem strip. `hemAt(x)` is the hem's y in sheet units. The strip's own pixels carry the velvet, the stitched band, the gold line and the tassels. */
let reservoir = null;
/** The velvet below the body, painted once: the hem strip blits this instead of rebuilding the folds every frame. */
export function prepareHem(px) {
  const { x0, x1, stripTop, stripBottom } = VELVET;
  const c = document.createElement('canvas');
  c.width = Math.ceil((x1 - x0 + 20) * px); c.height = Math.ceil((stripBottom - stripTop) * px);
  const g = c.getContext('2d', { alpha: false });
  g.setTransform(px, 0, 0, px, -(x0 - 10) * px, -stripTop * px);
  paintVelvet(g, stripTop, stripBottom);
  reservoir = c;
}

export function paintHem(g, hemAt, { billow = 0, gather = 0, sway = 0, t = 0 } = {}) {
  const { x0, x1, stripTop, stripBottom, hemBase } = VELVET;
  g.clearRect(x0 - 10, stripTop, x1 - x0 + 20, stripBottom - stripTop);
  const pts = [];
  for (let x = x0; x <= x1 + 0.01; x += 6) pts.push([x, hemAt(x)]);
  const edge = new Path2D();
  edge.moveTo(x0, stripTop);
  for (const p of pts) edge.lineTo(p[0], p[1]);
  edge.lineTo(x1, stripTop);
  edge.closePath();

  g.save();
  g.clip(edge);
  g.drawImage(reservoir, x0 - 10, stripTop, x1 - x0 + 20, stripBottom - stripTop);
  if (gather > 0.005) {
    g.save();
    g.globalAlpha = Math.min(1, gather);
    paintGather(g, stripTop, stripBottom);
    g.restore();
  }
  if (billow > 0.005) {
    const b = Math.min(1, billow);
    const bg = g.createLinearGradient(0, stripTop, 0, hemBase + 10);
    bg.addColorStop(0, 'rgba(24,3,9,0)');
    bg.addColorStop(0.55, `rgba(24,3,9,${(0.22 * b).toFixed(3)})`);
    bg.addColorStop(1, 'rgba(24,3,9,0)');
    g.fillStyle = bg;
    g.fillRect(x0 - 10, stripTop, x1 - x0 + 20, hemBase - stripTop + 10);
  }
  // the turned hem: a darker band just above the line, a faint highlight on its upper edge
  const line = new Path2D();
  pts.forEach((p, i) => (i ? line.lineTo(p[0], p[1]) : line.moveTo(p[0], p[1])));
  g.strokeStyle = 'rgba(22,3,8,0.2)';
  g.lineWidth = 16;
  g.stroke(line);
  g.restore();

  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = '#d8a93e';
  g.lineWidth = 4.6;
  g.stroke(line);
  const hi = new Path2D();
  pts.forEach((p, i) => (i ? hi.lineTo(p[0], p[1] - 1.6) : hi.moveTo(p[0], p[1] - 1.6)));
  g.strokeStyle = 'rgba(255,226,150,0.7)';
  g.lineWidth = 1.2;
  g.stroke(hi);

  // tassels: one path, one stroke
  const fringe = new Path2D();
  for (let x = x0 + 3; x < x1; x += 9) {
    const y = hemAt(x);
    const len = 8 + 3 * Math.sin(x * 1.7);
    const dx = 0.8 + (hemAt(x + 6) - hemAt(x - 6)) * 0.25 + sway * 2.2 * Math.sin(x * 0.045 - t * 6.5);
    fringe.moveTo(x, y + 2);
    fringe.lineTo(x + dx, y + 2 + len);
  }
  g.strokeStyle = '#c8952e';
  g.lineWidth = 1.5;
  g.stroke(fringe);
}

// ── lamps ───────────────────────────────────────────────────────────────────
export const FOOT = { ox: 60, oy: 520, w: 1080, h: 168 };
export const FAIR = { ox: 80, oy: 70, w: 1060, h: 54 };
const FOOT_X = Array.from({ length: 11 }, (_, k) => lerp(OPEN.x0 + 30, OPEN.x1 - 30, k / 10));

function glowSprite(w, h, draw, px) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * px); c.height = Math.ceil(h * px);
  const g = c.getContext('2d');
  g.scale(px, px);
  draw(g);
  return c;
}

/** The sprites for the lamps, at the layer's pixel scale. */
export function makeLampSprites(px) {
  // one footlight's glow, as the scene draws it: two circles, a cone of light up the cloth
  const foot = glowSprite(180, 150, g => {
    const gr = g.createRadialGradient(90, 120, 1, 90, 90, 90);
    gr.addColorStop(0, 'rgba(255,208,140,0.46)');
    gr.addColorStop(1, 'rgba(255,214,140,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 180, 150);
  }, px);
  // a fairy light: a hot core in a soft halo
  const bulb = glowSprite(40, 40, g => {
    const gr = g.createRadialGradient(20, 20, 0, 20, 20, 20);
    gr.addColorStop(0, 'rgba(255,244,205,0.95)');
    gr.addColorStop(0.18, 'rgba(255,222,150,0.7)');
    gr.addColorStop(0.5, 'rgba(255,190,100,0.22)');
    gr.addColorStop(1, 'rgba(255,170,90,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 40, 40);
  }, px);
  return { foot, bulb };
}

/**
 * The lamps as small layers: each glow is painted once into its own canvas and only its opacity is set per frame, so a
 * flicker costs the compositor a blend and costs the main thread nothing to paint.
 * @returns {{ foot: HTMLElement[], fair: HTMLElement[], last: Map }}
 */
export function buildLamps(footHost, fairHost, sprites, pct) {
  const make = (host, sprite, ox, oy, x, y, w, h, W, H) => {
    const c = document.createElement('canvas');
    c.width = sprite.width; c.height = sprite.height;
    c.getContext('2d').drawImage(sprite, 0, 0);
    Object.assign(c.style, { position: 'absolute', left: pct(x - ox, W), top: pct(y - oy, H), width: pct(w, W), height: pct(h, H), opacity: '0', willChange: 'opacity' });
    host.append(c);
    return c;
  };
  footHost.replaceChildren();
  fairHost.replaceChildren();
  const foot = FOOT_X.map(x => make(footHost, sprites.foot, FOOT.ox, FOOT.oy, x - 90, 654 - 120, 180, 150, FOOT.w, FOOT.h));
  const fair = FAIRY.map(b => make(fairHost, sprites.bulb, FAIR.ox, FAIR.oy, b.x - 20, b.y - 20, 40, 40, FAIR.w, FAIR.h));
  return { foot, fair, last: new Map() };
}

/** Set every lamp's brightness for a register at clock t. */
/** `foot: false` leaves the footlights as they are (while the cloth is moving their few percent are not seen, and the compositor has enough to blend). */
export function setLamps(lamps, register, t, { foot = true } = {}) {
  const put = (node, v) => {
    const o = Math.min(1, Math.max(0, v)).toFixed(3);
    if (lamps.last.get(node) !== o) { lamps.last.set(node, o); node.style.opacity = o; }
  };
  if (foot) lamps.foot.forEach((n, k) => put(n, footLevel(register, k, t)));
  lamps.fair.forEach((n, k) => put(n, fairyLevel(register, FAIRY[k].k, t)));
}
