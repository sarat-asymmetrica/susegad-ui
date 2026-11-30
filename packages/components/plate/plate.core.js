// Pure core for <sg-plate>: living photo/artwork plate with ink-to-wash reveal,
// warm paper grading, seeded deckled mount geometry, and transparent atmosphere overlays.

export const GRADES = Object.freeze({
  paper: {
    sepia: 0.14,
    saturate: 0.94,
    contrast: 1.03,
    brightness: 1.01,
    tint: 'rgba(246, 236, 216, 0.14)',
    vignette: 'radial-gradient(ellipse 84% 80% at 50% 45%, rgba(255, 248, 228, 0.05) 48%, rgba(72, 48, 24, 0.20) 100%)',
  },
  dusk: {
    sepia: 0.22,
    saturate: 0.84,
    contrast: 1.08,
    brightness: 0.92,
    tint: 'rgba(34, 48, 86, 0.20)',
    vignette: 'radial-gradient(ellipse 80% 76% at 50% 44%, rgba(164, 188, 235, 0.06) 40%, rgba(12, 18, 38, 0.34) 100%)',
  },
  raw: {
    sepia: 0,
    saturate: 1,
    contrast: 1,
    brightness: 1,
    tint: 'transparent',
    vignette: 'none',
  },
});

export const ATMOSPHERES = Object.freeze(['none', 'rain', 'steam', 'sunbeam']);

export const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);

/** Deterministic PRNG (mulberry32) from any string or numeric seed. */
export function hashSeed(seed = 'plate') {
  const s = String(seed);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h = (h + 0x6D2B79F5) >>> 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Resolve a grade key to normalized grading parameters. */
export function resolveGrade(grade = 'paper') {
  return GRADES[grade] || GRADES.paper;
}

/** Resolve an atmosphere overlay key safely. */
export function resolveAtmosphere(name = 'none') {
  const key = String(name || 'none').trim().toLowerCase();
  return ATMOSPHERES.includes(key) ? key : 'none';
}

/** Smooth cubic ease for ink-to-wash reveal progress in [0, 1]. */
export function revealEase(t) {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/**
 * Compute CSS filter string for an image at reveal progress r in [0, 1]
 * (r = 0 is monochrome ink study; r = 1 is full graded wash colour).
 */
export function plateFilter(reveal = 1, grade = 'paper') {
  const r = revealEase(reveal);
  const g = resolveGrade(grade);
  const grayscale = (1 - r) * 0.94;
  const sepia = (1 - r) * 0.28 + r * g.sepia;
  const contrast = (1 - r) * 1.28 + r * g.contrast;
  const saturate = (1 - r) * 0.2 + r * g.saturate;
  const brightness = (1 - r) * 1.04 + r * g.brightness;
  return `grayscale(${grayscale.toFixed(3)}) sepia(${sepia.toFixed(3)}) contrast(${contrast.toFixed(3)}) saturate(${saturate.toFixed(3)}) brightness(${brightness.toFixed(3)})`;
}

/**
 * Compute layered CSS background for the tint + vignette overlay.
 * Combines subtle warm/dusk paper wash, edge vignette depth, and an
 * archival sepia-indigo glazing pass while unrevealed.
 */
export function plateTintBackground(grade = 'paper', revealed = true) {
  const g = resolveGrade(grade);
  const layers = [];
  if (!revealed) {
    layers.push('radial-gradient(ellipse 82% 78% at 50% 46%, rgba(242, 234, 214, 0.08) 34%, rgba(30, 36, 62, 0.22) 100%)');
  }
  if (g.vignette && g.vignette !== 'none') layers.push(g.vignette);
  if (g.tint && g.tint !== 'transparent') layers.push(`linear-gradient(${g.tint}, ${g.tint})`);
  return layers.length ? layers.join(', ') : 'transparent';
}

/**
 * Generate a seeded deckled-edge CSS polygon (%) for handmade paper mounting.
 * Produces natural two-octave hand-torn cotton excursions (0%..1.25%) around the mat.
 */
export function decklePolygon(seed = 'plate', segments = 16) {
  const n = Math.max(4, Math.min(48, Math.round(segments)));
  const rnd = hashSeed(seed);
  const pts = [];
  let wave = rnd() * Math.PI * 2;
  const jitter = () => {
    wave += 0.72 + rnd() * 0.55;
    const coarse = 0.5 + 0.5 * Math.sin(wave);
    const fine = rnd();
    return (coarse * 0.52 + fine * 0.72).toFixed(2);
  };
  const stepAlong = (i) => {
    if (i === 0) return '0.00';
    if (i === n) return '100.00';
    const base = (i / n) * 100;
    const shift = ((rnd() - 0.5) * (42 / n));
    return clamp(base + shift, 0.5, 99.5).toFixed(2);
  };
  for (let i = 0; i <= n; i++) pts.push(`${stepAlong(i)}% ${jitter()}%`);
  for (let i = 1; i <= n; i++) pts.push(`${(100 - Number(jitter())).toFixed(2)}% ${stepAlong(i)}%`);
  for (let i = n - 1; i >= 0; i--) pts.push(`${stepAlong(i)}% ${(100 - Number(jitter())).toFixed(2)}%`);
  for (let i = n - 1; i >= 1; i--) pts.push(`${jitter()}% ${stepAlong(i)}%`);
  return `polygon(${pts.join(', ')})`;
}

/** Generate deterministic particles for rain, steam, or sunbeam dust motes. */
export function atmosphereParticles(kind, seed = 'plate', count = 28) {
  const mode = resolveAtmosphere(kind);
  if (mode === 'none') return [];
  const rnd = hashSeed(`${seed}:${mode}`);
  const out = [];
  for (let i = 0; i < count; i++) {
    out.push({
      x: rnd(),
      y: rnd(),
      speed: 0.45 + rnd() * 0.85,
      size: 0.5 + rnd() * 1.1,
      phase: rnd() * Math.PI * 2,
      alpha: 0.25 + rnd() * 0.55,
    });
  }
  return out;
}
