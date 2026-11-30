// Shared transparent Canvas2D atmosphere overlay for <sg-plate> (rain, steam, sunbeam).
// Zero canvas text; pauses off-screen and under prefers-reduced-motion.

import { atmosphereParticles } from '../plate.core.js';

const particleCount = kind => (kind === 'rain' ? 72 : kind === 'steam' ? 14 : 34);

function drawSunbeam(g, w, h, t, intensity, particles) {
  g.save();
  g.globalCompositeOperation = 'screen';

  const sway = Math.sin(t * 0.19) * w * 0.032;

  // Warm golden halation bloom near the top-left window source.
  const hx = w * 0.08 + sway * 0.35;
  const hy = -h * 0.04;
  const hr = Math.max(w, h) * 0.68;
  const halo = g.createRadialGradient(hx, hy, 0, hx, hy, hr);
  halo.addColorStop(0, `rgba(255, 245, 208, ${(0.28 * intensity).toFixed(3)})`);
  halo.addColorStop(0.32, `rgba(255, 226, 156, ${(0.14 * intensity).toFixed(3)})`);
  halo.addColorStop(0.68, `rgba(255, 208, 128, ${(0.045 * intensity).toFixed(3)})`);
  halo.addColorStop(1, 'rgba(255, 208, 128, 0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, w, h);

  // Three layered volumetric diagonal sun-shafts with slow breathing drift.
  const shafts = [
    { topA: 0.01, topB: 0.42, botA: 0.26, botB: 0.88, speed: 0.22, phase: 0.0, strength: 1.0 },
    { topA: 0.11, topB: 0.28, botA: 0.44, botB: 0.72, speed: 0.31, phase: 1.4, strength: 0.72 },
    { topA: -0.05, topB: 0.17, botA: 0.10, botB: 0.44, speed: 0.17, phase: 2.7, strength: 0.64 },
  ];

  for (const s of shafts) {
    const breath = 0.78 + 0.22 * Math.sin(t * s.speed + s.phase);
    const localDrift = sway * (0.75 + 0.25 * Math.cos(t * 0.16 + s.phase));
    const centerTop = (s.topA + s.topB) * 0.5;
    const centerBot = (s.botA + s.botB) * 0.5;
    const halfTop = (s.topB - s.topA) * 0.5;
    const halfBot = (s.botB - s.botA) * 0.5;

    // Nested penumbra -> mid -> core passes feather lateral beam edges naturally.
    const passes = [
      { spread: 1.24, alpha: 0.075 },
      { spread: 0.88, alpha: 0.105 },
      { spread: 0.52, alpha: 0.115 },
    ];

    for (const pass of passes) {
      const a = pass.alpha * s.strength * breath * intensity;
      const grad = g.createLinearGradient(
        w * centerTop + localDrift,
        0,
        w * centerBot + localDrift * 1.25,
        h * 0.96
      );
      grad.addColorStop(0, `rgba(255, 240, 194, ${a.toFixed(3)})`);
      grad.addColorStop(0.42, `rgba(255, 224, 156, ${(a * 0.54).toFixed(3)})`);
      grad.addColorStop(0.82, `rgba(255, 212, 134, ${(a * 0.16).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 210, 130, 0)');

      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(w * (centerTop - halfTop * pass.spread) + localDrift, 0);
      g.lineTo(w * (centerTop + halfTop * pass.spread) + localDrift, 0);
      g.lineTo(w * (centerBot + halfBot * pass.spread) + localDrift * 1.3, h);
      g.lineTo(w * (centerBot - halfBot * pass.spread) + localDrift * 1.3, h);
      g.closePath();
      g.fill();
    }
  }

  // Multi-depth bokeh dust motes sparkling gently as they cross the sun-shafts.
  const scale = Math.min(w, h) / 480;
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const depth = (i % 3) / 2; // 0 = far, 0.5 = mid, 1 = near bokeh
    const pxNorm = (p.x + t * (0.008 + depth * 0.011) * p.speed + Math.sin(t * 0.45 + p.phase) * 0.016) % 1;
    const pyNorm = (p.y + t * (0.004 + depth * 0.006) * p.speed + Math.cos(t * 0.38 + p.phase) * 0.01) % 1;
    const px = (pxNorm < 0 ? pxNorm + 1 : pxNorm) * w;
    const py = (pyNorm < 0 ? pyNorm + 1 : pyNorm) * h;

    // Brighten motes passing inside the diagonal light corridor.
    const beamCenter = (0.21 + pyNorm * 0.36) * w + sway;
    const dist = Math.abs(px - beamCenter) / (w * 0.34);
    const inBeam = Math.max(0.18, 1 - dist * dist * 0.82);
    const sparkle = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * (1.1 + depth * 0.7) + p.phase), 1.6);
    const alpha = p.alpha * inBeam * sparkle * (0.48 + depth * 0.24) * intensity;

    if (depth > 0.7) {
      const r = Math.max(3.2, (3.6 + p.size * 3.8) * scale);
      const mg = g.createRadialGradient(px, py, 0, px, py, r);
      mg.addColorStop(0, `rgba(255, 250, 228, ${(alpha * 0.72).toFixed(3)})`);
      mg.addColorStop(0.45, `rgba(255, 236, 184, ${(alpha * 0.32).toFixed(3)})`);
      mg.addColorStop(1, 'rgba(255, 230, 170, 0)');
      g.fillStyle = mg;
      g.beginPath();
      g.arc(px, py, r, 0, Math.PI * 2);
      g.fill();
    } else {
      const r = Math.max(1.1, (0.9 + depth * 0.9 + p.size * 0.9) * scale);
      g.fillStyle = `rgba(255, 246, 214, ${(alpha * 0.82).toFixed(3)})`;
      g.beginPath();
      g.arc(px, py, r, 0, Math.PI * 2);
      g.fill();
    }
  }

  g.restore();
}

function drawRain(g, w, h, t, intensity, particles) {
  g.save();
  g.lineCap = 'round';
  const slant = 0.22 + Math.sin(t * 0.34) * 0.025;
  const scaleW = w / 680;
  const scaleH = h / 460;

  // Three-depth parallax monsoon rain streaks.
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const tier = i % 10;
    const depth = tier < 4 ? 0 : tier < 8 ? 1 : 2; // 0 = far mist, 1 = mid silver, 2 = near specular

    const speedMult = depth === 0 ? 0.52 : depth === 1 ? 0.92 : 1.38;
    const dropT = (p.y + t * 0.62 * p.speed * speedMult) % 1;
    const x = ((p.x - dropT * slant * 0.72 + 1) % 1) * w;
    const y = dropT * (h + 40) - 20;

    const len = (depth === 0 ? 14 + p.size * 10 : depth === 1 ? 24 + p.size * 16 : 36 + p.size * 22) * scaleH;
    const dx = -len * slant;
    const dy = len;

    if (depth === 0) {
      g.strokeStyle = `rgba(206, 224, 246, ${(p.alpha * 0.24 * intensity).toFixed(3)})`;
      g.lineWidth = Math.max(0.7, 0.65 * scaleW);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + dx, y + dy);
      g.stroke();
    } else if (depth === 1) {
      const sg = g.createLinearGradient(x, y, x + dx, y + dy);
      const a = p.alpha * 0.44 * intensity;
      sg.addColorStop(0, 'rgba(220, 234, 252, 0)');
      sg.addColorStop(0.65, `rgba(224, 238, 255, ${(a * 0.65).toFixed(3)})`);
      sg.addColorStop(1, `rgba(238, 246, 255, ${a.toFixed(3)})`);
      g.strokeStyle = sg;
      g.lineWidth = Math.max(0.95, (0.9 + p.size * 0.45) * scaleW);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + dx, y + dy);
      g.stroke();
    } else {
      // Foreground elongated droplet with bright leading specular tip.
      const sg = g.createLinearGradient(x, y, x + dx, y + dy);
      const a = p.alpha * 0.62 * intensity;
      sg.addColorStop(0, 'rgba(230, 242, 255, 0)');
      sg.addColorStop(0.55, `rgba(232, 244, 255, ${(a * 0.48).toFixed(3)})`);
      sg.addColorStop(0.92, `rgba(248, 252, 255, ${a.toFixed(3)})`);
      sg.addColorStop(1, `rgba(255, 255, 255, ${(a * 0.9).toFixed(3)})`);
      g.strokeStyle = sg;
      g.lineWidth = Math.max(1.3, (1.25 + p.size * 0.65) * scaleW);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + dx, y + dy);
      g.stroke();

      // Subtle specular glint at the droplet head.
      g.fillStyle = `rgba(255, 255, 255, ${(a * 0.72).toFixed(3)})`;
      g.beginPath();
      g.arc(x + dx, y + dy, Math.max(1.1, 1.3 * scaleW), 0, Math.PI * 2);
      g.fill();
    }
  }

  // Soft luminous splash-mist haze near the bottom edge of the plate.
  const mistTop = h * 0.72;
  const mist = g.createLinearGradient(0, mistTop, 0, h);
  mist.addColorStop(0, 'rgba(214, 228, 246, 0)');
  mist.addColorStop(0.55, `rgba(220, 234, 250, ${(0.095 * intensity).toFixed(3)})`);
  mist.addColorStop(1, `rgba(232, 244, 255, ${(0.21 * intensity).toFixed(3)})`);
  g.fillStyle = mist;
  g.fillRect(0, mistTop, w, h - mistTop);

  // Gentle luminous surface splash arcs along the bottom border.
  for (let i = 0; i < 12; i++) {
    const p = particles[i * 3];
    if (!p) continue;
    const life = (t * (0.9 + p.speed * 0.4) + p.phase) % 1;
    if (life > 0.55) continue;
    const u = life / 0.55;
    const sx = p.x * w;
    const sy = h * (0.955 + (p.y - 0.5) * 0.04);
    const rx = (4 + u * 11) * scaleW;
    const sa = (1 - u) * 0.28 * intensity;
    g.strokeStyle = `rgba(240, 248, 255, ${sa.toFixed(3)})`;
    g.lineWidth = Math.max(0.8, 0.95 * scaleW);
    g.beginPath();
    g.ellipse(sx, sy, rx, rx * 0.34, 0, Math.PI, Math.PI * 2);
    g.stroke();
  }

  g.restore();
}

function drawSteam(g, w, h, t, intensity, particles) {
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const scale = Math.min(w, h) / 480;

  // Broad warm rising vapour wash anchored at the lower sill (linear gradient, no circles).
  const baseHaze = g.createLinearGradient(0, h * 0.64, 0, h);
  baseHaze.addColorStop(0, 'rgba(255, 249, 238, 0)');
  baseHaze.addColorStop(0.62, `rgba(255, 248, 236, ${(0.075 * intensity).toFixed(3)})`);
  baseHaze.addColorStop(1, `rgba(255, 246, 232, ${(0.145 * intensity).toFixed(3)})`);
  g.fillStyle = baseHaze;
  g.fillRect(0, h * 0.64, w, h * 0.36);

  // Organic laminar-to-turbulent rising steam ribbons via smooth Bezier curves.
  const STEPS = 7;
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const cycle = (t * 0.085 * p.speed + p.y) % 1;
    const envelope = Math.pow(Math.sin(cycle * Math.PI), 1.1);
    const alpha = envelope * (0.42 + p.alpha * 0.56) * intensity;
    if (alpha < 0.01) continue;

    const xCenter = w * (0.16 + p.x * 0.68);
    const yStart = h * (0.98 - cycle * 0.14);
    const reach = h * (0.50 + p.size * 0.19);

    const pts = [];
    for (let k = 0; k < STEPS; k++) {
      const s = k / (STEPS - 1);
      const y = yStart - s * reach;
      // Tight laminar sway at the root expanding into curling sinusoidal turbulence aloft.
      const amp = w * (0.007 + 0.048 * Math.pow(s, 1.48)) * (0.68 + p.size * 0.34);
      const wave1 = Math.sin(s * 6.2 - t * 1.45 * p.speed + p.phase);
      const wave2 = Math.sin(s * 11.1 - t * 2.18 * p.speed + p.phase * 1.63);
      const drift = Math.sin(t * 0.32 + p.phase) * w * 0.022 * s;
      const x = xCenter + (wave1 * 0.68 + wave2 * 0.32) * amp + drift;
      pts.push([x, y]);
    }

    const tracePath = () => {
      g.beginPath();
      g.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length - 1; k++) {
        const mx = (pts[k][0] + pts[k + 1][0]) * 0.5;
        const my = (pts[k][1] + pts[k + 1][1]) * 0.5;
        g.quadraticCurveTo(pts[k][0], pts[k][1], mx, my);
      }
      const last = pts[pts.length - 1];
      g.lineTo(last[0], last[1]);
    };

    const ribbonGrad = (a) => {
      const rg = g.createLinearGradient(xCenter, yStart, xCenter, yStart - reach);
      rg.addColorStop(0, 'rgba(255, 250, 240, 0)');
      rg.addColorStop(0.18, `rgba(255, 250, 240, ${(a * 0.85).toFixed(3)})`);
      rg.addColorStop(0.58, `rgba(255, 249, 238, ${a.toFixed(3)})`);
      rg.addColorStop(1, 'rgba(255, 249, 238, 0)');
      return rg;
    };

    const passes = [
      { width: (12 + p.size * 9.0) * scale, weight: 0.18 },
      { width: (5.2 + p.size * 4.2) * scale, weight: 0.28 },
      { width: (1.7 + p.size * 1.3) * scale, weight: 0.36 },
    ];

    for (const pass of passes) {
      g.strokeStyle = ribbonGrad(Math.min(0.68, alpha * pass.weight));
      g.lineWidth = Math.max(1.1, pass.width);
      tracePath();
      g.stroke();
    }
  }

  g.restore();
}

export function mountAtmosphere(host, ctx, { intensity = 1 } = {}) {
  let state = host.state();
  if (ctx.motion === 'still' || state.atmosphere === 'none' || !state.frameEl) {
    return { update(s) { state = s; }, restyle() {}, destroy() {} };
  }

  const cv = document.createElement('canvas');
  cv.className = 'sg-plate-atmo';
  cv.setAttribute('aria-hidden', 'true');
  state.frameEl.append(cv);
  const g = cv.getContext('2d');

  let particles = atmosphereParticles(state.atmosphere, state.seed, particleCount(state.atmosphere));
  let alive = true;
  let visible = true;
  let raf = 0;

  const resize = () => {
    const r = state.frameEl.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(120, Math.round(r.width * dpr));
    const h = Math.max(80, Math.round(r.height * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  };
  const ro = new ResizeObserver(resize);
  ro.observe(state.frameEl);
  resize();

  const draw = now => {
    raf = 0;
    if (!alive || !visible || !g) return;
    const t = now * 0.001;
    const w = cv.width, h = cv.height;
    g.clearRect(0, 0, w, h);

    if (state.atmosphere === 'sunbeam') drawSunbeam(g, w, h, t, intensity, particles);
    else if (state.atmosphere === 'rain') drawRain(g, w, h, t, intensity, particles);
    else if (state.atmosphere === 'steam') drawSteam(g, w, h, t, intensity, particles);

    if (state.atmosphere !== 'none') raf = requestAnimationFrame(draw);
  };

  const io = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver(es => {
      visible = es.some(e => e.isIntersecting);
      if (visible && !raf && alive && state.atmosphere !== 'none') raf = requestAnimationFrame(draw);
    }, { threshold: 0.05 })
    : null;
  io?.observe(state.frameEl);

  raf = requestAnimationFrame(draw);

  return {
    update(s) {
      const changed = s.atmosphere !== state.atmosphere || s.seed !== state.seed;
      state = s;
      if (changed) {
        particles = atmosphereParticles(state.atmosphere, state.seed, particleCount(state.atmosphere));
        if (state.atmosphere === 'none' && g) {
          g.clearRect(0, 0, cv.width, cv.height);
        } else if (visible && !raf && alive) {
          raf = requestAnimationFrame(draw);
        }
      }
    },
    restyle() {},
    destroy() {
      alive = false;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io?.disconnect();
      cv.remove();
    },
  };
}
