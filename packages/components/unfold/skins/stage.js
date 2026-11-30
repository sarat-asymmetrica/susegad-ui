// Live 3D carousel pop-up book renderer for <sg-unfold> (warm and playful).
// Lineage: after Dakshi Goel's `unfold` (https://github.com/Dksie09/unfold, MIT License).
//
// Lazy-loads Three.js via packages/stage3d and binds live Susegad <sg-scene> canvases
// onto the folding pages via packages/paper (fold.core.js + paper-material.js + scene-bridge.js).

import { loadThree, webglAvailable, watchVisible } from '../../../stage3d/stage3d.js';
import { bookState, clamp, smooth } from '../../../paper/fold.core.js';
import { makePaperMaterial } from '../../../paper/paper-material.js';
import { createSceneBridge } from '../../../paper/scene-bridge.js';
import { stepBook, flickSpread, stepSpring, resolvePaperSpring } from '../unfold.core.js';

const L = 1.08;
const H = 0.98;

function makeTex(THREE, cv) {
  const tex = new THREE.Texture(cv);
  tex.colorSpace = THREE.SRGBColorSpace ?? 'srgb';
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic pseudo-random helper for painterly grain & tile chips. */
function rng(seed) {
  let s = (seed * 1664525 + 1013904223) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Draw a die-cut handmade paper prop: soft floor contact shadow, warm cream deckle rim,
 * hairline ink outline, and richly shaded painterly interior (zero canvas text).
 */
function paintDieCutProp(drawSilhouette, drawInterior, dark, size = 320) {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, size, size);

  // Soft grounded shadow pool beneath prop base
  const sh = g.createRadialGradient(size * 0.5, size * 0.91, 6, size * 0.5, size * 0.91, size * 0.34);
  sh.addColorStop(0, dark ? 'rgba(6,9,18,0.52)' : 'rgba(32,20,14,0.28)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sh;
  g.beginPath();
  g.ellipse(size * 0.5, size * 0.91, size * 0.34, size * 0.055, 0, 0, Math.PI * 2);
  g.fill();

  // Cream die-cut handmade paper border
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  drawSilhouette(g);
  g.strokeStyle = dark ? '#e8dfd0' : '#faf4e8';
  g.lineWidth = 18;
  g.stroke();
  g.strokeStyle = dark ? 'rgba(20,24,38,0.85)' : 'rgba(58,42,32,0.34)';
  g.lineWidth = 2.2;
  g.stroke();
  g.restore();

  // Clipped painterly artwork inside the paper cutout
  g.save();
  drawSilhouette(g);
  g.clip();
  drawInterior(g);
  g.restore();

  // Subtle paper highlight rim
  g.save();
  drawSilhouette(g);
  g.strokeStyle = dark ? 'rgba(255,250,238,0.22)' : 'rgba(255,255,255,0.55)';
  g.lineWidth = 1.4;
  g.stroke();
  g.restore();

  return cv;
}

/** Build a hand-bound linen cover texture with stitched hinge, brass corners & gold-foil tooling. */
function makeCoverCanvas(THREE, dark, isBack = false) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const g = cv.getContext('2d');

  // Rich warm laterite / deep midnight-indigo bookcloth gradient
  const grad = g.createLinearGradient(0, 0, 512, 512);
  if (dark) {
    grad.addColorStop(0, '#2a3450');
    grad.addColorStop(0.55, '#1d243a');
    grad.addColorStop(1, '#121728');
  } else {
    grad.addColorStop(0, '#a3462c');
    grad.addColorStop(0.55, '#863420');
    grad.addColorStop(1, '#642214');
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);

  // Fine woven bookcloth texture
  g.strokeStyle = dark ? 'rgba(255,255,255,0.038)' : 'rgba(255,244,224,0.05)';
  g.lineWidth = 1;
  for (let i = 0; i < 512; i += 5) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke();
  }

  // Spine hinge crease (front cover has spine at x=512 due to Y=PI rotation; back cover at x=0)
  const spineAtRight = !isBack;
  const hingeX = spineAtRight ? 472 : 40;
  const creaseGrad = g.createLinearGradient(
    spineAtRight ? 454 : 0, 0,
    spineAtRight ? 512 : 58, 0
  );
  if (spineAtRight) {
    creaseGrad.addColorStop(0, 'rgba(0,0,0,0)');
    creaseGrad.addColorStop(0.45, 'rgba(0,0,0,0.28)');
    creaseGrad.addColorStop(0.68, 'rgba(255,235,205,0.12)');
    creaseGrad.addColorStop(1, 'rgba(0,0,0,0.34)');
  } else {
    creaseGrad.addColorStop(0, 'rgba(0,0,0,0.34)');
    creaseGrad.addColorStop(0.32, 'rgba(255,235,205,0.12)');
    creaseGrad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
    creaseGrad.addColorStop(1, 'rgba(0,0,0,0)');
  }
  g.fillStyle = creaseGrad;
  g.fillRect(spineAtRight ? 454 : 0, 0, 58, 512);

  // Double saddle-stitch thread marks along the spine hinge
  g.save();
  g.strokeStyle = dark ? 'rgba(235,214,165,0.52)' : 'rgba(248,229,182,0.68)';
  g.lineWidth = 1.6;
  g.setLineDash([7, 5]);
  for (const dx of [-4, 4]) {
    g.beginPath();
    g.moveTo(hingeX + dx, 18);
    g.lineTo(hingeX + dx, 494);
    g.stroke();
  }
  g.restore();

  // Outer brass corner protectors on the fore-edge corners
  const foreX = spineAtRight ? 0 : 512;
  const drawBrassCorner = (cy, sy) => {
    const dirX = spineAtRight ? 1 : -1;
    g.save();
    g.beginPath();
    g.moveTo(foreX, cy);
    g.lineTo(foreX + dirX * 54, cy);
    g.quadraticCurveTo(foreX + dirX * 42, cy + sy * 16, foreX + dirX * 16, cy + sy * 42);
    g.lineTo(foreX, cy + sy * 54);
    g.closePath();
    const bg = g.createLinearGradient(foreX, cy, foreX + dirX * 46, cy + sy * 46);
    bg.addColorStop(0, '#f3da99');
    bg.addColorStop(0.45, '#c69948');
    bg.addColorStop(1, '#7f5b20');
    g.fillStyle = bg;
    g.fill();
    g.strokeStyle = 'rgba(42,26,12,0.55)';
    g.lineWidth = 1.5;
    g.stroke();
    // Brass rivets
    for (const [rx, ry] of [[14, 14], [34, 10], [10, 34]]) {
      g.beginPath();
      g.arc(foreX + dirX * rx, cy + sy * ry, 2.5, 0, Math.PI * 2);
      g.fillStyle = '#fbe9b4';
      g.fill();
    }
    g.restore();
  };
  drawBrassCorner(0, 1);
  drawBrassCorner(512, -1);

  // Gold-foil double frame & corner flourishes (offset away from spine hinge)
  const leftB = spineAtRight ? 26 : 62;
  const rightB = spineAtRight ? 450 : 486;
  const bw = rightB - leftB;
  const foil = dark ? 'rgba(235,214,165,0.62)' : 'rgba(248,232,190,0.74)';
  const foilSoft = dark ? 'rgba(235,214,165,0.34)' : 'rgba(248,232,190,0.42)';
  g.strokeStyle = foil;
  g.lineWidth = 3.2;
  g.strokeRect(leftB, 26, bw, 460);
  g.strokeStyle = foilSoft;
  g.lineWidth = 1.4;
  g.strokeRect(leftB + 12, 38, bw - 24, 436);

  // Gold-foil filigree corner brackets
  for (const [cx, sx] of [[leftB + 12, 1], [rightB - 12, -1]]) {
    for (const [cy, sy] of [[38, 1], [474, -1]]) {
      g.save();
      g.translate(cx, cy);
      g.scale(sx, sy);
      g.strokeStyle = foil;
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(0, 28);
      g.quadraticCurveTo(14, 14, 28, 0);
      g.moveTo(8, 22);
      g.arc(8, 8, 5, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
  }

  const centerX = (leftB + rightB) / 2;
  const drawRosette = (cx, cy, radius, petals, strokeCol, fillCol) => {
    g.save();
    g.translate(cx, cy);
    g.strokeStyle = strokeCol;
    g.fillStyle = fillCol;
    g.lineWidth = 2;
    for (let i = 0; i < petals; i++) {
      g.rotate((Math.PI * 2) / petals);
      g.beginPath();
      g.moveTo(0, -radius * 0.14);
      g.quadraticCurveTo(radius * 0.28, -radius * 0.56, 0, -radius);
      g.quadraticCurveTo(-radius * 0.28, -radius * 0.56, 0, -radius * 0.14);
      g.fill();
      g.stroke();
    }
    g.beginPath();
    g.arc(0, 0, radius * 0.34, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(0, 0, radius * 0.16, 0, Math.PI * 2);
    g.fillStyle = strokeCol;
    g.fill();
    g.restore();
  };

  if (!isBack) {
    // Embossed paper cartouche + Goan lotus-compass rosette
    g.save();
    g.fillStyle = dark ? '#141928' : '#f4efe5';
    g.beginPath();
    g.roundRect(centerX - 118, 138, 236, 236, 16);
    g.fill();
    g.strokeStyle = foil;
    g.lineWidth = 2.4;
    g.stroke();
    g.strokeStyle = dark ? 'rgba(235,214,165,0.45)' : 'rgba(139,58,36,0.42)';
    g.lineWidth = 1.3;
    g.beginPath();
    g.roundRect(centerX - 106, 150, 212, 212, 10);
    g.stroke();
    drawRosette(
      centerX, 256, 72, 12,
      dark ? '#e5cf9b' : '#8b3a24',
      dark ? 'rgba(229,207,155,0.18)' : 'rgba(139,58,36,0.14)'
    );
    // Corner studs on cartouche
    g.fillStyle = dark ? '#e5cf9b' : '#b77f34';
    for (const dx of [-92, 92]) {
      for (const dy of [-92, 92]) {
        g.beginPath();
        g.arc(centerX + dx, 256 + dy, 3.5, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  } else {
    // Back cover blind-tooled gold-foil rosette medallion
    drawRosette(
      centerX, 256, 62, 8,
      foil,
      dark ? 'rgba(235,214,165,0.09)' : 'rgba(248,232,190,0.14)'
    );
  }

  return makeTex(THREE, cv);
}

/** Paint spread-specific painterly architectural floor (512x512, zero canvas text). */
function makeFloorCanvas(THREE, idx, sceneName, dark) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const g = cv.getContext('2d');
  const key = sceneName || ['taverna', 'posta', 'khazan', 'mosaico'][idx % 4];
  const rand = rng(17 + idx * 97);

  if (key === 'taverna') {
    // Wet rain-slicked granite cobblestones + warm amber lantern puddle reflections
    const base = g.createLinearGradient(512, 0, 0, 512);
    base.addColorStop(0, dark ? '#182032' : '#31394a');
    base.addColorStop(1, dark ? '#25314a' : '#4a5368');
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);

    const rows = 10;
    const rowH = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const offset = (r % 2) * 28;
      let x = -offset;
      while (x < 512) {
        const w = 44 + rand() * 24;
        const h = rowH - 5;
        const shade = Math.floor(rand() * 22);
        const col = dark
          ? `rgb(${38 + shade}, ${47 + shade}, ${66 + shade})`
          : `rgb(${76 + shade}, ${83 + shade}, ${99 + shade})`;
        g.fillStyle = col;
        g.beginPath();
        g.roundRect(x + 3, y + 3, w - 6, h - 2, 9);
        g.fill();
        // Wet granite specular sheen along stone top edge
        g.strokeStyle = dark ? 'rgba(186,210,248,0.22)' : 'rgba(232,240,252,0.32)';
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(x + 8, y + 5);
        g.lineTo(x + w - 10, y + 5);
        g.stroke();
        x += w;
      }
    }

    // Rainwater puddles reflecting warm amber and bottle-emerald tavern light
    const drawPuddle = (px, py, rx, ry, innerCol, midCol) => {
      const pg = g.createRadialGradient(px, py, 8, px, py, rx);
      pg.addColorStop(0, innerCol);
      pg.addColorStop(0.55, midCol);
      pg.addColorStop(1, 'rgba(18,24,38,0)');
      g.fillStyle = pg;
      g.beginPath();
      g.ellipse(px, py, rx, ry, -0.35, 0, Math.PI * 2);
      g.fill();
    };
    drawPuddle(225, 290, 152, 98, 'rgba(250,194,96,0.52)', 'rgba(208,132,54,0.24)');
    drawPuddle(345, 210, 104, 68, 'rgba(104,204,152,0.34)', 'rgba(52,118,100,0.16)');
    drawPuddle(140, 395, 96, 60, 'rgba(244,182,88,0.40)', 'rgba(156,98,46,0.16)');
  } else if (key === 'posta') {
    // Goan ochre terrazzo floor + polished rosewood plank border + late-afternoon sunbeam
    g.fillStyle = dark ? '#3a2c22' : '#e6cfb0';
    g.fillRect(0, 0, 512, 512);

    // Subtle terrazzo tile grid
    g.strokeStyle = dark ? 'rgba(220,188,146,0.16)' : 'rgba(122,74,42,0.18)';
    g.lineWidth = 1.5;
    for (let i = 0; i <= 4; i++) {
      const p = i * 128;
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 512); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(512, p); g.stroke();
    }

    // Terrazzo marble chips
    const chips = dark
      ? ['#5c4332', '#7a573b', '#c69c6d', '#2b2019']
      : ['#c98253', '#8f4729', '#f6efe1', '#6e5c4e'];
    for (let i = 0; i < 420; i++) {
      g.fillStyle = chips[i % chips.length];
      g.globalAlpha = 0.25 + rand() * 0.45;
      const cx = rand() * 512;
      const cy = rand() * 512;
      const r = 1.5 + rand() * 3.8;
      g.beginPath();
      g.moveTo(cx - r, cy);
      g.lineTo(cx, cy - r * 0.8);
      g.lineTo(cx + r, cy + r * 0.4);
      g.closePath();
      g.fill();
    }
    g.globalAlpha = 1;

    // Polished rosewood planks along the wall edges (v=1 top, u=1 right)
    const plankGrad = g.createLinearGradient(0, 0, 0, 118);
    plankGrad.addColorStop(0, dark ? '#2a1814' : '#5e2c1e');
    plankGrad.addColorStop(1, dark ? '#3d221c' : '#7b3e2b');
    g.fillStyle = plankGrad;
    g.fillRect(0, 0, 512, 118);
    g.fillRect(394, 0, 118, 512);

    // Rosewood grain lines & brass inlay strip
    g.strokeStyle = 'rgba(24,10,6,0.32)';
    g.lineWidth = 1.4;
    for (let y = 24; y < 118; y += 28) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke();
    }
    for (let x = 420; x < 512; x += 28) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke();
    }
    g.strokeStyle = dark ? 'rgba(225,190,112,0.55)' : 'rgba(216,172,82,0.75)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, 118); g.lineTo(394, 118); g.lineTo(394, 512);
    g.stroke();

    // Warm diagonal afternoon sunbeam crossing the terrazzo
    const beam = g.createLinearGradient(60, 440, 440, 80);
    beam.addColorStop(0, 'rgba(255,222,148,0)');
    beam.addColorStop(0.35, dark ? 'rgba(255,204,116,0.22)' : 'rgba(255,244,205,0.48)');
    beam.addColorStop(0.65, dark ? 'rgba(255,204,116,0.18)' : 'rgba(255,240,192,0.38)');
    beam.addColorStop(1, 'rgba(255,222,148,0)');
    g.fillStyle = beam;
    g.beginPath();
    g.moveTo(0, 290);
    g.lineTo(290, 0);
    g.lineTo(490, 0);
    g.lineTo(130, 512);
    g.lineTo(0, 512);
    g.closePath();
    g.fill();
  } else if (key === 'khazan') {
    // Brackish emerald-slate tidewater with hand-laid red laterite bund stones
    const wg = g.createRadialGradient(160, 340, 30, 220, 290, 380);
    wg.addColorStop(0, dark ? '#1f4b48' : '#3b7f76');
    wg.addColorStop(0.6, dark ? '#16353a' : '#295b5c');
    wg.addColorStop(1, dark ? '#0f2228' : '#1d3f44');
    g.fillStyle = wg;
    g.fillRect(0, 0, 512, 512);

    // Gentle tidewater ripples & current arcs
    for (let i = 0; i < 42; i++) {
      const rx = 30 + rand() * 360;
      const ry = 130 + rand() * 350;
      const rw = 26 + rand() * 58;
      g.strokeStyle = i % 3 === 0
        ? (dark ? 'rgba(178,225,212,0.16)' : 'rgba(232,248,240,0.34)')
        : (dark ? 'rgba(92,164,152,0.18)' : 'rgba(128,196,184,0.26)');
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(rx, ry);
      g.quadraticCurveTo(rx + rw * 0.5, ry - 5, rx + rw, ry + 2);
      g.stroke();
    }

    // Hand-laid red laterite stone bunds along the two wall edges
    const drawStone = (x, y, w, h) => {
      const sg = g.createLinearGradient(x, y, x + w, y + h);
      sg.addColorStop(0, dark ? '#733223' : '#a84c35');
      sg.addColorStop(1, dark ? '#4b1f16' : '#7c3221');
      g.fillStyle = sg;
      g.beginPath();
      g.roundRect(x + 2, y + 2, w - 4, h - 4, 6);
      g.fill();
      g.strokeStyle = dark ? 'rgba(30,12,8,0.55)' : 'rgba(66,26,18,0.38)';
      g.lineWidth = 1.4;
      g.stroke();
      // Porous laterite ironstone pits
      g.fillStyle = dark ? 'rgba(24,10,8,0.38)' : 'rgba(68,24,16,0.28)';
      for (let p = 0; p < 7; p++) {
        g.beginPath();
        g.arc(x + 8 + rand() * (w - 16), y + 8 + rand() * (h - 16), 1.4 + rand() * 2, 0, Math.PI * 2);
        g.fill();
      }
    };
    for (let x = 0; x < 512; x += 64) drawStone(x, 0, 64, 48);
    for (let x = 28; x < 480; x += 72) drawStone(x, 46, 72, 42);
    for (let y = 84; y < 512; y += 64) drawStone(464, y, 48, 64);
    for (let y = 110; y < 480; y += 72) drawStone(422, y, 44, 72);

    // Moss & water reflection edge along the bund
    g.strokeStyle = dark ? 'rgba(104,166,112,0.28)' : 'rgba(134,196,126,0.42)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(0, 90); g.lineTo(420, 90); g.lineTo(420, 512);
    g.stroke();
  } else {
    // Mosaico: Portuguese-Goan hydraulic cement tiles (ochre, slate blue, bone)
    g.fillStyle = dark ? '#202636' : '#efe6d5';
    g.fillRect(0, 0, 512, 512);
    const tile = 64;
    const slate = dark ? '#456488' : '#3a5d7c';
    const ochre = dark ? '#c28b42' : '#d28f3c';
    const bone = dark ? '#d5cbb8' : '#f7f0e2';
    const deep = dark ? '#181e2d' : '#26344a';

    for (let ty = 0; ty < 8; ty++) {
      for (let tx = 0; tx < 8; tx++) {
        const x = tx * tile;
        const y = ty * tile;
        const cx = x + tile / 2;
        const cy = y + tile / 2;
        const alt = (tx + ty) % 2 === 0;

        g.fillStyle = alt ? bone : (dark ? '#283246' : '#e6dcc9');
        g.fillRect(x + 1, y + 1, tile - 2, tile - 2);

        // Rotated diamond medallion
        g.fillStyle = alt ? slate : ochre;
        g.beginPath();
        g.moveTo(cx, y + 6);
        g.lineTo(x + tile - 6, cy);
        g.lineTo(cx, y + tile - 6);
        g.lineTo(x + 6, cy);
        g.closePath();
        g.fill();

        // 4-petal rosette inside diamond
        g.fillStyle = alt ? ochre : bone;
        for (let k = 0; k < 4; k++) {
          const ang = (k * Math.PI) / 2;
          g.beginPath();
          g.ellipse(
            cx + Math.cos(ang) * 9,
            cy + Math.sin(ang) * 9,
            7, 4, ang, 0, Math.PI * 2
          );
          g.fill();
        }
        g.beginPath();
        g.arc(cx, cy, 4.5, 0, Math.PI * 2);
        g.fillStyle = deep;
        g.fill();
      }
    }

    // Subtle mortar lines
    g.strokeStyle = dark ? 'rgba(10,14,22,0.55)' : 'rgba(62,52,42,0.22)';
    g.lineWidth = 1.5;
    for (let i = 0; i <= 8; i++) {
      const p = i * tile;
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 512); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(512, p); g.stroke();
    }

    // Soft afternoon window light patch with faint mullion shadows
    g.save();
    g.fillStyle = dark ? 'rgba(255,222,165,0.14)' : 'rgba(255,248,220,0.34)';
    g.beginPath();
    g.moveTo(95, 290);
    g.lineTo(295, 110);
    g.lineTo(425, 230);
    g.lineTo(220, 420);
    g.closePath();
    g.fill();
    g.strokeStyle = dark ? 'rgba(20,24,38,0.26)' : 'rgba(104,88,72,0.14)';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(195, 200); g.lineTo(322, 325);
    g.moveTo(157, 355); g.lineTo(360, 170);
    g.stroke();
    g.restore();
  }

  // Wall-edge ambient occlusion (y=0 wall A, x=512 wall B) + subtle diagonal crease shadow
  const aoTop = g.createLinearGradient(0, 0, 0, 72);
  aoTop.addColorStop(0, 'rgba(10,8,12,0.32)');
  aoTop.addColorStop(1, 'rgba(10,8,12,0)');
  g.fillStyle = aoTop;
  g.fillRect(0, 0, 512, 72);

  const aoRight = g.createLinearGradient(512, 0, 440, 0);
  aoRight.addColorStop(0, 'rgba(10,8,12,0.32)');
  aoRight.addColorStop(1, 'rgba(10,8,12,0)');
  g.fillStyle = aoRight;
  g.fillRect(440, 0, 72, 512);

  g.strokeStyle = dark ? 'rgba(6,8,14,0.28)' : 'rgba(42,28,18,0.16)';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(512, 0);
  g.lineTo(0, 512);
  g.stroke();

  return makeTex(THREE, cv);
}

/** Paint the 3 bespoke cut-paper diorama props for each spread (zero canvas text). */
function makeSpreadProps(THREE, sceneKey, dark) {
  const mk = (drawSil, drawArt) => makeTex(THREE, paintDieCutProp(drawSil, drawArt, dark));

  if (sceneKey === 'taverna') {
    // 1. Midground: Oiled teak counter with glowing emerald & amber feni bottles
    const counter = mk(
      g => {
        g.beginPath();
        g.moveTo(32, 276); g.lineTo(32, 168); g.lineTo(66, 168);
        g.lineTo(66, 118); g.lineTo(76, 86); g.lineTo(94, 86); g.lineTo(104, 118);
        g.lineTo(116, 118); g.lineTo(124, 72); g.lineTo(146, 72); g.lineTo(154, 118);
        g.lineTo(170, 126); g.lineTo(178, 92); g.lineTo(198, 92); g.lineTo(206, 126);
        g.lineTo(222, 114); g.lineTo(232, 78); g.lineTo(250, 78); g.lineTo(260, 114);
        g.lineTo(288, 168); g.lineTo(288, 276);
        g.closePath();
      },
      g => {
        // Teak counter body
        const tg = g.createLinearGradient(32, 168, 288, 276);
        tg.addColorStop(0, '#6e3b22');
        tg.addColorStop(0.5, '#532917');
        tg.addColorStop(1, '#36190d');
        g.fillStyle = tg;
        g.fillRect(32, 174, 256, 104);
        // Counter top slab
        g.fillStyle = '#8b4e2d';
        g.fillRect(28, 166, 264, 16);
        // Paneled teak front + brass foot rail
        g.strokeStyle = 'rgba(25,10,4,0.45)';
        g.lineWidth = 2;
        g.strokeRect(48, 196, 100, 62);
        g.strokeRect(172, 196, 100, 62);
        g.strokeStyle = '#d7ad5c';
        g.lineWidth = 4;
        g.beginPath(); g.moveTo(40, 268); g.lineTo(280, 268); g.stroke();

        // Backlit feni bottles
        const bottles = [
          { x: 68, w: 34, top: 88, c1: '#5cc47e', c2: '#1f6e3f', glow: '#9bf2b2' },
          { x: 118, w: 36, top: 74, c1: '#f0b24d', c2: '#9a5418', glow: '#ffe18c' },
          { x: 172, w: 34, top: 94, c1: '#6ed490', c2: '#237645', glow: '#b6f7c8' },
          { x: 224, w: 34, top: 80, c1: '#e69b3d', c2: '#894414', glow: '#ffd67c' },
        ];
        for (const b of bottles) {
          const bg = g.createLinearGradient(b.x, b.top, b.x + b.w, 166);
          bg.addColorStop(0, b.c1);
          bg.addColorStop(1, b.c2);
          g.fillStyle = bg;
          g.beginPath();
          g.roundRect(b.x, b.top + 28, b.w, 138 - b.top, 8);
          g.fill();
          g.fillRect(b.x + b.w * 0.34, b.top + 6, b.w * 0.32, 26);
          // Cork stopper
          g.fillStyle = '#c29058';
          g.fillRect(b.x + b.w * 0.36, b.top, b.w * 0.28, 8);
          // Glass highlight
          g.strokeStyle = b.glow;
          g.lineWidth = 2.5;
          g.beginPath();
          g.moveTo(b.x + 7, b.top + 36);
          g.lineTo(b.x + 7, 158);
          g.stroke();
        }
      }
    );

    // 2. Left-mid: Hanging wrought-iron street lantern
    const lantern = mk(
      g => {
        g.beginPath();
        g.moveTo(148, 282); g.lineTo(148, 56);
        g.quadraticCurveTo(148, 30, 188, 34);
        g.lineTo(222, 46); g.lineTo(234, 86); g.lineTo(256, 114);
        g.lineTo(240, 184); g.lineTo(210, 202); g.lineTo(182, 184);
        g.lineTo(166, 114); g.lineTo(186, 86); g.lineTo(164, 72);
        g.lineTo(164, 282);
        g.closePath();
      },
      g => {
        // Wrought iron post & scrolled arm
        g.strokeStyle = '#20242e';
        g.lineWidth = 12;
        g.beginPath();
        g.moveTo(156, 282);
        g.lineTo(156, 56);
        g.quadraticCurveTo(156, 36, 198, 42);
        g.lineTo(212, 68);
        g.stroke();
        // Scroll curl
        g.lineWidth = 5;
        g.beginPath();
        g.arc(178, 72, 16, Math.PI * 0.5, Math.PI * 2.1);
        g.stroke();

        // Warm glowing amber lantern cage
        const lg = g.createRadialGradient(211, 146, 6, 211, 146, 48);
        lg.addColorStop(0, '#fff7cc');
        lg.addColorStop(0.55, '#f2aa3c');
        lg.addColorStop(1, '#a35118');
        g.fillStyle = lg;
        g.beginPath();
        g.moveTo(176, 114);
        g.lineTo(246, 114);
        g.lineTo(234, 180);
        g.lineTo(188, 180);
        g.closePath();
        g.fill();

        // Iron lantern cap & ribs
        g.fillStyle = '#1b1f28';
        g.beginPath();
        g.moveTo(168, 114); g.lineTo(211, 84); g.lineTo(254, 114);
        g.closePath();
        g.fill();
        g.strokeStyle = '#1b1f28';
        g.lineWidth = 3.5;
        g.beginPath();
        g.moveTo(196, 114); g.lineTo(200, 180);
        g.moveTo(226, 114); g.lineTo(222, 180);
        g.stroke();
        g.fillRect(198, 180, 26, 12);
      }
    );

    // 3. Foreground right: Glazed ochre Martaban stoneware jar
    const jar = mk(
      g => {
        g.beginPath();
        g.moveTo(116, 86); g.lineTo(204, 86);
        g.quadraticCurveTo(212, 108, 224, 122);
        g.bezierCurveTo(256, 152, 248, 238, 206, 276);
        g.lineTo(114, 276);
        g.bezierCurveTo(72, 238, 64, 152, 96, 122);
        g.quadraticCurveTo(108, 108, 116, 86);
        g.closePath();
      },
      g => {
        const jg = g.createRadialGradient(132, 148, 12, 160, 182, 105);
        jg.addColorStop(0, '#e3a14e');
        jg.addColorStop(0.55, '#a85a24');
        jg.addColorStop(1, '#582811');
        g.fillStyle = jg;
        g.fillRect(60, 80, 200, 200);
        // Dark iron-brown glazed shoulder & drips
        g.fillStyle = 'rgba(64,28,14,0.68)';
        g.fillRect(60, 86, 200, 44);
        for (const dx of [108, 138, 168, 198]) {
          g.beginPath();
          g.ellipse(dx, 136, 7, 18, 0, 0, Math.PI * 2);
          g.fill();
        }
        // Ceramic rim & highlight
        g.fillStyle = '#c8803c';
        g.beginPath();
        g.ellipse(160, 92, 46, 10, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(255,234,196,0.55)';
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(106, 148);
        g.quadraticCurveTo(96, 194, 116, 244);
        g.stroke();
      }
    );

    return [
      { tex: counter, rFrac: 0.55, side: 0.0, w: 0.54, h: 0.44, delay: 0.0, yaw: 0.0 },
      { tex: lantern, rFrac: 0.72, side: 0.25, w: 0.36, h: 0.48, delay: 0.09, yaw: -0.18 },
      { tex: jar, rFrac: 0.94, side: -0.17, w: 0.30, h: 0.32, delay: 0.17, yaw: 0.16 },
    ];
  }

  if (sceneKey === 'posta') {
    // 1. Midground: Crimson cast-iron heritage dome postbox
    const postbox = mk(
      g => {
        g.beginPath();
        g.moveTo(96, 280); g.lineTo(96, 112);
        g.arc(160, 112, 64, Math.PI, 0, false);
        g.lineTo(224, 280);
        g.closePath();
      },
      g => {
        const pg = g.createLinearGradient(96, 80, 224, 280);
        pg.addColorStop(0, '#c82b2b');
        pg.addColorStop(0.5, '#9d1b1d');
        pg.addColorStop(1, '#5e0f12');
        g.fillStyle = pg;
        g.fillRect(92, 44, 136, 240);
        // Dome cap overhang
        g.fillStyle = '#751215';
        g.beginPath();
        g.ellipse(160, 114, 68, 12, 0, 0, Math.PI * 2);
        g.fill();
        // Finial knob
        g.fillStyle = '#d4a64a';
        g.beginPath();
        g.arc(160, 48, 8, 0, Math.PI * 2);
        g.fill();
        // Letter slot & brass plate
        g.fillStyle = '#240c0c';
        g.beginPath();
        g.roundRect(120, 134, 80, 14, 5);
        g.fill();
        g.strokeStyle = '#e5be6a';
        g.lineWidth = 3;
        g.strokeRect(118, 132, 84, 18);
        // Brass rosette crest below slot
        g.strokeStyle = '#e5be6a';
        g.lineWidth = 2.2;
        g.beginPath();
        g.arc(160, 198, 22, 0, Math.PI * 2);
        g.stroke();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          g.beginPath();
          g.moveTo(160 + Math.cos(a) * 6, 198 + Math.sin(a) * 6);
          g.lineTo(160 + Math.cos(a) * 18, 198 + Math.sin(a) * 18);
          g.stroke();
        }
        // Plinth base
        g.fillStyle = '#470b0d';
        g.fillRect(94, 256, 132, 24);
      }
    );

    // 2. Left-mid: Brass counter postal balance scales
    const scales = mk(
      g => {
        g.beginPath();
        g.moveTo(64, 276); g.lineTo(64, 244); g.lineTo(106, 244);
        g.lineTo(54, 184); g.lineTo(84, 120); g.lineTo(148, 108);
        g.lineTo(154, 72); g.lineTo(166, 72); g.lineTo(172, 108);
        g.lineTo(236, 120); g.lineTo(266, 184); g.lineTo(214, 244);
        g.lineTo(256, 244); g.lineTo(256, 276);
        g.closePath();
      },
      g => {
        // Hardwood base
        const bg = g.createLinearGradient(64, 244, 256, 276);
        bg.addColorStop(0, '#6e3822');
        bg.addColorStop(1, '#3b1c0f');
        g.fillStyle = bg;
        g.fillRect(64, 244, 192, 32);

        // Central brass pillar & balance beam
        const br = g.createLinearGradient(148, 72, 172, 244);
        br.addColorStop(0, '#f4d98c');
        br.addColorStop(0.5, '#c29038');
        br.addColorStop(1, '#7c551a');
        g.fillStyle = br;
        g.fillRect(152, 92, 16, 152);
        g.beginPath();
        g.arc(160, 86, 11, 0, Math.PI * 2);
        g.fill();

        g.strokeStyle = '#d8aa4e';
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(84, 120);
        g.quadraticCurveTo(160, 102, 236, 120);
        g.stroke();

        // Chains & suspended brass pans
        for (const px of [84, 236]) {
          g.strokeStyle = '#9f752b';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(px, 120); g.lineTo(px - 28, 188);
          g.moveTo(px, 120); g.lineTo(px + 28, 188);
          g.moveTo(px, 120); g.lineTo(px, 188);
          g.stroke();

          const pg = g.createLinearGradient(px - 32, 188, px + 32, 206);
          pg.addColorStop(0, '#f5db92');
          pg.addColorStop(1, '#9d7024');
          g.fillStyle = pg;
          g.beginPath();
          g.ellipse(px, 190, 34, 11, 0, 0, Math.PI * 2);
          g.fill();
        }
      }
    );

    // 3. Foreground right: Twine-tied kraft parcel stack with crimson wax seal
    const parcel = mk(
      g => {
        g.beginPath();
        g.roundRect(54, 156, 212, 118, 10);
        g.roundRect(82, 102, 156, 66, 8);
        g.closePath();
      },
      g => {
        // Bottom kraft parcel
        const k1 = g.createLinearGradient(54, 156, 266, 274);
        k1.addColorStop(0, '#d6af7c');
        k1.addColorStop(1, '#9b6e3e');
        g.fillStyle = k1;
        g.fillRect(54, 156, 212, 118);
        // Top kraft parcel
        const k2 = g.createLinearGradient(82, 102, 238, 168);
        k2.addColorStop(0, '#e3bf8e');
        k2.addColorStop(1, '#b07e4a');
        g.fillStyle = k2;
        g.fillRect(82, 102, 156, 66);

        // Hemp twine
        g.strokeStyle = '#f2e3c6';
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(160, 102); g.lineTo(160, 274);
        g.moveTo(54, 215); g.lineTo(266, 215);
        g.moveTo(82, 134); g.lineTo(238, 134);
        g.stroke();

        // Red wax seal
        const wg = g.createRadialGradient(156, 210, 3, 160, 215, 20);
        wg.addColorStop(0, '#e2463d');
        wg.addColorStop(1, '#841715');
        g.fillStyle = wg;
        g.beginPath();
        g.arc(160, 215, 19, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(255,215,198,0.45)';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(160, 215, 11, 0, Math.PI * 2);
        g.stroke();
      }
    );

    return [
      { tex: postbox, rFrac: 0.56, side: 0.0, w: 0.40, h: 0.52, delay: 0.0, yaw: 0.0 },
      { tex: scales, rFrac: 0.72, side: 0.25, w: 0.40, h: 0.38, delay: 0.09, yaw: -0.18 },
      { tex: parcel, rFrac: 0.94, side: -0.18, w: 0.34, h: 0.28, delay: 0.17, yaw: 0.18 },
    ];
  }

  if (sceneKey === 'khazan') {
    // 1. Midground: Timber sluice gate with red laterite stone piers
    const sluice = mk(
      g => {
        g.beginPath();
        g.roundRect(42, 92, 236, 184, 8);
        g.closePath();
      },
      g => {
        // Brackish water passing beneath shutter
        const wg = g.createLinearGradient(42, 210, 42, 276);
        wg.addColorStop(0, '#2e726b');
        wg.addColorStop(1, '#194545');
        g.fillStyle = wg;
        g.fillRect(42, 208, 236, 68);

        // Red laterite stone piers flanking the gate
        for (const px of [42, 224]) {
          const lg = g.createLinearGradient(px, 92, px + 54, 276);
          lg.addColorStop(0, '#a64d36');
          lg.addColorStop(1, '#682819');
          g.fillStyle = lg;
          g.fillRect(px, 92, 54, 184);
          g.strokeStyle = 'rgba(42,16,10,0.45)';
          g.lineWidth = 2;
          for (let y = 132; y < 276; y += 44) {
            g.beginPath(); g.moveTo(px, y); g.lineTo(px + 54, y); g.stroke();
          }
        }

        // Weathered teak overhead beam & vertical sluice shutter planks
        g.fillStyle = '#5e341e';
        g.fillRect(38, 92, 244, 24);
        for (let x = 100; x < 214; x += 24) {
          g.fillStyle = (x / 24) % 2 === 0 ? '#744428' : '#663a21';
          g.fillRect(x, 122, 22, 108);
        }
        // Horizontal iron brace & water foam beneath gate
        g.fillStyle = '#2a2c32';
        g.fillRect(96, 166, 128, 10);
        g.strokeStyle = 'rgba(232,248,242,0.65)';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(104, 236); g.quadraticCurveTo(160, 226, 216, 236);
        g.stroke();
      }
    );

    // 2. Side: Swaying emerald paddy reeds & bamboo fishing stake
    const reeds = mk(
      g => {
        g.beginPath();
        g.moveTo(100, 280);
        g.quadraticCurveTo(72, 160, 92, 56);
        g.quadraticCurveTo(138, 84, 152, 144);
        g.quadraticCurveTo(168, 72, 196, 48);
        g.quadraticCurveTo(222, 118, 206, 200);
        g.quadraticCurveTo(234, 134, 248, 110);
        g.quadraticCurveTo(240, 210, 210, 280);
        g.closePath();
      },
      g => {
        // Bamboo stake
        g.strokeStyle = '#9e8446';
        g.lineWidth = 8;
        g.beginPath(); g.moveTo(186, 280); g.lineTo(194, 54); g.stroke();
        g.strokeStyle = '#5d4b24';
        g.lineWidth = 2;
        for (const ny of [108, 164, 220]) {
          g.beginPath(); g.moveTo(182, ny); g.lineTo(196, ny); g.stroke();
        }
        // Lush arched paddy blades
        const blades = [
          [116, 280, 86, 148, 96, 62, '#3d7d47'],
          [134, 280, 118, 162, 144, 82, '#539e5c'],
          [156, 280, 158, 152, 174, 56, '#2f6a3c'],
          [172, 280, 204, 168, 240, 114, '#5fa866'],
          [194, 280, 220, 194, 244, 154, '#3e8249'],
        ];
        for (const [x0, y0, cx, cy, x1, y1, col] of blades) {
          g.strokeStyle = col;
          g.lineWidth = 7;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(x0, y0);
          g.quadraticCurveTo(cx, cy, x1, y1);
          g.stroke();
        }
      }
    );

    // 3. Foreground: White wading egret with shimmering reflection
    const egret = mk(
      g => {
        g.beginPath();
        g.moveTo(132, 278); g.lineTo(144, 206);
        g.quadraticCurveTo(104, 192, 108, 152);
        g.quadraticCurveTo(126, 126, 164, 134);
        g.quadraticCurveTo(176, 86, 164, 58);
        g.lineTo(222, 52); g.lineTo(186, 72);
        g.quadraticCurveTo(198, 112, 210, 158);
        g.quadraticCurveTo(212, 194, 176, 206);
        g.lineTo(182, 278);
        g.closePath();
      },
      g => {
        // Subtle water reflection
        g.fillStyle = 'rgba(225,244,240,0.28)';
        g.beginPath();
        g.ellipse(160, 270, 42, 8, 0, 0, Math.PI * 2);
        g.fill();
        // Slender legs
        g.strokeStyle = '#2c3438';
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(148, 200); g.lineTo(142, 272);
        g.moveTo(168, 200); g.lineTo(172, 272);
        g.stroke();
        // Feathered body, S-neck, and head
        const fg = g.createLinearGradient(112, 120, 206, 202);
        fg.addColorStop(0, '#ffffff');
        fg.addColorStop(1, '#d7e2e4');
        g.fillStyle = fg;
        g.beginPath();
        g.ellipse(158, 168, 46, 32, -0.18, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#ffffff';
        g.lineWidth = 15;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(174, 154);
        g.bezierCurveTo(194, 124, 164, 88, 174, 62);
        g.stroke();
        // Wing plume shading
        g.strokeStyle = 'rgba(130,152,162,0.4)';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(152, 166, 28, -0.4, 1.4);
        g.stroke();
        // Golden beak & eye
        g.fillStyle = '#e8a82e';
        g.beginPath();
        g.moveTo(178, 56); g.lineTo(222, 52); g.lineTo(178, 66);
        g.closePath();
        g.fill();
        g.fillStyle = '#1d242b';
        g.beginPath(); g.arc(174, 58, 2.5, 0, Math.PI * 2); g.fill();
      }
    );

    return [
      { tex: sluice, rFrac: 0.55, side: -0.02, w: 0.54, h: 0.45, delay: 0.0, yaw: 0.0 },
      { tex: reeds, rFrac: 0.72, side: 0.25, w: 0.38, h: 0.46, delay: 0.09, yaw: -0.18 },
      { tex: egret, rFrac: 0.95, side: -0.14, w: 0.32, h: 0.38, delay: 0.17, yaw: 0.12 },
    ];
  }

  // Spread 3 (`mosaico`): bougainvillea, cane chair, brass chai tray
  const bougainvillea = mk(
    g => {
      g.beginPath();
      g.moveTo(118, 276); g.lineTo(106, 198);
      g.quadraticCurveTo(64, 172, 72, 114);
      g.quadraticCurveTo(98, 56, 162, 52);
      g.quadraticCurveTo(232, 62, 246, 122);
      g.quadraticCurveTo(246, 178, 212, 198);
      g.lineTo(198, 276);
      g.closePath();
    },
    g => {
      // Terracotta pot
      const tg = g.createLinearGradient(106, 196, 212, 276);
      tg.addColorStop(0, '#c8603c');
      tg.addColorStop(1, '#7c321a');
      g.fillStyle = tg;
      g.beginPath();
      g.moveTo(108, 200); g.lineTo(212, 200);
      g.lineTo(196, 276); g.lineTo(122, 276);
      g.closePath();
      g.fill();
      g.fillStyle = '#d96e48';
      g.fillRect(100, 192, 120, 14);

      // Deep-green veined leaves
      const leaves = [[106, 168], [134, 134], [182, 132], [212, 164], [156, 102], [116, 110]];
      for (const [lx, ly] of leaves) {
        g.fillStyle = '#2e6a3c';
        g.beginPath();
        g.ellipse(lx, ly, 22, 14, 0.4, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#68a66e';
        g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(lx - 14, ly - 5); g.lineTo(lx + 14, ly + 5); g.stroke();
      }
      // Cascading magenta-crimson papery bracts
      const blooms = [
        [92, 138, 18, '#d92b78'], [122, 90, 20, '#e83e8c'], [166, 74, 22, '#c81e66'],
        [208, 104, 20, '#e83e8c'], [224, 148, 18, '#c21b60'], [156, 152, 21, '#df327d'],
        [188, 174, 16, '#b81a5a'],
      ];
      for (const [bx, by, br, col] of blooms) {
        g.fillStyle = col;
        for (let p = 0; p < 3; p++) {
          const a = p * ((Math.PI * 2) / 3);
          g.beginPath();
          g.ellipse(bx + Math.cos(a) * br * 0.45, by + Math.sin(a) * br * 0.45, br * 0.68, br * 0.48, a, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = '#fdf4d8';
        g.beginPath(); g.arc(bx, by, 3, 0, Math.PI * 2); g.fill();
      }
    }
  );

  const chair = mk(
    g => {
      g.beginPath();
      g.moveTo(92, 276); g.lineTo(92, 184); g.lineTo(84, 164);
      g.lineTo(92, 92);
      g.quadraticCurveTo(160, 42, 228, 92);
      g.lineTo(236, 164); g.lineTo(228, 184); g.lineTo(228, 276);
      g.closePath();
    },
    g => {
      // Cane backrest & seat
      const cg = g.createLinearGradient(100, 68, 220, 198);
      cg.addColorStop(0, '#e2be82');
      cg.addColorStop(1, '#b68646');
      g.fillStyle = cg;
      g.beginPath();
      g.roundRect(102, 74, 116, 104, [58, 58, 6, 6]);
      g.fill();
      // Woven rattan cane mesh
      g.strokeStyle = 'rgba(92,58,24,0.45)';
      g.lineWidth = 1.6;
      for (let i = -80; i <= 140; i += 14) {
        g.beginPath(); g.moveTo(100 + i, 74); g.lineTo(160 + i, 178); g.stroke();
        g.beginPath(); g.moveTo(160 + i, 74); g.lineTo(100 + i, 178); g.stroke();
      }
      // Bentwood rosewood frame, arms & turned legs
      g.strokeStyle = '#4e2516';
      g.lineWidth = 10;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(102, 184); g.lineTo(102, 114);
      g.quadraticCurveTo(160, 52, 218, 114);
      g.lineTo(218, 184);
      g.stroke();
      // Seat & legs
      g.fillStyle = '#5e2e1c';
      g.beginPath(); g.roundRect(86, 176, 148, 18, 6); g.fill();
      g.fillStyle = '#c89a56';
      g.fillRect(98, 174, 124, 8);
      g.strokeStyle = '#462012';
      g.lineWidth = 9;
      g.beginPath();
      g.moveTo(98, 194); g.lineTo(94, 274);
      g.moveTo(222, 194); g.lineTo(226, 274);
      g.moveTo(128, 194); g.lineTo(126, 260);
      g.moveTo(192, 194); g.lineTo(194, 260);
      g.stroke();
    }
  );

  const chaiTray = mk(
    g => {
      g.beginPath();
      g.ellipse(160, 232, 108, 40, 0, 0, Math.PI * 2);
      g.roundRect(126, 122, 68, 112, 8);
      g.closePath();
    },
    g => {
      // Hammered brass tray
      const bg = g.createLinearGradient(56, 200, 264, 268);
      bg.addColorStop(0, '#f3d484');
      bg.addColorStop(0.55, '#c48f36');
      bg.addColorStop(1, '#85581b');
      g.fillStyle = bg;
      g.beginPath();
      g.ellipse(160, 236, 106, 36, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#694412';
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(160, 228, 96, 28, 0, 0, Math.PI * 2);
      g.stroke();

      // Cutting chai glass glowing spiced-amber
      const gg = g.createLinearGradient(132, 126, 188, 228);
      gg.addColorStop(0, 'rgba(248,252,255,0.72)');
      gg.addColorStop(0.28, '#d98434');
      gg.addColorStop(1, '#7a3c12');
      g.fillStyle = gg;
      g.beginPath();
      g.moveTo(128, 128); g.lineTo(192, 128);
      g.lineTo(182, 226); g.lineTo(138, 226);
      g.closePath();
      g.fill();
      // Cream chai foam cap & fluted glass highlight
      g.fillStyle = '#e8c494';
      g.beginPath();
      g.ellipse(160, 148, 28, 7, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.72)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(140, 134); g.lineTo(144, 220);
      g.moveTo(160, 134); g.lineTo(160, 220);
      g.stroke();
    }
  );

  return [
    { tex: chair, rFrac: 0.55, side: -0.02, w: 0.46, h: 0.48, delay: 0.0, yaw: 0.0 },
    { tex: bougainvillea, rFrac: 0.72, side: 0.25, w: 0.42, h: 0.50, delay: 0.09, yaw: -0.18 },
    { tex: chaiTray, rFrac: 0.95, side: -0.16, w: 0.30, h: 0.27, delay: 0.17, yaw: 0.16 },
  ];
}

/** Studio ground plane with smooth radial + book-footprint ambient occlusion shadow. */
function makeGroundShadow(THREE, dark) {
  const geo = new THREE.PlaneGeometry(8, 8);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uOpen: { value: 1 },
      uDark: { value: dark ? 1 : 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vPos;
      void main() {
        vPos = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpen;
      uniform float uDark;
      varying vec2 vPos;
      void main() {
        // Closed book shadow sits under +x; open book fans into a semicircle across +z
        vec2 closedCenter = vec2(0.54, 0.04);
        vec2 openCenter = vec2(0.0, 0.36);
        vec2 c = mix(closedCenter, openCenter, uOpen);
        vec2 scale = mix(vec2(1.45, 0.42), vec2(1.42, 1.15), uOpen);
        float d = length((vPos - c) / scale);
        float softPool = smoothstep(1.35, 0.12, d);

        // Tighter contact shadow directly under the vertical spine & splayed pages
        float spineDist = length(vPos * vec2(2.4, 2.2));
        float spineAo = smoothstep(0.65, 0.04, spineDist) * 0.42;

        float fade = smoothstep(3.8, 1.4, length(vPos));
        float alpha = clamp((softPool * 0.30 + spineAo) * fade, 0.0, 0.56);
        vec3 col = uDark > 0.5 ? vec3(0.02, 0.03, 0.07) : vec3(0.18, 0.12, 0.08);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = -0.012;
  return { mesh, mat };
}

/** Build leather spine, 5 raised binding ribs, and a draped crimson/gold silk bookmark. */
function makeSpineAssembly(THREE, scene, dark) {
  const spineGroup = new THREE.Group();
  scene.add(spineGroup);

  const spineGeo = new THREE.CylinderGeometry(0.026, 0.026, H + 0.048, 18);
  const spineMat = new THREE.ShaderMaterial({
    uniforms: {
      uBase: { value: new THREE.Color(dark ? '#2b344d' : '#6e2a1b') },
      uLightCol: { value: new THREE.Color(dark ? '#5a668a' : '#9c4830') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNorm;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vNorm = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBase;
      uniform vec3 uLightCol;
      varying vec3 vNorm;
      varying vec2 vUv;
      void main() {
        float l = clamp(dot(normalize(vNorm), normalize(vec3(-0.4, 0.6, 0.7))) * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uBase * 0.72, uLightCol, l);
        float cap = smoothstep(0.04, 0.0, vUv.y) + smoothstep(0.96, 1.0, vUv.y);
        col = mix(col, vec3(0.84, 0.68, 0.38), cap * 0.35);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const spine = new THREE.Mesh(spineGeo, spineMat);
  spine.position.set(0, H / 2, 0);
  spineGroup.add(spine);

  // 5 raised horizontal leather/linen binding ribs
  const ribGeo = new THREE.TorusGeometry(0.0265, 0.0052, 8, 22);
  ribGeo.rotateX(Math.PI / 2);
  const ribMat = new THREE.ShaderMaterial({
    uniforms: {
      uCol: { value: new THREE.Color(dark ? '#424d6e' : '#4f1b10') },
      uGold: { value: new THREE.Color(dark ? '#d9be82' : '#c89b44') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNorm;
      void main() {
        vNorm = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCol;
      uniform vec3 uGold;
      varying vec3 vNorm;
      void main() {
        float rim = smoothstep(0.3, 0.9, abs(vNorm.y));
        vec3 col = mix(uCol, uGold, rim * 0.32);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  for (const frac of [0.14, 0.32, 0.50, 0.68, 0.86]) {
    const rib = new THREE.Mesh(ribGeo, ribMat);
    rib.position.set(0, H * frac, 0);
    spineGroup.add(rib);
  }

  // Draped crimson & gold silk ribbon bookmark emerging from the base of the spine
  const ribbonGeo = new THREE.PlaneGeometry(0.036, 0.46, 2, 16);
  const pos = ribbonGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / 0.036; // -0.5 .. 0.5
    const t = 0.5 - pos.getY(i) / 0.46; // 0 at spine base .. 1 at tip
    const z = t * 0.40 + Math.sin(t * Math.PI) * 0.03;
    const x = Math.sin(t * 2.6) * 0.055 + u * 0.036;
    const y = 0.022 * Math.exp(-t * 9.0) - 0.005 + Math.sin(t * Math.PI * 2.0) * 0.002 * (1 - t);
    // Swallowtail V-notch near the ribbon tip
    const notch = t > 0.9 ? (0.5 - Math.abs(u)) * 0.035 : 0;
    pos.setXYZ(i, x, y, z - notch);
  }
  ribbonGeo.computeVertexNormals();
  const ribbonMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uSilk: { value: new THREE.Color('#8e1f26') },
      uGold: { value: new THREE.Color('#e2bd6b') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNorm;
      void main() {
        vUv = uv;
        vNorm = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSilk;
      uniform vec3 uGold;
      varying vec2 vUv;
      varying vec3 vNorm;
      void main() {
        float sheen = pow(clamp(abs(vNorm.y), 0.0, 1.0), 1.6);
        float centerStripe = smoothstep(0.14, 0.06, abs(vUv.x - 0.5));
        float edgeTrim = smoothstep(0.09, 0.03, min(vUv.x, 1.0 - vUv.x));
        vec3 col = mix(uSilk * (0.78 + 0.34 * sheen), uGold, max(centerStripe * 0.88, edgeTrim * 0.55));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
  spineGroup.add(ribbon);

  return {
    updateTheme(isDark) {
      spineMat.uniforms.uBase.value.set(isDark ? '#2b344d' : '#6e2a1b');
      spineMat.uniforms.uLightCol.value.set(isDark ? '#5a668a' : '#9c4830');
      ribMat.uniforms.uCol.value.set(isDark ? '#424d6e' : '#4f1b10');
      ribMat.uniforms.uGold.value.set(isDark ? '#d9be82' : '#c89b44');
    },
  };
}

export function mountStage(host, ctx, { register = 'warm' } = {}) {
  if (ctx.motion === 'still' || !webglAvailable()) {
    host.removeAttribute('data-live3d');
    return {
      update() {},
      restyle() { host.syncPosters?.(); },
      destroy() {},
    };
  }

  let alive = true;
  let cleanup = () => {};
  let latestState = host.state();
  let triggerWake = () => {};
  let applyTheme = () => {};

  const isDark = () => {
    const cs = getComputedStyle(host);
    return cs.colorScheme === 'dark' || document.documentElement.dataset.theme === 'dark';
  };

  (async () => {
    const THREE = await loadThree();
    if (!alive || !THREE) return;

    const st0 = host.state();
    const spreads = st0.spreads;
    if (!spreads.length || !st0.stageEl) return;

    const wrap = document.createElement('div');
    wrap.className = 'sg-unfold-canvas-wrap';
    st0.stageEl.prepend(wrap);
    host.dataset.live3d = 'true';

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    wrap.append(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 16 / 10, 0.1, 40);
    let dark = isDark();

    const bridge = createSceneBridge(THREE, host, { width: 900, height: 600, maxFps: register === 'playful' ? 30 : 24 });
    const count = spreads.length;

    const ground = makeGroundShadow(THREE, dark);
    scene.add(ground.mesh);

    const spineAssembly = makeSpineAssembly(THREE, scene, dark);

    const pagePivots = [];
    const wallMaterials = [];
    const floorGeos = [];
    const floorMaterials = [];
    const propItems = [];
    const disposableTextures = [];

    const coverTexFront = makeCoverCanvas(THREE, dark, false);
    const coverTexBack = makeCoverCanvas(THREE, dark, true);
    disposableTextures.push(coverTexFront, coverTexBack);

    const pageGeo = new THREE.PlaneGeometry(L, H);
    pageGeo.translate(L / 2, H / 2, 0);

    const entries = await Promise.all(spreads.map((sp, i) =>
      bridge.attach(sp.id, {
        scene: sp.scene || 'taverna',
        register,
        seed: i + 1,
        label: sp.title,
        dark,
      })
    ));
    if (!alive) { bridge.destroy(); renderer.dispose(); wrap.remove(); return; }

    const FRONT = THREE.FrontSide ?? 0;
    const allPaperMats = [];

    for (let k = 0; k <= count; k++) {
      const pivot = new THREE.Group();
      scene.add(pivot);
      pagePivots.push(pivot);

      if (k < count) {
        const logicalRight = count - 1 - k;
        const tex = entries[logicalRight].tex;
        const mat = makePaperMaterial(THREE, tex, {
          side: FRONT,
          seed: 1.7 + k,
          dark,
          spineSide: 0,
          texel: [1 / 900, 1 / 600],
          uvOffset: st0.layout === 'corner' ? [0.5, 0] : [0, 0],
          uvScale: st0.layout === 'corner' ? [0.5, 1] : [1, 1],
        });
        const m = new THREE.Mesh(pageGeo, mat);
        m.position.z = 0.002;
        pivot.add(m);
        wallMaterials.push({ mat, logical: logicalRight });
        allPaperMats.push(mat);
      } else {
        const mat = makePaperMaterial(THREE, coverTexBack, { side: FRONT, flat: true, creaseAo: 0, dark });
        mat.uniforms.uReveal.value = 1;
        const m = new THREE.Mesh(pageGeo, mat);
        m.position.z = 0.002;
        pivot.add(m);
        allPaperMats.push(mat);
      }

      if (k > 0) {
        const logicalLeft = count - k;
        const tex = entries[logicalLeft].tex;
        const mat = makePaperMaterial(THREE, tex, {
          side: FRONT,
          seed: 5.3 + k,
          dark,
          spineSide: 1,
          texel: [1 / 900, 1 / 600],
          uvOffset: [0, 0],
          uvScale: st0.layout === 'corner' ? [0.5, 1] : [1, 1],
        });
        const m = new THREE.Mesh(pageGeo, mat);
        m.rotation.y = Math.PI;
        m.position.x = L;
        m.position.z = -0.002;
        pivot.add(m);
        wallMaterials.push({ mat, logical: logicalLeft });
        allPaperMats.push(mat);
      } else {
        const mat = makePaperMaterial(THREE, coverTexFront, { side: FRONT, flat: true, creaseAo: 0, dark });
        mat.uniforms.uReveal.value = 1;
        const m = new THREE.Mesh(pageGeo, mat);
        m.rotation.y = Math.PI;
        m.position.x = L;
        m.position.z = -0.002;
        pivot.add(m);
        allPaperMats.push(mat);
      }
    }

    for (let logical = 0; logical < count; logical++) {
      const sceneKey = spreads[logical].scene || ['taverna', 'posta', 'khazan', 'mosaico'][logical % 4];
      const fGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
      const fTex = makeFloorCanvas(THREE, logical, sceneKey, dark);
      disposableTextures.push(fTex);
      const fMat = makePaperMaterial(THREE, fTex, {
        side: THREE.DoubleSide,
        seed: 9.1 + logical,
        dark,
        spineSide: 2,
        texel: [1 / 512, 1 / 512],
      });
      const fMesh = new THREE.Mesh(fGeo, fMat);
      scene.add(fMesh);
      floorGeos.push({ geo: fGeo, logical });
      floorMaterials.push({ mat: fMat, logical });
      allPaperMats.push(fMat);

      // 3 staggered cut-paper diorama props per spread
      const specs = makeSpreadProps(THREE, sceneKey, dark);
      for (const [slot, spec] of specs.entries()) {
        disposableTextures.push(spec.tex);
        const pGeo = new THREE.PlaneGeometry(spec.w, spec.h);
        pGeo.translate(0, spec.h / 2, 0);
        const pMat = makePaperMaterial(THREE, spec.tex, {
          side: THREE.DoubleSide,
          blankBack: true,
          transparent: true,
          creaseAo: 0,
          seed: 13.4 + logical * 3.1 + slot * 1.9,
          dark,
          texel: [1 / 320, 1 / 320],
        });
        const pMesh = new THREE.Mesh(pGeo, pMat);
        scene.add(pMesh);
        propItems.push({ mesh: pMesh, mat: pMat, logical, spec });
        allPaperMats.push(pMat);
      }
    }

    // Pointer drag-to-turn with weighted momentum release + spring cursor parallax
    let dragX = null;
    let dragLastX = 0;
    let dragLastT = 0;
    let dragVelPx = 0;
    let dragStartFocus = 0;
    let pointerTarget = { x: 0, y: 0 };
    let ptrX = { value: 0, velocity: 0 };
    let ptrY = { value: 0, velocity: 0 };
    let anim = { focus: latestState.index, open: latestState.open ? 1 : 0, vFocus: 0, vOpen: 0 };
    let animCloseup = { value: latestState.closeup ? 1 : 0, velocity: 0 };

    wrap.addEventListener('pointerdown', e => {
      dragX = e.clientX;
      dragLastX = e.clientX;
      dragLastT = performance.now();
      dragVelPx = 0;
      dragStartFocus = anim.focus;
      wrap.setPointerCapture?.(e.pointerId);
    });
    wrap.addEventListener('pointermove', e => {
      if (dragX !== null) {
        const now = performance.now();
        const dtS = Math.max(0.004, (now - dragLastT) / 1000);
        const instV = (e.clientX - dragLastX) / dtS;
        dragVelPx = dragVelPx * 0.45 + instV * 0.55;
        dragLastX = e.clientX;
        dragLastT = now;
        if (latestState.open && Math.abs(e.clientX - dragX) > 6) {
          anim.focus = clamp(dragStartFocus - (e.clientX - dragX) / 220, 0, Math.max(0, count - 1));
          anim.vFocus = 0;
          triggerWake();
        }
        return;
      }
      const rect = wrap.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerTarget.x = clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      pointerTarget.y = clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
      triggerWake();
    });
    wrap.addEventListener('pointerleave', () => {
      pointerTarget.x = 0;
      pointerTarget.y = 0;
      triggerWake();
    });
    const finishDrag = e => {
      if (dragX === null) return;
      const dx = e.clientX - dragX;
      const stale = performance.now() - dragLastT > 90;
      const velPx = stale ? 0 : dragVelPx;
      dragX = null;
      if (Math.abs(dx) < 8) {
        if (!latestState.open) host.open = true;
        else host.openCloseup();
      } else if (!latestState.open) {
        if (dx < -32) host.open = true;
      } else {
        const focusVel = clamp(-velPx / 220, -10, 10);
        if (dragStartFocus <= 0.15 && dx > 48 && focusVel < -0.5) {
          host.step(-1);
        } else {
          const targetIdx = flickSpread(anim.focus, focusVel, count);
          anim.vFocus = focusVel;
          if (targetIdx !== latestState.index) host.step(targetIdx - latestState.index);
          else triggerWake();
        }
      }
    };
    wrap.addEventListener('pointerup', finishDrag);
    wrap.addEventListener('pointercancel', finishDrag);

    const resize = () => {
      const w = Math.max(300, wrap.clientWidth || 720);
      const h = Math.max(240, wrap.clientHeight || 440);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    let visible = true;
    let raf = 0;
    let lastTs = performance.now();

    applyTheme = () => {
      const nextDark = isDark();
      if (nextDark === dark) return;
      dark = nextDark;
      ground.mat.uniforms.uDark.value = dark ? 1 : 0;
      spineAssembly.updateTheme(dark);
      for (const m of allPaperMats) {
        m.uniforms.uDark.value = dark ? 1 : 0;
        m.uniforms.uInk.value.set(dark ? '#ebe5d6' : '#1d2742');
        m.uniforms.uPaper.value.set(dark ? '#151a2b' : '#f4efe5');
      }
      host.syncPosters?.();
      triggerWake();
    };

    const stopWatch = watchVisible(wrap, v => {
      visible = v;
      if (v) triggerWake();
      else bridge.setActive(null);
    });

    let signaledReady = false;
    let paintedFrames = 0;
    const maybeSignalReady = () => {
      if (signaledReady || paintedFrames < 2) return;
      const focused = entries[Math.round(anim.focus)];
      if (focused?.ready && focused.lastUpload > 0) {
        signaledReady = true;
        host.emit?.('sg-ready', { live3d: true });
      }
    };
    setTimeout(() => {
      if (!signaledReady && alive) {
        signaledReady = true;
        host.emit?.('sg-ready', { live3d: true });
      }
    }, 3200);

    const frame = now => {
      raf = 0;
      if (!alive || !visible) return;
      const dt = clamp((now - lastTs) / 1000, 0, 0.1);
      lastTs = now;

      const target = {
        focus: dragX !== null ? anim.focus : latestState.index,
        open: latestState.open ? 1 : 0,
      };
      const next = stepBook(anim, target, dt, { register, count });
      anim = next;

      // Critically damped close-up glide & register-tuned cursor parallax
      const camSpring = resolvePaperSpring('warm', false);
      const ptrSpring = resolvePaperSpring(register, false);
      animCloseup = stepSpring(animCloseup, latestState.closeup ? 1 : 0, dt, { ...camSpring, eps: 0.001, velEps: 0.004 });
      ptrX = stepSpring(ptrX, pointerTarget.x, dt, { ...ptrSpring, eps: 0.0015, velEps: 0.005 });
      ptrY = stepSpring(ptrY, pointerTarget.y, dt, { ...ptrSpring, eps: 0.0015, velEps: 0.005 });
      const closeupVal = clamp(animCloseup.value, 0, 1);
      const closeupSettled = animCloseup.settled;
      const ptrSettled = ptrX.settled && ptrY.settled;

      const bs = bookState({ focus: anim.focus, open: anim.open, count, L });
      ground.mat.uniforms.uOpen.value = bs.open;

      for (let k = 0; k <= count; k++) {
        pagePivots[k].rotation.y = -bs.phi[k];
      }

      for (const w of wallMaterials) {
        w.mat.uniforms.uReveal.value = bs.spreads[w.logical].reveal;
      }

      for (let i = 0; i < count; i++) {
        const sp = bs.spreads[i];
        const ax = L * Math.cos(sp.a), az = L * Math.sin(sp.a);
        const bx = L * Math.cos(sp.b), bz = L * Math.sin(sp.b);
        const [px, py, pz] = sp.apex;
        const arr = floorGeos[i].geo.attributes.position.array;
        arr.set([ax, 0, az, 0, 0, 0, px, py, pz, bx, 0, bz]);
        floorGeos[i].geo.attributes.position.needsUpdate = true;
        floorGeos[i].geo.computeVertexNormals();
        floorMaterials[i].mat.uniforms.uReveal.value = sp.reveal;
      }

      // Position & lift the 3 staggered cut-paper diorama props per spread
      for (const item of propItems) {
        const sp = bs.spreads[item.logical];
        const { rFrac, side, delay, yaw } = item.spec;
        const lift = smooth((sp.tabLift - delay) / Math.max(0.05, 1 - delay));
        item.mesh.visible = lift > 0.01;
        if (item.mesh.visible) {
          const rad = L * rFrac;
          const off = L * side;
          const ux = Math.cos(sp.mid);
          const uz = Math.sin(sp.mid);
          const px = -uz;
          const pz = ux;
          const floorRide = sp.apex[1] * Math.max(0, 1 - Math.abs(rFrac / 1.414 - 0.5) * 1.8) * 0.25;
          item.mesh.position.set(ux * rad + px * off, 0.004 + floorRide, uz * rad + pz * off);
          item.mesh.rotation.set(-(1 - lift) * (Math.PI / 2), -sp.mid + Math.PI / 2 + yaw, 0, 'YXZ');
          item.mat.uniforms.uOpacity.value = lift;
          item.mat.uniforms.uReveal.value = sp.reveal;
        }
      }

      const activeSpread = anim.open > 0.7 ? spreads[Math.round(anim.focus)] : null;
      bridge.setActive(activeSpread ? activeSpread.id : null);
      bridge.tick(now);
      maybeSignalReady();

      // Camera orbit + responsive aspect framing + cursor parallax + close-up glide
      const baseAngle = bs.open < 0.08 ? -Math.PI * 0.5 : bs.cameraAngle;
      const parallaxAz = ptrX.value * ((6 * Math.PI) / 180) * (1 - 0.55 * closeupVal);
      const parallaxEl = -ptrY.value * ((3 * Math.PI) / 180) * (1 - 0.55 * closeupVal);
      const camAngle = baseAngle + parallaxAz;

      const aspectZoom = camera.aspect < 1.32 ? Math.pow(1.32 / Math.max(0.62, camera.aspect), 0.55) : 1;
      const baseDist = (2.94 - 0.14 * anim.open) * aspectZoom;
      const dist = baseDist - 0.82 * closeupVal;
      const baseY = (1.30 + (1 - anim.open) * 0.24) * (0.90 + 0.10 * aspectZoom);
      const camY = baseY - 0.24 * closeupVal + Math.sin(parallaxEl) * dist;

      const lookR = 0.34 + 0.16 * closeupVal;
      const lookY = H * (0.39 - 0.07 * closeupVal);

      camera.position.set(
        Math.cos(camAngle) * dist,
        camY,
        Math.sin(camAngle) * dist
      );
      camera.lookAt(Math.cos(baseAngle) * lookR, lookY, Math.sin(baseAngle) * lookR);

      renderer.render(scene, camera);
      paintedFrames++;
      maybeSignalReady();

      if (!next.settled || !closeupSettled || !ptrSettled || activeSpread) {
        raf = requestAnimationFrame(frame);
      }
    };

    triggerWake = () => {
      if (!alive || !visible || raf) return;
      lastTs = performance.now();
      raf = requestAnimationFrame(frame);
    };
    frame(performance.now());

    cleanup = () => {
      if (raf) cancelAnimationFrame(raf);
      stopWatch?.();
      ro.disconnect();
      bridge.destroy();
      for (const tex of disposableTextures) tex.dispose();
      renderer.dispose();
      wrap.remove();
      host.removeAttribute('data-live3d');
    };
  })();

  return {
    update(s) {
      latestState = s;
      triggerWake();
    },
    restyle() {
      applyTheme();
      triggerWake();
    },
    destroy() {
      alive = false;
      cleanup();
    },
  };
}
