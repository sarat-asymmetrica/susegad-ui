// Live <sg-scene> -> THREE.CanvasTexture bridge for Susegad UI's spatial structures.
//
// Mounts offscreen (visually hidden, real-sized) <sg-scene> elements, exposes their
// underlying <canvas> as a THREE.CanvasTexture, and enforces strict economy:
//   - Only the focused spread runs (`play()`); folded spreads call `pause()` immediately.
//   - Texture uploads (`needsUpdate = true`) throttle cleanly (default 30 fps while active).
//   - Supports fallback posters / SVG scenes cleanly without crashing if a scene uses SVG.

const SCENE_BASE = '../scenes';

/** Ensure a named Susegad scene custom element module is imported. */
export async function loadSceneModule(name) {
  const safe = String(name ?? '').replace(/[^a-z0-9-]/gi, '');
  if (!safe) return null;
  try {
    await import(`${SCENE_BASE}/${safe}/index.js`);
    return safe;
  } catch {
    return null;
  }
}

/**
 * Manage a bank of live <sg-scene> textures for a 3D paper book/cabinet/scroll.
 */
export function createSceneBridge(THREE, host, { width = 900, height = 600, maxFps = 30 } = {}) {
  const bin = document.createElement('div');
  bin.setAttribute('aria-hidden', 'true');
  // Keep inside viewport at 1x1 near-zero opacity so <sg-scene>'s own IntersectionObserver sees it active.
  bin.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;overflow:hidden;pointer-events:none;opacity:0.001;z-index:-1;';
  (host.ownerDocument?.body ?? document.body).append(bin);

  const slots = new Map();
  const minInterval = 1000 / Math.max(1, maxFps);

  /** Create a pleasant parchment fallback canvas while a scene boots (no canvas text). */
  function makeFallbackCanvas(dark = false) {
    const cv = document.createElement('canvas');
    cv.width = width;
    cv.height = height;
    const g = cv.getContext('2d');
    g.fillStyle = dark ? '#181e30' : '#f4efe5';
    g.fillRect(0, 0, width, height);
    g.strokeStyle = dark ? 'rgba(235,229,214,0.18)' : 'rgba(29,39,66,0.16)';
    g.lineWidth = 2;
    g.strokeRect(24, 24, width - 48, height - 48);
    return cv;
  }

  /**
   * Register a spread backed by a live Susegad scene (e.g. `taverna`, `posta`, `khazan`, `mosaico`).
   * Returns `{ texture, setActive, setRegister, tick, destroy }`.
   */
  async function attach(id, { scene, register = 'warm', seed = 1, params = {}, dark = false } = {}) {
    const fallback = makeFallbackCanvas(dark);
    const tex = new THREE.Texture(fallback);
    tex.colorSpace = THREE.SRGBColorSpace ?? 'srgb';
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;

    const entry = { id, scene, el: null, canvas: null, tex, active: false, lastUpload: 0, ready: false };
    slots.set(id, entry);

    const loaded = await loadSceneModule(scene);
    if (!loaded) return entry;

    const wrap = document.createElement('div');
    wrap.style.cssText = `width:${width}px;height:${height}px;`;
    const el = document.createElement('sg-scene');
    el.setAttribute('name', loaded);
    el.setAttribute('register', register);
    el.setAttribute('seed', String(seed));
    for (const [k, v] of Object.entries(params)) el.setAttribute(k, String(v));
    el.style.cssText = `display:block;width:${width}px;height:${height}px;`;
    wrap.append(el);
    bin.append(wrap);
    entry.el = el;

    const bindCanvas = () => {
      const cv = el.shadowRoot?.querySelector('canvas');
      if (cv && cv.width > 0 && cv.height > 0) {
        entry.canvas = cv;
        tex.image = cv;
        tex.needsUpdate = true;
        entry.ready = true;
        if (!entry.active) el.pause?.();
      }
    };

    el.addEventListener('sg-ready', bindCanvas, { once: true });
    // Fallback check in case sg-ready already fired synchronously
    setTimeout(bindCanvas, 120);
    setTimeout(bindCanvas, 450);

    return entry;
  }

  function setActive(activeId) {
    for (const [id, entry] of slots) {
      const on = id === activeId;
      if (entry.active === on) continue;
      entry.active = on;
      if (entry.el) {
        if (on) entry.el.play?.();
        else entry.el.pause?.();
      }
    }
  }

  function tick(now = performance.now()) {
    for (const entry of slots.values()) {
      if (!entry.ready || !entry.canvas) continue;
      if (!entry.active && entry.lastUpload > 0) continue;
      if (now - entry.lastUpload < minInterval) continue;
      entry.lastUpload = now;
      entry.tex.needsUpdate = true;
    }
  }

  function destroy() {
    for (const entry of slots.values()) {
      entry.el?.pause?.();
      entry.tex.dispose();
    }
    slots.clear();
    bin.remove();
  }

  return { attach, setActive, tick, destroy, slots };
}
