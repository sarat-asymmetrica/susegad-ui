// Pure concertina / Z-fold pleat kinematics for <sg-leporello>.
// Zero DOM dependencies; deterministic in Node.
//
// Models `panels` connected paper panels folded alternately mountain and valley.
// `open` in [0, 1]: 0 = tightly folded pocket brochure; 1 = pulled flat panoramic map.
// Computes exact alternating tilt angles, projected width, crease depth, and
// directional Lambertian light shading across every mountain/valley facet.

const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
const smooth = x => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * Compute pleated panel angles, projected horizontal span, and alternating light shading.
 * @param {{ panels?: number, open?: number, panelW?: number, lightDeg?: number }} [opts]
 */
export function leporelloState({ panels = 4, open = 1, panelW = 280, lightDeg = -32 } = {}) {
  const n = Math.max(2, Math.round(panels));
  const o = smooth(clamp(open, 0, 1));
  // Max fold angle per facet: 82 deg when tucked, 0 deg when pulled completely flat
  const maxFoldRad = (82 * Math.PI) / 180;
  const foldRad = (1 - o) * maxFoldRad;
  const lightRad = (lightDeg * Math.PI) / 180;
  const lx = Math.sin(lightRad);
  const lz = Math.cos(lightRad);

  const items = [];
  let cursorX = 0;
  for (let i = 0; i < n; i++) {
    const sign = i % 2 === 0 ? 1 : -1;
    const angleRad = sign * foldRad;
    const angleDeg = (angleRad * 180) / Math.PI;
    const projectedW = panelW * Math.cos(foldRad);
    // Panel surface normal rotated around Y by angleRad
    const nx = Math.sin(angleRad);
    const nz = Math.cos(angleRad);
    const ndotl = clamp(nx * lx + nz * lz, 0.15, 1);
    // Subtle crease shadow deepens near mountain/valley folds when partially folded
    const creaseShadow = (1 - o) * (sign > 0 ? 0.22 : 0.36);
    items.push({
      index: i,
      fold: sign > 0 ? 'mountain' : 'valley',
      angleDeg,
      x: cursorX,
      projectedW,
      shade: 0.72 + 0.28 * ndotl,
      creaseShadow,
      u0: i / n,
      u1: (i + 1) / n,
    });
    cursorX += projectedW;
  }

  return {
    panels: n,
    open: o,
    totalWidth: cursorX,
    fullWidth: n * panelW,
    reveal: smooth((o - 0.18) / 0.82),
    items,
  };
}
