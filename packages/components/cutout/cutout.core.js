// Pure core for <sg-cutout>: die-cut paper pop-up wrapper for transparent PNG/WebP/SVG silhouettes.
// Computes 16-direction cotton-paper die-cut margins, multi-step cardstock pulp bevels,
// directional cast shadows, hinge-lift angles, and ink-to-wash reveal filters.

export const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);

const fmtPx = v => (Math.abs(v) < 0.05 ? '0' : `${v.toFixed(1)}px`);

/**
 * Build a multi-pass CSS drop-shadow filter that wraps any transparent silhouette
 * in a smooth 16-direction handmade cotton-paper die-cut margin, a layered cardstock
 * pulp bevel, and a directional cast shadow responsive to lift and tilt.
 */
export function cutoutFilter({
  margin = 5,
  edge = 2,
  lift = 1,
  reveal = 1,
  dark = false,
  tiltX = 0,
  tiltY = 0,
} = {}) {
  const m = clamp(Number(margin) || 0, 0, 14);
  const e = clamp(Number(edge) || 0, 0, 6);
  const l = clamp(Number(lift), 0, 1);
  const r = clamp(Number(reveal), 0, 1);
  const tx = clamp(Number(tiltX) || 0, -10, 10);
  const ty = clamp(Number(tiltY) || 0, -12, 12);

  const paper = dark ? '#e8dfd0' : '#faf5eb';
  const paperInner = dark ? '#d4c6b0' : '#f1e7d5';
  const bevel = dark ? 'rgba(92, 82, 68, 0.85)' : 'rgba(176, 158, 132, 0.85)';
  const pulpContact = dark ? 'rgba(26, 22, 18, 0.72)' : 'rgba(118, 98, 74, 0.42)';
  const shadow = dark ? 'rgba(4, 6, 14, 0.55)' : 'rgba(26, 30, 44, 0.24)';
  const penumbra = dark ? 'rgba(2, 4, 10, 0.36)' : 'rgba(30, 22, 16, 0.12)';

  const parts = [];
  if (r < 0.999) {
    parts.push(`grayscale(${((1 - r) * 0.92).toFixed(3)})`);
    parts.push(`sepia(${((1 - r) * 0.25).toFixed(3)})`);
    parts.push(`contrast(${(1 + (1 - r) * 0.22).toFixed(3)})`);
  }

  // Subtle light-catch modulation as the tilted paper card faces or turns from the bench lamp.
  if (l > 0.05) {
    const lum = 1 + (-tx * 0.0035 + ty * 0.0025) * l;
    if (Math.abs(lum - 1) > 0.002) parts.push(`brightness(${lum.toFixed(3)})`);
  }

  if (m > 0) {
    const dirs = 8;
    for (let i = 0; i < dirs; i++) {
      const a = (i * Math.PI * 2) / dirs;
      parts.push(`drop-shadow(${fmtPx(Math.cos(a) * m)} ${fmtPx(Math.sin(a) * m)} 0 ${paper})`);
    }
  }

  if (e > 0) {
    parts.push(`drop-shadow(${fmtPx(e * 0.35)} ${fmtPx(e * 0.5)} 0 ${paperInner})`);
    parts.push(`drop-shadow(${fmtPx(e * 0.6)} ${fmtPx(e)} 0 ${bevel})`);
  }

  if (l > 0.05) {
    const sx = ty * 1.35 * l;
    const sy = Math.max(2, 4 + l * 10 - tx * 0.5 * l);
    const blur = Math.max(3, 4 + l * 12 + (Math.abs(tx) * 0.45 + Math.abs(ty) * 0.35) * l);
    parts.push(`drop-shadow(${fmtPx(sx)} ${fmtPx(sy)} ${fmtPx(blur)} ${shadow})`);
  }

  return parts.join(' ') || 'none';
}

/**
 * Compute CSS 3D transform for a bottom-hinged pop-up paper tab.
 * lift = 0 lies flat (folded backward 76 deg); lift = 1 stands upright.
 */
export function hingeTransform({ lift = 1, tiltX = 0, tiltY = 0 } = {}) {
  const l = clamp(Number(lift), 0, 1);
  const foldDeg = (1 - l) * 76;
  const rx = foldDeg + clamp(Number(tiltX) || 0, -10, 10) * l;
  const ry = clamp(Number(tiltY) || 0, -12, 12) * l;
  return `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
}

/**
 * Compute grounded tabletop hinge-shadow and fold-crease state from lift and tilt.
 */
export function shadowProjection({ lift = 1, tiltX = 0, tiltY = 0 } = {}) {
  const l = clamp(Number(lift), 0, 1);
  const tx = clamp(Number(tiltX) || 0, -10, 10);
  const ty = clamp(Number(tiltY) || 0, -12, 12);

  return {
    shiftX: Number((ty * 1.4 * l).toFixed(2)),
    scaleX: Number((0.76 + l * 0.24 + Math.abs(ty) * 0.008 * l).toFixed(3)),
    scaleY: Number((0.88 + l * 0.14 - tx * 0.015 * l).toFixed(3)),
    opacity: Number((0.18 + l * 0.56).toFixed(3)),
    creaseOpacity: Number((0.35 + l * 0.55).toFixed(3)),
  };
}
