// The page for the tiatr curtain captions. The pure part is in core.js; this file
// is the edge: the layers, the type tier, the clock, the keys.
//
// Round 2: the stage is no longer the kantar scene redrawn every frame. It is a stack of layers (see index.html):
// the stage (house, boards, the painted set) is painted once per size; the velvet is painted once and the curtain
// rises as a CSS translation of it, with the title card riding the same cloth; only a strip of hem is repainted
// while the cloth moves or settles; the lamps are two small layers. kantar-local.js and layers.js hold the painting.
//
// Sizing rule (also in core.js): cap height = viewing distance / 120, font = cap / 0.7, as a share of the
// screen's height. A 55 in 4K screen read from 4 m comes out at 75 CSS px on a 1080 px high screen; a laptop
// at arm's length at about 40. So the toggle changes the size by the distance, not by the window.

import { stackOf } from '../type/stacks.js';
import {
  FRAME, CLOTH, SIZING, W, H, makeTimeline, makeReducedTimeline, stateAt, nextCue, setFor, sizesFor, specsFor, hemOffset, swingDeg, motionOf, lampsMove, DEFAULT_SETS, airBillow, gatherDepth,
} from './core.js';
import { OPEN, paintStage, paintFront, paintStand } from './stage.js';
import { VELVET, FOOT, FAIR, sizeLayer, paintVelvet, paintGather, paintBillow, prepareHem, paintHem, makeLampSprites, buildLamps, setLamps } from './layers.js';

const $ = id => document.getElementById(id);
const q = new URLSearchParams(location.search);
const el = {
  screen: $('screen'), world: $('world'), stages: $('stages'), dim: $('dim'), gVelvet: $('g-velvet'), gWords: $('g-words'), velvet: $('velvet'), gather: $('gather'), billow: $('billow'), hem: $('hem'),
  foot: $('foot'), stand: $('stand'), front: $('front'), fair: $('fair'), words: $('words'), card: $('card'), tag: $('tag'), live: $('live'),
  controls: $('controls'), play: $('b-play'), next: $('b-next'), size: $('b-size'), reg: $('s-reg'), tagBtn: $('b-tag'),
};

const reducedMq = matchMedia('(prefers-reduced-motion: reduce)');
const ui = { sizing: SIZING[q.get('sizing')] ? q.get('sizing') : 'venue', register: ['quiet', 'warm', 'playful'].includes(q.get('register')) ? q.get('register') : 'warm', playing: !q.has('paused'), tag: q.get('tag') === '1' };

// ── the playlist ─────────────────────────────────────────────────────────────
const playlistUrl = new URL(q.get('playlist') || 'playlist.json', location.href);
const playlist = await (await fetch(playlistUrl)).json();
const captions = playlist.captions.filter(c => c && c.text);
// the backdrops the show may use (0 church square, 1 beach, 2 balcao): the playlist's list, else beach and balcao
// (?sets=0,1,2 overrides the playlist, for looking at the church)
const SETS = (q.has('sets') ? q.get('sets').split(',').map(Number) : Array.isArray(playlist.sets) ? playlist.sets : DEFAULT_SETS).filter((n, i, a) => Number.isInteger(n) && n >= 0 && n <= 2 && a.indexOf(n) === i);
if (!SETS.length) SETS.push(...DEFAULT_SETS);
let reduced = reducedMq.matches;
const motion = () => motionOf(ui.register);
const timelineFor = () => (reduced ? makeReducedTimeline(captions) : makeTimeline(captions, motion().timing));
let tl = timelineFor();
let t = Number(q.get('t')) || 0;

// ── the layers ───────────────────────────────────────────────────────────────
// Static things are painted once per size and then left alone. A moving curtain is two CSS translations of layers
// the browser already holds as textures, plus a strip of hem repainted while the cloth moves.
const pct = (v, of) => `${(v / of * 100).toFixed(4)}%`;
function box(node, x, y, w, h) { Object.assign(node.style, { left: pct(x, W), top: pct(y, H), width: pct(w, W), height: pct(h, H) }); }
const stageCanvases = new Map(); // backdrop index -> canvas
let px = 1, gen = 0, sprites = null, lamps = null, built = false, shownSet = -1, hemKey = null, lampKey = null;
let stagesReady = Promise.resolve();

async function build() {
  const my = ++gen;
  built = false;
  const cssPerUnit = el.screen.clientWidth / FRAME.w;
  px = Math.min(4, Math.max(0.5, cssPerUnit * (devicePixelRatio || 1)));
  const yieldMain = () => new Promise(r => setTimeout(r, 0));

  // the small layers first
  const FR = { x: OPEN.x0 - 4, y: OPEN.y0 - 6, w: OPEN.x1 - OPEN.x0 + 8, h: 130 }; // the pelmet and its shadow: a strip, not the whole frame
  const front = sizeLayer(el.front, FR.x, FR.y, FR.w, FR.h, px); paintFront(front); box(el.front, FR.x, FR.y, FR.w, FR.h);
  const stand = sizeLayer(el.stand, 420, 440, 420, 248, px); paintStand(stand); box(el.stand, 420, 440, 420, 248);
  const velvetH = VELVET.bodyBottom - VELVET.top, velvetW = VELVET.x1 - VELVET.x0 + 12;
  for (const [node, paint, opaque] of [[el.velvet, paintVelvet, true], [el.gather, paintGather], [el.billow, paintBillow]]) {
    paint(sizeLayer(node, VELVET.x0 - 6, VELVET.top, velvetW, velvetH, px, opaque), VELVET.top, VELVET.bodyBottom);
    box(node, VELVET.x0 - 6, VELVET.top, velvetW, velvetH);
  }
  const hemH = VELVET.stripBottom - VELVET.stripTop;
  prepareHem(px);
  sizeLayer(el.hem, VELVET.x0 - 10, VELVET.stripTop, VELVET.x1 - VELVET.x0 + 20, hemH, px);
  box(el.hem, VELVET.x0 - 10, VELVET.stripTop, VELVET.x1 - VELVET.x0 + 20, hemH);
  box(el.foot, FOOT.ox, FOOT.oy, FOOT.w, FOOT.h);
  box(el.fair, FAIR.ox, FAIR.oy, FAIR.w, FAIR.h);
  sprites = makeLampSprites(px);
  lamps = buildLamps(el.foot, el.fair, sprites, pct);
  hemKey = null; lampKey = null; // repaint the hem and set the lamps on the next frame
  built = true;

  // the stages: one canvas per backdrop in use, painted one slice at a time with a 1x1 read after each so the rasteriser
  // does its work inside the slice
  for (const c of stageCanvases.values()) c.remove();
  stageCanvases.clear();
  shownSet = -1;
  for (const idx of SETS) {
    await yieldMain();
    if (my !== gen) return;
    const c = document.createElement('canvas');
    c.className = 'layer'; c.hidden = true;
    const g = sizeLayer(c, FRAME.x, FRAME.y, FRAME.w, FRAME.h, px, true);
    box(c, FRAME.x, FRAME.y, FRAME.w, FRAME.h);
    paintStage(g, idx);
    g.getImageData(0, 0, 1, 1);
    el.stages.append(c);
    stageCanvases.set(idx, c);
    shownSet = -1;
  }
}

function showSet(idx) {
  if (idx === shownSet) return;
  const c = stageCanvases.get(idx) ?? stageCanvases.values().next().value;
  if (!c) return;
  for (const o of stageCanvases.values()) o.hidden = o !== c;
  shownSet = idx;
}

const smooth = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

function place(st) {
  const M = motion();
  const drop = st.curtain;
  // the cloth rides as one: the velvet, the hem and the card go up together, the hem first
  const shift = (drop - 1) * CLOTH.fullDrop;
  // whole device pixels, so the browser can blit the layers instead of resampling them every frame
  const dpr = devicePixelRatio || 1;
  const cssY = Math.round(shift * (el.screen.clientWidth / FRAME.w) * dpr) / dpr;
  const tr = `translate3d(0, ${cssY}px, 0)`;
  el.gVelvet.style.transform = tr;
  el.gWords.style.transform = tr;
  el.words.style.visibility = drop < 0.002 ? 'hidden' : '';
  // the lights come up on the stage behind the cloth as it rises; the stand shows once the hem has cleared the boards
  el.dim.style.opacity = (0.5 * smooth(0, 0.85, drop) * (1 - smooth(0.88, 0.985, drop))).toFixed(3); // none when the cloth is down: its shade would sit on the boards
  el.stand.style.opacity = smooth(0.985, 0.9, drop).toFixed(3);

  // the hem: repainted while the cloth moves or is settling, once when it rests
  const v = reduced ? 0 : (drop - stateAt(tl, t - 0.05, { dip: M.dip }).curtain) / 0.05;
  const age = reduced ? 99 : st.age;
  const settling = age >= 0 && age < M.settleTau * 5;
  const billow = reduced ? 0 : airBillow(M, drop, v);
  const gather = reduced ? 0 : gatherDepth(M, v);
  const sway = reduced ? 0 : (M.waveMove ? Math.min(1, Math.abs(v) * 1.2 + (settling ? Math.exp(-age / M.settleTau) : 0)) : 0);
  el.gather.style.opacity = gather.toFixed(3);
  el.billow.style.opacity = billow.toFixed(3);
  const key = drop <= 0.001 ? 'up' : (Math.abs(v) > 0.002 || settling) ? `m${t.toFixed(3)}` : 'rest';
  if (key !== hemKey && !window.__noHem) {
    hemKey = key;
    if (key !== 'up') {
      const rest = key === 'rest';
      paintHem(el.hem.getContext('2d'), x => VELVET.hemBase + hemOffset(M, x, { v: rest ? 0 : v, age: rest ? 99 : age, t, drop }), { billow: rest ? 0 : billow, gather: rest ? 0 : gather, sway: rest ? 0 : sway, t });
    }
  }
  // the card on its nail (playful)
  const deg = reduced ? 0 : swingDeg(M, age);
  el.words.style.transform = deg ? `rotate(${deg.toFixed(3)}deg)` : '';

  // the lamps: steady ones are set once, the others every frame (an opacity each: no painting)
  const moving = lampsMove(ui.register) && !reduced;
  // at thirty a second: the lamps move slower than that, and every change is a blend the compositor has to redo
  const lk = moving ? Math.floor(t * 30) : -1;
  if (lamps && lk !== lampKey) {
    lampKey = lk;
    setLamps(lamps, ui.register, moving ? t : 0, { foot: !(Math.abs(v) > 0.002) });
  }
}

// ── the words ────────────────────────────────────────────────────────────────
let type = null;
const family = stackOf(document.documentElement, 'display');
let laidFor = null; // the key of what is laid: caption index, sizing, screen height
let lastLaid = null;

async function loadType() {
  type = await import('../type/index.js');
  const all = captions.map(c => `${c.kicker ?? ''} ${c.text}`).join(' ');
  await type.fontReady(`400 40px ${family}`, all);
}

function unitsToPct(v, of) { return `${(v / of * 100).toFixed(4)}%`; }

/** Lay caption `i` on the cloth: the card sized to its lines, the lines inside it. */
function lay(i) {
  const cap = captions[i];
  const screenH = el.screen.clientHeight, screenW = el.screen.clientWidth;
  const scale = screenW / FRAME.w; // CSS px per sheet unit
  const key = `${i}|${ui.sizing}|${screenW}x${screenH}`;
  if (key === laidFor) return;
  laidFor = key;

  el.words.replaceChildren(el.card);
  el.card.replaceChildren();
  el.card.classList.remove('flat');
  const { specs, script, leading } = specsFor(cap);
  const { room } = CLOTH;
  const sizes = sizesFor(ui.sizing, screenH);
  const rect = type.rect(room.x, room.y, room.w, room.h, 0);
  const opts = { family, leading, gap: 0.45, top: room.y, bottom: room.y + room.h, scale, minWidth: 0 };
  let laid = type.setBlocks(specs, rect, { sizes, ...opts });
  // no widow: when the main line breaks, narrow the room to the narrowest width that keeps the same number of lines
  // (type.balance), centred, and lay again at the size that fitted. A little slack so the measure and the lay agree.
  if (laid && laid.lines.filter(l => l.block === specs.length - 1).length > 1) {
    const main = laid.blocks[specs.length - 1];
    const bal = type.balance(type.prepare(specs[specs.length - 1].text, `400 ${main.px}px ${family}`), room.w * scale);
    const w = Math.min(room.w, (bal.width / scale) * 1.03 + 2);
    const tight = type.setBlocks(specs, type.rect(room.x + (room.w - w) / 2, room.y, w, room.h, 0), { sizes: [laid.size], ...opts });
    if (tight) laid = tight;
  }
  const lang = cap.lang || 'en';

  if (laid) {
    // the blocks' elements carry the meaning (a heading, a paragraph); project() puts one span per line in each
    const blocks = laid.blocks.map((b, k) => {
      const node = document.createElement(specs[k].tag);
      node.dataset.role = specs[k].role;
      node.lang = specs[k].role === 'kicker' ? 'en' : lang;
      el.words.append(node);
      return { ...b, el: node, font: `400 ${b.px}px ${family}` };
    });
    type.project(laid.lines, blocks, { W, H });
    // the card hugs the lines, with air that grows with the size of the type
    const x0 = Math.min(...laid.lines.map(l => l.x)), x1 = Math.max(...laid.lines.map(l => l.x + l.w));
    const y0 = Math.min(...laid.lines.map(l => l.y)), y1 = Math.max(...laid.lines.map(l => l.y + l.h));
    const padX = (laid.size * 0.9) / scale, padY = (laid.size * 0.6) / scale;
    const bx = x0 - padX, by = y0 - padY, bw = x1 - x0 + padX * 2, bh = y1 - y0 + padY * 2;
    Object.assign(el.card.style, { left: unitsToPct(bx, W), top: unitsToPct(by, H), width: unitsToPct(bw, W), height: unitsToPct(bh, H) });
    swingOrigin(bx + bw / 2, by);
    lastLaid = { size: laid.size, lines: laid.lines.length, flat: false, script, box: { bx, by, bw, bh } };
  } else {
    // the flat answer: it did not fit the cloth at the floor size, so the card takes the room and the words wrap plainly
    const floor = sizes[sizes.length - 1];
    el.card.classList.add('flat');
    Object.assign(el.card.style, { left: unitsToPct(room.x, W), top: unitsToPct(room.y, H), width: unitsToPct(room.w, W), height: unitsToPct(room.h, H) });
    swingOrigin(room.x + room.w / 2, room.y);
    for (const s of specs) {
      const node = document.createElement(s.tag);
      node.textContent = s.text; node.lang = s.role === 'kicker' ? 'en' : lang;
      node.className = s.role === 'kicker' ? 'kicker' : '';
      node.style.cssText = `font:400 ${floor * s.ratio}px/${leading} ${family};margin:0`;
      el.card.append(node);
    }
    lastLaid = { size: floor, flat: true, script };
  }
}
/** The card hangs from its top edge: swing about the middle of it (in the units of the words box). */
function swingOrigin(x, y) { el.words.style.transformOrigin = `${unitsToPct(x, W)} ${unitsToPct(y, H)}`; }

let announced = -1;
function announce(st) {
  if (!st.landed || announced === st.shown) return;
  announced = st.shown;
  const c = captions[st.shown];
  el.live.lang = c.lang || 'en';
  el.live.textContent = [c.kicker, c.text].filter(Boolean).join('. ');
}

function tagFor(i) {
  const c = captions[i];
  el.tag.textContent = ['Sample copy', c.review].filter(Boolean).join('. ');
  el.tag.hidden = !ui.tag;
}

// ── the loop ─────────────────────────────────────────────────────────────────
let shownNow = -1;
function frame() {
  const st = stateAt(tl, t, { dip: reduced ? 0 : motion().dip });
  if (type && (st.shown !== shownNow || laidFor === null)) { shownNow = st.shown; lay(st.shown); tagFor(st.shown); }
  if (built) {
    showSet(setFor(captions, st, SETS));
    place(st);
  }
  announce(st);
  frame.st = st;
}

let last = performance.now();
function tick(now) {
  const dt = Math.min(0.25, (now - last) / 1000); last = now;
  if (ui.playing) t += dt;
  frame();
  requestAnimationFrame(tick);
}

// ── controls and keys ────────────────────────────────────────────────────────
const sync = () => {
  el.play.firstChild.textContent = ui.playing ? 'Pause ' : 'Play ';
  el.play.setAttribute('aria-pressed', String(!ui.playing));
  el.size.firstChild.textContent = `${SIZING[ui.sizing].label} `;
  el.tagBtn.setAttribute('aria-pressed', String(ui.tag));
  el.reg.value = ui.register;
  el.tag.hidden = !ui.tag;
};
const toggleControls = () => { el.controls.hidden = !el.controls.hidden; };
const doNext = () => { t = nextCue(tl, t); };
const doSize = () => { ui.sizing = ui.sizing === 'venue' ? 'laptop' : 'venue'; laidFor = null; sync(); };
// a register changes the curtain's timing: keep the same caption and the same place in its cycle
function doReg(v) {
  const st = stateAt(tl, t);
  const c = tl.cycles[st.index], base = t - st.t;
  const frac = st.phase === 'hold' ? 0 : st.u / ({ rise: c.rise, open: c.open, drop: c.drop }[st.phase] || 1);
  ui.register = v;
  tl = timelineFor();
  const n = tl.cycles[st.index];
  const len = { hold: 0, rise: n.rise, open: n.open, drop: n.drop }[st.phase];
  const offset = st.phase === 'hold' ? Math.min(st.u, n.dwell - 0.001) : { hold: 0, rise: n.dwell, open: n.dwell + n.rise, drop: n.dwell + n.rise + n.open }[st.phase] + frac * len;
  t = base + n.start + offset;
  hemKey = null; lampKey = null;
  sync();
}
const doPlay = () => { ui.playing = !ui.playing; last = performance.now(); sync(); };
const doTag = () => { ui.tag = !ui.tag; sync(); };

el.play.addEventListener('click', doPlay);
el.next.addEventListener('click', doNext);
el.size.addEventListener('click', doSize);
el.tagBtn.addEventListener('click', doTag);
el.reg.addEventListener('change', () => doReg(el.reg.value));
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  const onControl = e.target instanceof HTMLButtonElement || e.target instanceof HTMLSelectElement;
  if (k === 'c' || k === '?') toggleControls();
  else if (k === 'n' || k === 'arrowright') doNext();
  else if (k === 's') doSize();
  else if (k === 'r') doReg(['quiet', 'warm', 'playful'][(['quiet', 'warm', 'playful'].indexOf(ui.register) + 1) % 3]);
  else if (k === 'p') doTag();
  else if (k === 'f') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); }
  else if (k === ' ' && !onControl) { e.preventDefault(); doPlay(); }
});
reducedMq.addEventListener('change', () => { reduced = reducedMq.matches; tl = timelineFor(); t = 0; shownNow = -1; hemKey = null; lampKey = null; });
let resizeTimer = 0;
new ResizeObserver(() => {
  laidFor = null;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { if (Math.abs(px - Math.min(4, Math.max(0.5, el.screen.clientWidth / FRAME.w * (devicePixelRatio || 1)))) > 0.02) build(); }, 150);
}).observe(el.screen);
document.fonts?.addEventListener?.('loadingdone', () => { type?.forget?.(); laidFor = null; });

// a handle for screenshots and for the owner's console: window.__curtain.seek(12)
window.__curtain = {
  seek(s) { t = s; frame(); }, get t() { return t; }, get state() { return frame.st; }, get laid() { return lastLaid; },
  pause() { ui.playing = false; sync(); }, play() { ui.playing = true; sync(); }, captions, get timeline() { return tl; },
  setRegister(v) { doReg(v); }, frame, get px() { return px; }, sets: SETS,
  ready: false,
};

sync();
await loadType();
await build();
frame();
window.__curtain.ready = true;
window.__ready = true;
document.documentElement.dataset.ready = '';
requestAnimationFrame(now => { last = now; tick(now); });
