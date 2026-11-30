// Pataka: pure model (carriers via packages/bunting, palms via packages/palm, stateless in seed/time/register/params).

import { makeScene, makeRig, phaseOf, stillPhase, pennantFrame, bannerFrame, W, H } from '../../bunting/bunting.js';
import { fakeKit } from '../../bunting/kit.js';

export { W, H };
/** Sentinel time for reduced-motion/still frames (0 is live playlist start). */
export const STILL_TIME = -1;

/** The captions the scene carries when it is given none: placeholder copy, to be replaced by the page's own. */
export const DEFAULT_CAPTIONS = [
  'Welcome to the feast',
  'Mass at nine, music after',
  'Sorpotel and sannas under the almond tree',
  'Everyone is welcome',
];
/** Most captions on one string, and the most characters in one: the playlist is for a few short lines, not a page. */
export const MAX_CAPTIONS = 8, MAX_CHARS = 140;

/** Register presets: quiet (still), warm (wind + playlist), playful (full breeze + koel). */
export const LOOKS = {
  quiet: { wind: 0, flutter: 0.6, fps: 0, koel: false, pal: 3 },
  warm: { wind: 1, flutter: 1, fps: 7, koel: false, pal: 3 },
  playful: { wind: 1, flutter: 1.7, fps: 12, koel: true, pal: 3 },
};

/** The captions a `captions` param holds: split on `|`, trimmed, the empty ones dropped; the default list when nothing is left. */
export function captionsOf(raw) {
  const list = String(raw ?? '').split('|').map(s => s.trim().replace(/\s+/g, ' ').slice(0, MAX_CHARS)).filter(Boolean).slice(0, MAX_CAPTIONS);
  return (list.length ? list : DEFAULT_CAPTIONS).map((text, i) => ({ id: `c${i}`, text }));
}

// Text measuring kit; browser installs Pretext once fonts load, Node uses fakeKit.
let measure = fakeKit(), epoch = 0, floorPx = 0;
/** Install the measuring kit { oracle, fontOf(px), width(text, px) } and legibility floor `minPx`. */
export function setMeasure(kit, { minPx = floorPx } = {}) { measure = kit; floorPx = Math.max(0, Math.round(minPx)); epoch++; rigs.clear(); }
/** The floor a scene `cssWidth` px wide holds: 11 CSS px of type, in stage px (in steps of 2, so a resize does not relay on every pixel). */
export const LEGIBLE_CSS_PX = 11;
export const floorFor = cssWidth => (cssWidth > 0 ? Math.ceil((LEGIBLE_CSS_PX * W) / cssWidth / 2) * 2 : 0);
export const measureEpoch = () => epoch;

const rigs = new Map();
const scenes = new Map();
const keep = (map, key, make, cap) => {
  if (!map.has(key)) { if (map.size >= cap) map.delete(map.keys().next().value); map.set(key, make()); }
  return map.get(key);
};

/** The wind and the two palms (and the third, a witness), for a seed and a strength. */
export function sceneFor(seed, wind) {
  return keep(scenes, `${seed}|${wind}`, () => makeScene({ seed, wind }), 8);
}

/**
 * The rig for a set of captions: which carrier carries them ('auto' picks pennants when every caption is a short word or a
 * few short ones, and the banner otherwise), the playlist and the words laid in the carrier's own flat coordinates.
 */
export function rigFor(scene, captions, { carrier = 'auto', pace = 'read' } = {}) {
  const key = `${scene.seed}|${scene.wind}|${carrier}|${pace}|${epoch}|${floorPx}|${captions.map(c => c.text).join('\u0001')}`;
  return keep(rigs, key, () => {
    const o = { captions, measure, pace, minPx: floorPx };
    if (carrier === 'banner') return makeRig(scene, { mode: 'banner', ...o });
    const probe = makeRig(scene, { mode: 'pennant', ...o });
    // auto: pennants when every caption is a short word or a few short ones. forced: pennants unless a word fits no flag at a
    // size worth reading, and then the caption goes to the banner (`rig.fellBack`), never overflowing its flag
    const ok = carrier === 'auto' ? captions.every(c => probe.suits[c.id]) : captions.every(c => probe.fits[c.id]);
    if (ok) return probe;
    const rig = makeRig(scene, { mode: 'banner', ...o });
    if (carrier === 'pennants') rig.fellBack = 'pennants';
    return rig;
  }, 12);
}

/** Scene state at `time` (`settled` holds rest pose at caption `show`). */
export function model({ time = 0, seed = 1, register = 'warm', params = {} } = {}) {
  const look = LOOKS[register] || LOOKS.warm;
  const strength = params?.wind ?? 1;
  const captions = captionsOf(params?.captions), scene = sceneFor(seed, strength);
  const rig = rigFor(scene, captions, { carrier: params?.carrier ?? 'auto', pace: params?.pace ?? 'read' });
  const settled = look.wind === 0 || strength === 0 || time === STILL_TIME;
  const show = rig.plan.findIndex(e => e.cap === `c${Math.min(captions.length - 1, Math.max(0, params?.show ?? 0))}`);
  const phase = settled ? stillPhase(rig, Math.max(0, show)) : phaseOf(rig, time);
  return { seed, time: settled ? 0 : time, register, look, strength, params, captions, scene, rig, mode: rig.mode, fellBack: rig.fellBack ?? null, phase, settled, W, H };
}

/** Carrier frame from two palm poses (rest pose when settled; no koel unless `koel` is enabled). */
export function frameOf(data, poses, { koel = data.look.koel } = {}) {
  const { rig, scene, phase, settled, time } = data, still = settled;
  const ph = still || koel ? phase : { ...phase, koel: null };
  return rig.mode === 'pennant' ? pennantFrame(rig, scene, poses, time, { still, phase: ph }) : bannerFrame(rig, scene, poses, time, { still, phase: ph });
}

/** The caption on the cloth now, whole (not the beat of it): what the renderer announces, politely, when a new caption comes. */
export function readingNow(data) {
  const ph = data.rig.phrases[data.phase.index];
  return ph?.full ?? '';
}
