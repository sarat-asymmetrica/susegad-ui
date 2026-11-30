import test from 'node:test';
import assert from 'node:assert/strict';
import { countWords, dwellFor, makeTimeline, makeReducedTimeline, stateAt, nextCue, fontPx, sizesFor, SIZING, FRAME, clothAt, hemY, CLOTH, scriptOf, setFor } from './core.js';
import { W, H } from './core.js';

const caps = [
  { text: 'Welcome' },
  { kicker: 'Next on stage', text: 'A session title that runs to a good many words for the dwell' },
  { text: 'सगळ्यांक येवकार', set: 2 },
];

test('dwell: a second a word plus three, never under six', () => {
  assert.equal(dwellFor({ text: 'Welcome' }), 6);
  assert.equal(countWords('  a  b\tc '), 3);
  assert.equal(dwellFor(caps[1]), 3 + 3 + 13);
  assert.equal(dwellFor({ text: 'x', dwell: 2 }), 6); // an override cannot go under the minimum
  assert.equal(dwellFor({ text: 'x', dwell: 11 }), 11);
});

test('the words change only while the curtain is up; the set only while it is down', () => {
  const tl = makeTimeline(caps);
  let prev = stateAt(tl, 0), swaps = 0, sets = 0;
  for (let t = 0.02; t < tl.period * 2; t += 0.02) {
    const s = stateAt(tl, t);
    if (s.shown !== prev.shown) { swaps++; assert.ok(prev.curtain < 1e-3 && s.curtain === 0); }
    if (setFor(caps, s) !== setFor(caps, prev)) { sets++; assert.ok(prev.curtain > 0.999 && s.curtain > 0.999, `set changed at ${t} with curtain ${s.curtain}`); }
    prev = s;
  }
  assert.equal(swaps, caps.length * 2);
  assert.ok(sets >= 2);
});

test('the curtain never moves faster than a 1.8 s drop and never jumps', () => {
  const tl = makeTimeline(caps);
  let prev = stateAt(tl, 0).curtain, worst = 0;
  for (let t = 0.01; t < tl.period; t += 0.01) { const c = stateAt(tl, t).curtain; worst = Math.max(worst, Math.abs(c - prev)); prev = c; }
  assert.ok(worst < 0.02, `max step per 10 ms was ${worst}`); // 1.5 / 1.8 s peak speed is about 0.0083 per 10 ms; 0.02 leaves room
});

test('every hold is at least six seconds and starts with the curtain down', () => {
  const tl = makeTimeline(caps);
  for (const c of tl.cycles) {
    assert.ok(c.dwell >= 6);
    const s = stateAt(tl, c.start + 0.001);
    assert.equal(s.phase, 'hold'); assert.equal(s.curtain, 1); assert.equal(s.shown, c.i);
  }
});

test('the timeline wraps', () => {
  const tl = makeTimeline(caps);
  const a = stateAt(tl, 3.3), b = stateAt(tl, 3.3 + tl.period * 5);
  assert.deepEqual([a.index, a.shown, a.phase, a.curtain], [b.index, b.shown, b.phase, b.curtain]);
});

test('reduced: no motion, curtain down always, captions follow their dwell', () => {
  const tl = makeReducedTimeline(caps);
  for (let t = 0; t < tl.period; t += 0.25) { const s = stateAt(tl, t); assert.equal(s.curtain, 1); assert.equal(s.phase, 'hold'); }
  assert.equal(stateAt(tl, 5.9).shown, 0);
  assert.equal(stateAt(tl, 6.1).shown, 1);
});

test('next: from a hold, to the end of the dwell (curtain does the cut); otherwise to the next hold', () => {
  const tl = makeTimeline(caps);
  assert.equal(nextCue(tl, 1), tl.cycles[0].dwell);
  const mid = tl.cycles[0].start + tl.cycles[0].dwell + 3;
  assert.equal(nextCue(tl, mid), tl.cycles[1].start);
  const last = tl.cycles[2];
  assert.equal(nextCue(tl, last.start + last.dwell + 1), tl.period);
  assert.equal(stateAt(tl, nextCue(tl, last.start + last.dwell + 1)).shown, 0);
});

test('sizing: 75 css px for a 55 in screen at 4 m on 1080, about 40 for a laptop', () => {
  assert.ok(Math.abs(fontPx(SIZING.venue, 1080) - 75) < 1.5, String(fontPx(SIZING.venue, 1080)));
  assert.ok(Math.abs(fontPx(SIZING.laptop, 1080) - 40) < 1.5);
  const s = sizesFor('venue', 1080);
  assert.ok(s[0] > s[s.length - 1]); assert.ok(s[s.length - 1] >= 0.54 * s[0]);
  assert.deepEqual([...s].sort((a, b) => b - a), s);
});

test('the frame is 16:9, inside the sheet, and the cloth room sits under the pelmet', () => {
  assert.ok(Math.abs(FRAME.w / FRAME.h - 16 / 9) < 1e-9);
  assert.ok(FRAME.x >= 0 && FRAME.y >= 0 && FRAME.x + FRAME.w <= W && FRAME.y + FRAME.h <= H);
  assert.ok(CLOTH.room.y >= CLOTH.top + 48 + CLOTH.fade * 0.5);
  assert.ok(CLOTH.room.y + CLOTH.room.h < hemY(1) - 10);
  assert.equal(clothAt(1).shift, 0);
  assert.equal(clothAt(0).shift, -CLOTH.fullDrop);
});

test('scripts', () => { assert.equal(scriptOf('सगळ्यांक'), 'deva'); assert.equal(scriptOf('Welcome'), 'latn'); });

import { footLevel, fairyLevel, hemOffset, motionOf, lampsMove, swingDeg, MOTION, settleWave, airBillow, gatherDepth } from './core.js';

// WCAG 2.3.1: no more than three flashes in a second. Count how often a lamp's level crosses its own mean in a second.
const crossings = (f, t0 = 0, secs = 20) => {
  const xs = []; for (let t = t0; t < t0 + secs; t += 1 / 60) xs.push(f(t));
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  let n = 0; for (let i = 1; i < xs.length; i++) if ((xs[i - 1] - mean) * (xs[i] - mean) < 0) n++;
  return n / secs;
};
const swing = xs => Math.max(...xs) - Math.min(...xs);

test('lamps: every register stays in a calm band and crosses its mean under 3 times a second', () => {
  for (const r of ['quiet', 'warm', 'playful']) {
    for (let k = 0; k < 11; k++) {
      const f = t => footLevel(r, k, t);
      const xs = Array.from({ length: 1200 }, (_, i) => f(i / 60));
      assert.ok(swing(xs) <= 0.21, `${r} footlight ${k} swings ${swing(xs).toFixed(3)}`);
      assert.ok(crossings(f) < 3, `${r} footlight ${k}`);
    }
    for (let k = 0; k < 60; k += 7) {
      assert.ok(crossings(t => fairyLevel(r, k, t)) < 3, `${r} fairy ${k}`);
    }
  }
});

test('lamps: red control, a 6 Hz strobe would fail the same crossing count', () => {
  assert.ok(crossings(t => 0.5 + 0.1 * Math.sin(t * 2 * Math.PI * 6)) >= 3);
});

test('lamps: quiet is steady and does not animate', () => {
  assert.equal(lampsMove('quiet'), false);
  assert.equal(footLevel('quiet', 3, 0), footLevel('quiet', 3, 99));
  assert.equal(fairyLevel('quiet', 3, 0), fairyLevel('quiet', 3, 99));
});

test('hem: flat at rest, lifted in the middle while the cloth rises, settling to nothing', () => {
  const m = motionOf('warm');
  assert.ok(Math.abs(hemOffset(m, 300, { v: 0, age: 99, t: 3 })) < 1e-6);
  const rising = hemOffset(m, 600, { v: -0.4, age: -1, t: 0 });
  const ends = hemOffset(m, 150, { v: -0.4, age: -1, t: 0 });
  assert.ok(rising < ends, 'the middle lifts more than the ends');
  assert.ok(Math.abs(hemOffset(m, 400, { v: 0, age: 0.5, t: 1 })) > Math.abs(hemOffset(m, 400, { v: 0, age: 6, t: 1 })));
});

test('motion: the quiet register has no swing and no wave; playful has the most', () => {
  assert.equal(MOTION.quiet.swing, 0);
  assert.equal(MOTION.quiet.waveMove, 0);
  assert.ok(MOTION.playful.settleAmp > MOTION.warm.settleAmp && MOTION.warm.settleAmp > MOTION.quiet.settleAmp);
  assert.equal(swingDeg(MOTION.warm, 1), 0);
  assert.ok(Math.abs(swingDeg(MOTION.playful, 0.4)) > 0);
});

test('airBillow: peaks during rapid drop near landing and returns to 0 in hold and quiet', () => {
  const warm = motionOf('warm');
  assert.equal(airBillow(motionOf('quiet'), 0.8, 0.7), 0);
  assert.equal(airBillow(warm, 1, 0), 0);
  assert.equal(airBillow(warm, 0.7, -0.5), 0);
  const early = airBillow(warm, 0.2, 0.6);
  const near = airBillow(warm, 0.78, 0.65);
  assert.ok(near > early && near > 0.3, `expected near-landing billow (${near}) > early (${early})`);
  assert.ok(motionOf('playful').billow > warm.billow);
});

test('settleWave: excites after landing, oscillates across u, and decays monotonically over tau', () => {
  assert.equal(settleWave(0.5, 0, 4, 1.1), 0);
  assert.equal(settleWave(0.5, -0.2, 4, 1.1), 0);
  const us = Array.from({ length: 21 }, (_, i) => i / 20);
  const early = us.map(u => settleWave(u, 0.12, 4, 1.1));
  assert.ok(Math.max(...early) > 1.5 && Math.min(...early) < -1.5, 'oscillates positively and negatively across u');
  const peakAt = age => Math.max(...us.map(u => Math.abs(settleWave(u, age, 4, 1.1))));
  const p1 = peakAt(0.12), p2 = peakAt(0.12 + 1.1), p3 = peakAt(0.12 + 2.2);
  assert.ok(p1 > p2 && p2 > p3 && peakAt(10) < 0.01, `expected monotonic decay: ${p1}, ${p2}, ${p3}`);
});

test('gatherDepth: responds to hoist velocity during rise, zero in quiet and at rest', () => {
  const warm = motionOf('warm');
  assert.equal(gatherDepth(motionOf('quiet'), -0.6), 0);
  assert.equal(gatherDepth(warm, 0), 0);
  assert.equal(gatherDepth(warm, 0.5), 0);
  const slow = gatherDepth(warm, -0.2);
  const fast = gatherDepth(warm, -0.65);
  assert.ok(fast > slow && slow > 0, `expected fast (${fast}) > slow (${slow}) > 0`);
  assert.equal(gatherDepth(warm, 0), 0);
});
