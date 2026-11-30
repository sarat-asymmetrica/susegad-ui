// The Kantar stage painters: the house, the proscenium, three painted sets, the boards, the pelmet and the mic stand.
// One copy, shared by the Kantar scene and the layered curtain stage (stage.js). It lives in this package because the
// scene already depends on kantar-curtain and the curtain must not import from the scene.
import { wash, ink, hatch, ellipse, catmull, rng, lerp, TAU } from '../engine/index.js';
import { W, H, OPEN, APRON } from './sheet.js';

const INK_COLOR = '#1d2742';

// ── Backdrops (cached on offscreen canvases) ──────────────────────────────

/**
 * A painted flat: a scenic canvas shape, not a filled vector path.
 *
 * Three things stop it reading as a cut-out. The wash carries a top-to-bottom
 * falloff so the form has a top and a bottom. The right edge takes a shade,
 * because the lamps in this house hang on the left. And the outline is brushed
 * twice, a wide soft pass under a narrow dark one, the way a brush loaded with
 * colour leaves it.
 */
function darker(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const c = v => Math.round(v * k);
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

export function flat(g, pts, color, seed, o = {}) {
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const p of pts) {
    x0 = Math.min(x0, p[0]);
    x1 = Math.max(x1, p[0]);
    y0 = Math.min(y0, p[1]);
    y1 = Math.max(y1, p[1]);
  }

  // A solid underlay a shade darker than the pigment, then the grain in the pigment's own colour on top: the wash is
  // 55 to 100 percent opaque, so without this every flat let the one beneath it show through (the church's facade
  // body ghosted through its towers and cornice).
  g.save();
  g.fillStyle = darker(color, 0.9);
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
  g.closePath();
  g.fill();
  g.restore();
  wash(g, pts, { color, alpha: 1 });

  g.save();
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
  g.closePath();
  g.clip();

  // The form: lit along the top, sitting down into its own shade at the ground.
  const form = g.createLinearGradient(0, y0, 0, y1);
  form.addColorStop(0, 'rgba(255,247,224,0.12)');
  form.addColorStop(0.5, 'rgba(255,247,224,0)');
  form.addColorStop(1, 'rgba(26,18,32,0.22)');
  g.fillStyle = form;
  g.fillRect(x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8);

  // The shade down the right side, which is what gives a flat a face.
  const side = g.createLinearGradient(x1 - Math.max(18, (x1 - x0) * 0.35), 0, x1 + 2, 0);
  side.addColorStop(0, 'rgba(26,18,32,0)');
  side.addColorStop(1, 'rgba(26,18,32,0.20)');
  g.fillStyle = side;
  g.fillRect(x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8);
  g.restore();

  const w = o.w ?? 1.4;
  ink(g, pts, {
    width: w * 2.2,
    color: INK_COLOR,
    alpha: 0.2,
    jitter: 1.6,
    freq: 0.06,
    pressure: 0.5,
    seed: seed + 7,
    closed: true,
  });
  ink(g, pts, {
    width: w,
    color: INK_COLOR,
    alpha: 0.72,
    jitter: 0.6,
    pressure: 0.35,
    seed,
    closed: true,
  });
}

/**
 * The shadow a painted flat drops forward onto the boards behind it.
 *
 * Every set is lit from the upper left, so every set throws its shadow to the
 * lower right. This one thing does more for the depth of a stage than any amount
 * of extra drawing on the flats themselves.
 */
export function groundShadow(g, x0, y, x1, dx, depth, alpha = 0.26, color = '#241d2e') {
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x0, y);
  g.lineTo(x1, y);
  g.lineTo(x1 + dx, y + depth);
  g.lineTo(x0 + dx * 0.55, y + depth * 0.7);
  g.closePath();
  g.fill();
  g.restore();
}

/**
 * The finish on a painted backdrop cloth.
 *
 * A tiatr backdrop is a scenic canvas on a frame: it has a weave, a sag under
 * the pelmet, and the lamps reach the middle of it and leave the wings cool.
 * Without these three things the sets read as vector cutouts, which is exactly
 * what they are not.
 */
export function clothFinish(g, seed) {
  const { x0, x1, y0, y1 } = OPEN;
  const face = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

  hatch(g, face, { angle: 0.02, spacing: 7, width: 0.5, color: '#2a2416', alpha: 0.055, seed: seed + 60 });
  hatch(g, face, { angle: 1.55, spacing: 7, width: 0.5, color: '#2a2416', alpha: 0.04, seed: seed + 61 });

  const lamp = g.createRadialGradient(600, 440, 40, 600, 430, 540);
  lamp.addColorStop(0, 'rgba(255,236,196,0.15)');
  lamp.addColorStop(0.6, 'rgba(255,226,180,0.04)');
  lamp.addColorStop(1, 'rgba(28,24,48,0.20)');
  g.fillStyle = lamp;
  g.fillRect(x0, y0, x1 - x0, y1 - y0);

  const sag = g.createLinearGradient(0, y0, 0, y0 + 76);
  sag.addColorStop(0, 'rgba(34,20,26,0.34)');
  sag.addColorStop(1, 'rgba(34,20,26,0)');
  g.fillStyle = sag;
  g.fillRect(x0, y0, x1 - x0, 76);
}

/**
 * A soft wash band, used to break a flat gradient into something painted.
 */
export function washBand(g, pts, color, alpha, seed) {
  wash(g, pts, { color, alpha, grainy: true });
  hatch(g, pts, { angle: 0.9, spacing: 5, width: 0.6, color, alpha: alpha * 0.5, seed, seg: [6, 16] });
}


export function setChurch(g) {
  const { x0, x1, y0, y1 } = OPEN;
  const sky = g.createLinearGradient(0, y0, 0, y1);
  sky.addColorStop(0, '#8fb6d6');
  sky.addColorStop(1, '#e9e1c4');
  g.fillStyle = sky;
  g.fillRect(x0, y0, x1 - x0, y1 - y0);

  // The church: twin towers, triangular pediment, blue door
  const cx = 600;
  const base = 560;

  flat(g, [[cx - 150, base], [cx - 150, 330], [cx + 150, 330], [cx + 150, base]], '#f4efe3', 1);
  flat(g, [[cx - 150, 330], [cx, 262], [cx + 150, 330]], '#f4efe3', 2);

  for (const s of [-1, 1]) {
    const tx = cx + s * 150;
    flat(g, [[tx - 36, base], [tx - 36, 250], [tx + 36, 250], [tx + 36, base]], '#f4efe3', 3 + s);
    const archTop = ellipse(tx, 250, 30, 34, { start: Math.PI, end: TAU, n: 12 }).slice(1, -1);
    flat(g, [[tx - 30, 250], ...archTop, [tx + 30, 250]], '#e8e0cf', 5 + s);
    const belfry = ellipse(tx, 278, 10, 10, { start: Math.PI, end: TAU, n: 8 }).slice(1, -1);
    flat(g, [[tx - 10, 300], [tx - 10, 278], ...belfry, [tx + 10, 278], [tx + 10, 300]], '#3a4a6e', 7 + s, { w: 1 });
  }

  const doorArch = ellipse(cx, 430, 34, 34, { start: Math.PI, end: TAU, n: 14 }).slice(1, -1);
  flat(g, [[cx - 34, base], [cx - 34, 430], ...doorArch, [cx + 34, 430], [cx + 34, base]], '#3d6fa8', 9);
  ink(g, [[cx, 262], [cx, 222]], { width: 3, color: INK_COLOR, jitter: 0.2, seed: 10, taper: 0 });
  ink(g, [[cx - 13, 236], [cx + 13, 236]], { width: 3, color: INK_COLOR, jitter: 0.2, seed: 11, taper: 0 });

  // A rose window over the door, and two arched lights beside it. A blank white
  // rectangle is the one thing that would read as a shape rather than a church.
  g.save();
  g.fillStyle = '#2b3f63';
  g.beginPath();
  g.arc(cx, 392, 30, 0, TAU);
  g.fill();
  wash(g, ellipse(cx, 392, 30, 30, { n: 20 }), { color: '#3d5c8c', alpha: 0.95 });
  g.strokeStyle = '#e8e0cd';
  g.lineWidth = 2.6;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    g.beginPath();
    g.moveTo(cx, 392);
    g.lineTo(cx + Math.cos(a) * 27, 392 + Math.sin(a) * 27);
    g.stroke();
  }
  ink(g, ellipse(cx, 392, 30, 30, { n: 20 }), { width: 2.4, color: INK_COLOR, alpha: 0.8, jitter: 0.3, seed: 19, closed: true });
  g.restore();

  for (const s of [-1, 1]) {
    const wx = cx + s * 96;
    const archTop = ellipse(wx, 396, 15, 17, { start: Math.PI, end: TAU, n: 10 }).slice(1, -1);
    flat(g, [[wx - 15, base], [wx - 15, 396], ...archTop, [wx + 15, 396], [wx + 15, base]], '#3b5578', 21 + s);
    hatch(g, [[wx - 15, 410], [wx + 15, 410], [wx + 15, base], [wx - 15, base]], {
      angle: 1.5,
      spacing: 4,
      width: 0.6,
      color: '#1d2c44',
      alpha: 0.45,
      seed: 23 + s,
    });
  }

  // Cornice and plinth: the two horizontal bands that stop a church reading tall.
  flat(g, [[cx - 162, 344], [cx + 162, 344], [cx + 162, 358], [cx - 162, 358]], '#ded5c0', 25, { w: 1.1 });
  flat(g, [[cx - 158, 534], [cx + 158, 534], [cx + 158, base], [cx - 158, base]], '#cfc4ab', 26, { w: 1.1 });

  // A bell in the left tower, and none in the right, which is how a village
  // church always is.
  g.fillStyle = '#b98a3e';
  g.beginPath();
  g.moveTo(cx - 156, 300);
  g.quadraticCurveTo(cx - 150, 278, cx - 144, 300);
  g.closePath();
  g.fill();

  // Village houses as stage wings, one ochre, one blue
  flat(g, [[x0, y1], [x0, 380], [x0 + 190, 380], [x0 + 190, y1]], '#e0a53c', 12);
  flat(g, [[x0 - 10, 384], [x0 + 95, 320], [x0 + 200, 384]], '#a8432b', 13);
  flat(g, [[x1 - 190, y1], [x1 - 190, 400], [x1, 400], [x1, y1]], '#6f9fc9', 14);
  flat(g, [[x1 - 200, 404], [x1 - 95, 344], [x1 + 10, 404]], '#a8432b', 15);

  for (const [x, y] of [[x0 + 50, 440], [x0 + 120, 440], [x1 - 140, 450], [x1 - 70, 450]]) {
    flat(g, [[x, y], [x + 30, y], [x + 30, y + 44], [x, y + 44]], '#f4efe3', x, { w: 1 });
  }

  // Stone cross on laterite plinth
  flat(g, [[430, base], [430, 520], [470, 520], [470, base]], '#f4efe3', 16);
  ink(g, [[450, 520], [450, 454]], { width: 4, color: INK_COLOR, jitter: 0.2, seed: 17, taper: 0 });
  ink(g, [[434, 474], [466, 474]], { width: 4, color: INK_COLOR, jitter: 0.2, seed: 18, taper: 0 });

  // Every flat drops a shadow forward onto the boards. One light, upper left.
  groundShadow(g, x0, y1, x0 + 190, 26, 52);
  groundShadow(g, x1 - 190, y1, x1, 26, 52);
  groundShadow(g, 430, base, 750, 34, 62, 0.3);
  groundShadow(g, 430, 560, 470, 20, 30, 0.22);

  // Broom-swept square: the strokes a stagehand leaves on a painted floor.
  washBand(g, [[450, 560], [750, 560], [790, y1], [410, y1]], '#cfc4a4', 0.3, 71);

  clothFinish(g, 1);
}

export function setBeach(g) {
  const { x0, x1, y0, y1 } = OPEN;
  const sky = g.createLinearGradient(0, y0, 0, 430);
  sky.addColorStop(0, '#5a5f8f');
  sky.addColorStop(0.6, '#d98a6a');
  sky.addColorStop(1, '#f2c48a');
  g.fillStyle = sky;
  g.fillRect(x0, y0, x1 - x0, 430 - y0);

  // Setting sun
  g.fillStyle = '#f7d9a0';
  g.beginPath();
  g.arc(640, 420, 44, Math.PI, TAU);
  g.fill();

  // Arabian sea
  const sea = g.createLinearGradient(0, 430, 0, 500);
  sea.addColorStop(0, '#6d7fa8');
  sea.addColorStop(1, '#3e5a7a');
  g.fillStyle = sea;
  g.fillRect(x0, 428, x1 - x0, 76);

  // Gentle wave crests
  for (let k = 0; k < 7; k++) {
    ink(g, [[x0 + 40 + k * 120, 446 + (k % 3) * 16], [x0 + 110 + k * 120, 446 + (k % 3) * 16]], {
      width: 1.4,
      color: '#f7d9a0',
      alpha: 0.6,
      jitter: 0.4,
      seed: 20 + k,
      taper: 10,
    });
  }

  // Sandy shore with subtle hatching
  flat(g, [[x0, 500], [x1, 494], [x1, y1], [x0, y1]], '#e3c28b', 21);
  hatch(g, [[x0, 500], [x1, 494], [x1, y1], [x0, y1]], {
    angle: 0.1,
    spacing: 6,
    color: '#8a6a3a',
    alpha: 0.25,
    seed: 22,
    width: 0.7,
  });

  // Rampon fishing canoe on the sand
  const boat = [[470, 540], [760, 540], [730, 568], [500, 568]];
  flat(g, boat, '#7a4a2a', 23);
  ink(g, [[480, 546], [750, 546]], { width: 1.2, color: '#f0e0c0', alpha: 0.6, jitter: 0.3, seed: 24, taper: 6 });
  // a cloth awning on two poles (it was an open line floating over the canoe)
  flat(g, [[524, 538], [558, 508], [702, 508], [718, 538]], '#c8694a', 27, { w: 1.1 });
  ink(g, [[560, 508], [556, 540]], { width: 2, color: INK_COLOR, alpha: 0.8, jitter: 0.3, seed: 28, taper: 0 });
  ink(g, [[700, 508], [704, 540]], { width: 2, color: INK_COLOR, alpha: 0.8, jitter: 0.3, seed: 29, taper: 0 });

  // Coconut palms framing the wings
  for (const [px, lean, palmSeed] of [[x0 + 60, 0.16, 1], [x1 - 70, -0.2, 2]]) {
    const top = [px + lean * 300, 250];
    ink(g, catmull([[px, y1], [px + lean * 120, 440], top], 8), {
      width: 12,
      color: '#4a3a2a',
      jitter: 0.6,
      seed: palmSeed + 30,
      taper: 20,
    });
    const r = rng(`beachpalm${palmSeed}`);
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + (i / 7 - 0.5) * 3.6;
      const len = r.range(90, 130);
      const pts = [];
      for (let s = 0; s <= 8; s++) {
        const u = s / 8;
        pts.push([top[0] + Math.cos(a) * len * u, top[1] + Math.sin(a) * len * u + u * u * 50]);
      }
      ink(g, pts, { width: 9, color: '#2f4a2a', jitter: 0.5, seed: palmSeed * 10 + i, taper: 30 });
    }
  }

  // Wet sand where the tide just went out, a dry band above it.
  washBand(g, [[x0, 494], [x1, 488], [x1, 512], [x0, 518]], '#8d7a5e', 0.22, 63);
  hatch(g, [[x0, 496], [x1, 490]], { angle: 0.05, spacing: 3, width: 0.7, color: '#f6e6c8', alpha: 0.4, seed: 64 });

  groundShadow(g, 500, 568, 730, 26, 34);
  groundShadow(g, x0 + 52, y1, x0 + 68, 18, 44, 0.2);
  groundShadow(g, x1 - 78, y1, x1 - 62, 18, 44, 0.2);

  clothFinish(g, 2);
}

export function setBalcao(g) {
  const { x0, x1, y0, y1 } = OPEN;
  g.fillStyle = '#1e2440';
  g.fillRect(x0, y0, x1 - x0, y1 - y0);

  // Starry night sky
  const r = rng('balcao-stars');
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(255,244,214,${r.range(0.3, 0.9)})`;
    g.beginPath();
    g.arc(r.range(x0, x1), r.range(y0, 330), r.range(0.6, 1.5), 0, TAU);
    g.fill();
  }

  // Goan house front: red laterite wall, white pilasters, balcão stone seats
  flat(g, [[x0 + 80, y1], [x0 + 80, 300], [x1 - 80, 300], [x1 - 80, y1]], '#b5523a', 40);
  flat(g, [[x0 + 50, 306], [600, 240], [x1 - 50, 306]], '#7a2e22', 41);
  hatch(g, [[x0 + 50, 306], [600, 240], [x1 - 50, 306]], {
    angle: 1.5,
    spacing: 5,
    color: '#2a0f0a',
    alpha: 0.4,
    seed: 42,
    width: 0.8,
    seg: [4, 9],
    gap: 0.2,
  });

  for (const x of [x0 + 80, 420, 780, x1 - 110]) {
    flat(g, [[x, y1], [x, 300], [x + 30, 300], [x + 30, y1]], '#f1ebdd', x);
  }

  const doorArch = ellipse(600, 380, 80, 70, { start: Math.PI, end: TAU, n: 16 }).slice(1, -1);
  flat(g, [[520, y1], [520, 380], ...doorArch, [680, 380], [680, y1]], '#3a2a1e', 43);

  // Warm glowing interior light in doorway
  const dg = g.createRadialGradient(600, 470, 10, 600, 470, 110);
  dg.addColorStop(0, 'rgba(255,200,120,0.85)');
  dg.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = dg;
  g.fillRect(500, 360, 200, 250);

  // Balcão masonry seats
  for (const s of [-1, 1]) {
    const bx = 600 + s * 200;
    flat(g, [[bx - 90, y1], [bx - 90, 540], [bx + 90, 540], [bx + 90, y1]], '#f1ebdd', 44 + s);
    flat(g, [[bx - 96, 540], [bx + 96, 540], [bx + 96, 528], [bx - 96, 528]], '#d9cdb4', 46 + s, { w: 1 });
  }

  // Brass lamp hanging from the eaves
  ink(g, [[600, 272], [600, 312]], { width: 1.2, color: INK_COLOR, jitter: 0.2, seed: 48, taper: 0 });
  wash(g, ellipse(600, 322, 12, 14), { color: '#f2c060', alpha: 1 });

  // The lamp lays a pool of warm light across the balcão stones.
  const pool = g.createRadialGradient(600, 540, 12, 600, 560, 330);
  pool.addColorStop(0, 'rgba(255,208,130,0.22)');
  pool.addColorStop(1, 'rgba(255,208,130,0)');
  g.fillStyle = pool;
  g.fillRect(x0, 380, x1 - x0, y1 - 380);

  groundShadow(g, x0 + 80, 620, x1 - 80, 30, 58, 0.22);
  groundShadow(g, 504, 660, 696, 20, 26, 0.2);

  clothFinish(g, 3);
}

export const SET_PAINTERS = [setChurch, setBeach, setBalcao];

export function house(g, dark = false) {
  const { x0, x1, y0 } = OPEN;

  // Dark auditorium surround (opaque over the whole canvas, so a paper grain under it was 50 ms of paint nobody saw)
  g.fillStyle = dark ? '#0c080e' : '#231a24';
  g.fillRect(0, 0, W, H);

  // Proscenium frame: painted pillars and arch
  const frame = [
    [x0 - 60, APRON + 10],
    [x0 - 60, y0 - 70],
    [x1 + 60, y0 - 70],
    [x1 + 60, APRON + 10],
    [x1, APRON + 10],
    [x1, y0],
    [x0, y0],
    [x0, APRON + 10],
  ];
  wash(g, frame, { color: '#c9a560', alpha: 1, grainy: false });
  hatch(g, frame, { angle: 0.8, spacing: 4, color: '#5a3a14', alpha: 0.35, seed: 3, width: 0.7 });
  ink(g, frame, { width: 1.6, color: INK_COLOR, jitter: 0.5, seed: 4, closed: true });

  // Center arch ornamental sunburst crest (no canvas text!)
  wash(g, ellipse(600, y0 - 32, 26, 16, { n: 16 }), { color: '#e8a33a', alpha: 0.95 });
  hatch(g, ellipse(600, y0 - 32, 26, 16, { n: 16 }), { angle: 0.5, spacing: 3, color: '#5a3a14', alpha: 0.4, seed: 7, width: 0.7 });
  ink(g, ellipse(600, y0 - 32, 26, 16, { n: 16 }), { width: 1.4, color: '#5a3a14', jitter: 0.2, seed: 8, closed: true });

  // Festive marigold garland along the proscenium arch
  const r = rng('garland');
  for (let x = x0 - 40; x < x1 + 50; x += 18) {
    const y = y0 - 58 + Math.sin((x - x0) * 0.035) * 4;
    wash(g, ellipse(x, y, 6, 6, { n: 10 }), {
      color: r.pick(['#e8a33a', '#d9612e', '#f2d27a']),
      alpha: 0.95,
    });
  }

  // Wooden stage floor boards in perspective
  const floor = [
    [x0 - 60, APRON + 10],
    [x1 + 60, APRON + 10],
    [x1 + 110, APRON + 40],
    [x0 - 110, APRON + 40],
  ];
  wash(g, floor, { color: '#7a4e2c', alpha: 1 });
  for (let k = 0; k < 20; k++) {
    const xa = lerp(x0 - 60, x1 + 60, k / 19);
    const xb = lerp(x0 - 110, x1 + 110, k / 19);
    ink(g, [[xa, APRON + 10], [xb, APRON + 40]], {
      width: 0.8,
      color: '#3a2212',
      alpha: 0.7,
      jitter: 0.3,
      seed: 50 + k,
      taper: 0,
    });
  }

  // Orchestra pit: musician silhouettes, trumpet bell, cymbal
  g.fillStyle = dark ? '#080509' : '#140e16';
  g.fillRect(0, APRON + 40, W, H - APRON - 40);

  const heads = [
    [300, 736],
    [380, 728],
    [470, 742],
    [760, 732],
    [850, 740],
    [930, 730],
  ];
  heads.forEach(([hx, hy]) => {
    g.fillStyle = '#2c222e';
    g.beginPath();
    g.arc(hx, hy, 20, 0, TAU);
    g.fill();
    g.beginPath();
    g.ellipse(hx, hy + 44, 36, 26, 0, Math.PI, TAU);
    g.fill();
  });

  // Brass trumpet bell and cymbal
  g.fillStyle = '#b98a3e';
  g.beginPath();
  g.moveTo(400, 716);
  g.lineTo(440, 700);
  g.lineTo(446, 718);
  g.fill();
  g.beginPath();
  g.ellipse(452, 708, 10, 14, -0.3, 0, TAU);
  g.fill();
  g.beginPath();
  g.ellipse(880, 706, 26, 5, -0.1, 0, TAU);
  g.fill();
}

export function pelmet(g, b) {
  const { x0, x1, y0 } = OPEN;
  const pts = [[x0, y0 - 2], [x1, y0 - 2]];
  for (let x = x1; x >= x0; x -= 6) {
    pts.push([x, y0 + 36 + 12 * Math.abs(Math.sin(((x - x0) / (x1 - x0)) * Math.PI * 5))]);
  }
  // solid underlay (the wash is grainy and translucent, and the cloth's folds showed through the pelmet)
  g.fillStyle = '#681019';
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
  g.closePath();
  g.fill();
  wash(g, pts, { color: '#7c1420', alpha: 1 });
  ink(g, pts.slice(2), { width: 4, color: '#d8a93e', jitter: 0.4, seed: b, taper: 0 });
}


/**
 * The mic stand, and the mark on the boards where she stands.
 *
 * The stand is on the stage in every phase, not only while she is singing. An
 * empty stand under a work light is the whole image of a stage between songs,
 * and it is what the warm register leaves you looking at once the curtain is up.
 */
export function micStand(g, x, feet, h, on) {
  if (on <= 0.001) return;
  g.save();
  g.globalAlpha = on;

  // The chalk spike and the tape cross on the boards.
  g.strokeStyle = 'rgba(226,214,186,0.4)';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(x - 9, feet + 12);
  g.lineTo(x + 9, feet + 12);
  g.moveTo(x, feet + 5);
  g.lineTo(x, feet + 19);
  g.stroke();

  ink(g, [[x + 38, feet], [x + 38, feet - h * 0.72], [x + 30, feet - h * 0.8]], {
    width: 2.4,
    color: '#1a1216',
    alpha: on,
    jitter: 0.2,
    seed: 3,
    taper: 0,
  });
  // The capsule and the tripod feet, so it reads as a mic stand and not a pole.
  g.fillStyle = '#1a1216';
  g.beginPath();
  g.ellipse(x + 29, feet - h * 0.81, 5.5, 3.6, -0.5, 0, TAU);
  g.fill();
  ink(g, [[x + 38, feet - 4], [x + 20, feet + 6]], { width: 1.6, color: '#1a1216', alpha: on, jitter: 0.15, seed: 4, taper: 3 });
  ink(g, [[x + 38, feet - 4], [x + 56, feet + 6]], { width: 1.6, color: '#1a1216', alpha: on, jitter: 0.15, seed: 5, taper: 3 });
  ink(g, [[x + 38, feet - 4], [x + 40, feet + 12]], { width: 1.6, color: '#1a1216', alpha: on, jitter: 0.15, seed: 6, taper: 3 });

  // A pool of work light from the bars, so an empty stage still has a centre.
  const pool = g.createRadialGradient(x + 38, feet - 4, 6, x + 38, feet - 10, 190);
  pool.addColorStop(0, 'rgba(255,214,152,0.16)');
  pool.addColorStop(0.5, 'rgba(255,206,140,0.05)');
  pool.addColorStop(1, 'rgba(255,206,140,0)');
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = pool;
  g.fillRect(x - 170, feet - 200, 400, 220);
  g.restore();
}

/** The boards between the foot of the backdrop and the apron, inside the opening: wood in perspective, a shadow where the flats meet it. */
export function floorBoards(g) {
  const { x0, x1, y1 } = OPEN;
  const y2 = APRON + 10;
  const grad = g.createLinearGradient(0, y1, 0, y2);
  grad.addColorStop(0, '#6a4224');
  grad.addColorStop(1, '#9a6a3e');
  g.fillStyle = grad;
  g.fillRect(x0, y1, x1 - x0, y2 - y1);
  const cx = (x0 + x1) / 2;
  for (let k = 0; k <= 20; k++) {
    const xt = lerp(x0, x1, k / 20);
    ink(g, [[xt, y1], [cx + (xt - cx) * 1.06, y2]], { width: 0.8, color: '#3a2212', alpha: 0.55, jitter: 0.25, seed: 80 + k, taper: 0 });
  }
  // the lip of the apron, a light edge, and the dark where the backdrop meets the floor
  ink(g, [[x0, y2 - 1], [x1, y2 - 1]], { width: 2.2, color: '#d8a560', alpha: 0.55, jitter: 0.2, seed: 99, taper: 0 });
  const back = g.createLinearGradient(0, y1, 0, y1 + 14);
  back.addColorStop(0, 'rgba(20,10,10,0.45)');
  back.addColorStop(1, 'rgba(20,10,10,0)');
  g.fillStyle = back;
  g.fillRect(x0, y1, x1 - x0, 14);
}

/**
 * Set `idx` painted for the stage opening: clipped to it, on boards. Clipped, so a roof corner cannot poke over the
 * proscenium; on boards, so the strip under the backdrop is wood in perspective and not the dark house.
 */
export function paintSet(g, idx) {
  const { x0, x1, y0 } = OPEN;
  g.save();
  g.beginPath();
  g.rect(x0, y0, x1 - x0, APRON + 10 - y0);
  g.clip();
  floorBoards(g);
  SET_PAINTERS[idx](g);
  g.restore();
}
