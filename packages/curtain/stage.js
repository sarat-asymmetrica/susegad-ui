// The curtain stage: what never moves in one layer (house, boards, the painted set), the pelmet, the mic stand, and
// the fairy lights' positions. The curtain, footlights and fairy glow live in layers.js as separate layers, so a
// moving curtain is a translate and not a repaint. The painters themselves are in painters.js, shared with the
// Kantar scene.

import { W, H, OPEN, APRON } from './sheet.js';
import { house, pelmet, micStand, paintSet } from './painters.js';

export { W, H, OPEN, APRON };

/** House, proscenium, boards and the painted set `idx`: everything that never moves, in one layer. */
export function paintStage(g, idx) {
  house(g, false);
  paintSet(g, idx);
}

/** The pelmet and the soft shadow it throws on the cloth (and on the backdrop when the cloth is up). */
export function paintFront(g) {
  const { x0, x1, y0 } = OPEN;
  const sh = g.createLinearGradient(0, y0 + 30, 0, y0 + 120);
  sh.addColorStop(0, 'rgba(20,4,8,0.5)');
  sh.addColorStop(1, 'rgba(20,4,8,0)');
  g.fillStyle = sh;
  g.fillRect(x0, y0 + 30, x1 - x0, 90);
  pelmet(g, 0);
}

/** The mic stand with the mark on the boards and the pool of work light, on a transparent layer. */
export function paintStand(g) {
  micStand(g, 600, APRON + 16, 250, 1);
}

/** The garland's beads (where the fairy lights are): same positions as house() paints them. */
export const FAIRY = (() => {
  const out = [];
  let k = 0;
  for (let x = OPEN.x0 - 40; x < OPEN.x1 + 50; x += 18) {
    out.push({ x, y: OPEN.y0 - 58 + Math.sin((x - OPEN.x0) * 0.035) * 4, k: k++ });
  }
  return out;
})();
