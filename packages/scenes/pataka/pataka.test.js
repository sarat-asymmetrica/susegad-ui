import { test } from 'node:test';
import assert from 'node:assert/strict';
import { model, frameOf, setMeasure, floorFor, captionsOf, rigFor, sceneFor, readingNow, LOOKS, DEFAULT_CAPTIONS, MAX_CAPTIONS, MAX_CHARS, W, H, STILL_TIME } from './model.js';
import { poseOf, printAlpha } from '../../bunting/bunting.js';
import { meta } from './meta.js';
import { fakeKit } from '../../bunting/kit.js';

const posesOf = (d, t) => [poseOf(d.scene, 0, t), poseOf(d.scene, 1, t)];

test('captions: split on |, trimmed, capped; the placeholder list when none are given', () => {
  assert.deepEqual(captionsOf(' One |  two   words |\n|').map(c => c.text), ['One', 'two words']);
  assert.deepEqual(captionsOf('').map(c => c.text), DEFAULT_CAPTIONS);
  assert.deepEqual(captionsOf(undefined).map(c => c.text), DEFAULT_CAPTIONS);
  assert.equal(captionsOf(Array.from({ length: 20 }, (_, i) => `c${i}`).join('|')).length, MAX_CAPTIONS);
  assert.equal(captionsOf('x'.repeat(500))[0].text.length, MAX_CHARS);
});

test('carrier: auto sends short words to pennants and a sentence to the banner; the param can force either', () => {
  const sc = sceneFor(7, 1), caps = s => captionsOf(s);
  assert.equal(rigFor(sc, caps('Welcome|Come in')).mode, 'pennant');
  assert.equal(rigFor(sc, caps('Welcome to the Goa AI Tech Conclave. Sit down, take a cold drink, and let the morning begin slowly.')).mode, 'banner');
  assert.equal(rigFor(sc, caps('Welcome'), { carrier: 'banner' }).mode, 'banner');
  assert.equal(rigFor(sc, caps('Come in, sit down, a cold drink and a plate'), { carrier: 'pennants' }).mode, 'pennant');
  assert.equal(rigFor(sc, caps('Welcome|Come in')), rigFor(sc, caps('Welcome|Come in')), 'rigs are kept per captions');
});

test('model: quiet and wind 0 are settled at the first caption; warm and playful follow the playlist', () => {
  const q = model({ time: 30, seed: 7, register: 'quiet' });
  assert.equal(q.settled, true);
  assert.equal(q.time, 0);
  assert.equal(q.phase.phase, 'hold');
  assert.equal(model({ time: 30, seed: 7, register: 'playful', params: { wind: 0 } }).settled, true);
  for (const reg of ['warm', 'playful']) {
    const m = model({ time: 30, seed: 7, register: reg });
    assert.equal(m.settled, false);
    assert.equal(m.time, 30);
    assert.ok(['enter', 'hold', 'leave', 'gap'].includes(m.phase.phase));
  }
  assert.deepEqual(model({ register: 'loud' }).look, LOOKS.warm);
});

test('model: show picks the caption the still holds', () => {
  const caps = 'First|Second|Third';
  for (const show of [0, 1, 2]) {
    const m = model({ register: 'quiet', params: { captions: caps, show, carrier: 'banner' } });
    assert.equal(readingNow(m), ['First', 'Second', 'Third'][show]);
  }
  assert.equal(readingNow(model({ register: 'quiet', params: { captions: caps, show: 9, carrier: 'banner' } })), 'Third', 'clamped to the last');
});

test('the still is the rest frame: the banner hangs flat and printed as laid, the pennants hang in a row', () => {
  const d = model({ register: 'quiet', params: { carrier: 'banner' } }), fr = frameOf(d, posesOf(d, 0));
  assert.equal(fr.mode, 'banner');
  assert.equal(fr.c, 1, 'let down all the way');
  assert.equal(fr.koel, null);
  const p = model({ register: 'quiet', params: { captions: 'Welcome|Come in' } }), pf = frameOf(p, posesOf(p, 0));
  assert.equal(pf.mode, 'pennant');
  assert.equal(pf.pennants.length, 7);
  assert.ok(pf.pennants.some(x => x.token), 'a word on a pennant');
});

test('deterministic for a seed, register and time; another seed is another wind', () => {
  const a = model({ time: 41.5, seed: 3, register: 'playful' }), b = model({ time: 41.5, seed: 3, register: 'playful' });
  assert.deepEqual(Array.from(frameOf(a, posesOf(a, 41.5)).mesh?.Z ?? frameOf(a, posesOf(a, 41.5)).cord.flat()), Array.from(frameOf(b, posesOf(b, 41.5)).mesh?.Z ?? frameOf(b, posesOf(b, 41.5)).cord.flat()));
  const c = model({ time: 41.5, seed: 4, register: 'playful', params: { carrier: 'banner' } }), e = model({ time: 41.5, seed: 3, register: 'playful', params: { carrier: 'banner' } });
  assert.notDeepEqual(Array.from(frameOf(c, posesOf(c, 41.5)).mesh.Z), Array.from(frameOf(e, posesOf(e, 41.5)).mesh.Z));
});

test('the wind is the engine\'s: the sea spectrum with the gust cap on, shared by the palms and the cloth', () => {
  const sc = sceneFor(7, 1);
  assert.equal(sc.field.beta, 5 / 3);
  assert.ok(sc.field.cap && sc.field.cap.max > sc.field.cap.knee);
});

test('the koel visits only in playful, whatever the playlist says', () => {
  let seen = { playful: 0, warm: 0 };
  for (const reg of ['playful', 'warm']) {
    const m0 = model({ time: 0, seed: 7, register: reg, params: { carrier: 'pennants', captions: 'Welcome|Come in|Sit down|Cold drink', pace: 'read' } });
    for (let t = 0; t < 160; t += 0.5) {
      const m = model({ time: t, seed: 7, register: reg, params: { carrier: 'pennants', captions: 'Welcome|Come in|Sit down|Cold drink', pace: 'read' } });
      if (frameOf(m, posesOf(m, t)).koel) seen[reg]++;
    }
    void m0;
  }
  assert.equal(seen.warm, 0);
  assert.ok(seen.playful > 0, 'playful has at least one koel moment in 160 s');
});

test('meta: the size and the still time match the model', () => {
  assert.equal(meta.W, W); assert.equal(meta.H, H);
  assert.equal(meta.stillTime, STILL_TIME);
  assert.equal(model({ time: STILL_TIME, seed: 1, register: 'quiet' }).time, 0);
});

test('the still (reduced motion, pause, poster, Save-Data) is the rest pose with the first caption printed, in every register', () => {
  const stillOf = (reg, params) => { const d = model({ time: STILL_TIME, seed: 1, register: reg, params }); return { d, fr: frameOf(d, posesOf(d, 0)) }; };
  for (const reg of ['quiet', 'warm', 'playful']) {
    const { d, fr } = stillOf(reg, { carrier: 'banner' });
    assert.equal(d.settled, true, `${reg}: held`);
    assert.equal(d.phase.phase, 'hold');
    assert.equal(fr.c, 1, `${reg}: the banner is let down all the way`);
    assert.equal(printAlpha(fr.c), 1, `${reg}: the print is fully there`);
    const pn = stillOf(reg, { captions: 'Welcome|Come in' });
    assert.equal(pn.d.mode, 'pennant');
    for (const p of pn.fr.pennants) assert.ok(Math.abs(p.psi) < 0.2, `${reg}: pennant ${p.slot} hangs face-on (psi ${p.psi})`);
    assert.ok(pn.fr.pennants.some(p => p.token), `${reg}: a word is on a flag`);
  }
  const shown = stillOf('warm', { carrier: 'banner', captions: 'First|Second|Third', show: 2 });
  assert.equal(readingNow(shown.d), 'Third', 'the still holds the caption `show` names');
});

test('live time 0 is the entrance, not the still: the warm playlist begins with the cloth drawn up', () => {
  const d = model({ time: 0, seed: 1, register: 'warm', params: { carrier: 'banner' } });
  assert.equal(d.settled, false);
  assert.ok(frameOf(d, posesOf(d, 0)).c < 0.5);
});

test('a forced carrier="pennants" hands a word that fits no flag to the banner, and never overflows a flag', () => {
  const sc = sceneFor(7, 1), caps = s => captionsOf(s);
  const long = rigFor(sc, caps('Supercalifragilisticexpialidocious'), { carrier: 'pennants' });
  assert.equal(long.mode, 'banner');
  assert.equal(long.fellBack, 'pennants');
  assert.equal(model({ register: 'quiet', params: { captions: 'Supercalifragilisticexpialidocious', carrier: 'pennants' } }).fellBack, 'pennants');
  const ok = rigFor(sc, caps('Welcome|Come in'), { carrier: 'pennants' });
  assert.equal(ok.mode, 'pennant');
  assert.equal(ok.fellBack, undefined);
  for (const p of ok.phrases) assert.ok(p.layout.fits, `"${p.text}" sits inside its flag`);
});

test('a legibility floor: type never under 11 CSS px at the scene width; a caption too long for it is shown a few words at a time', () => {
  const long = 'Welcome to the Goa AI Tech Conclave. Sit down, take a cold drink, and let the morning begin slowly, there is no hurry at all today.';
  const phone = floorFor(358), desk = floorFor(1100);
  assert.equal(phone, 50, '358 px wide: 11 CSS px is 50 stage px');
  assert.ok(desk < 20);
  try {
    const lay = (text, floor) => { setMeasure(fakeKit(), { minPx: floor }); return rigFor(sceneFor(7, 1), captionsOf(text), { carrier: 'banner' }); };
    const before = lay(long, 0), at = lay(long, phone);
    assert.equal(before.phrases.length, 1, 'no floor: one caption, one cloth');
    assert.ok(before.phrases[0].layout.size < phone, 'and it is set small to fit');
    assert.ok(at.phrases.length > 1, `the floor makes beats (${at.phrases.length})`);
    for (const ph of at.phrases) {
      assert.ok(ph.layout.size * 358 / W >= 11 - 1e-9, `"${ph.text}" is ${(ph.layout.size * 358 / W).toFixed(1)} CSS px`);
      assert.ok(ph.layout.fits);
      assert.equal(ph.full, long, 'the caption it belongs to is whole for assistive technology');
    }
    assert.equal(at.phrases.map(p => p.text).join(' '), long.replace(/\s+/g, ' '), 'the beats are the caption, in order, with nothing dropped');
    assert.deepEqual(at.plan.map(e => e.cap), at.phrases.map(() => 'c0'));
    // a short caption is untouched by the floor
    assert.equal(lay('Welcome to the feast', phone).phrases.length, 1);
    // pennants: nothing is set under the floor either: a word that cannot hold it goes to the banner
    setMeasure(fakeKit(), { minPx: phone });
    assert.equal(rigFor(sceneFor(7, 1), captionsOf('Welcome|Come in'), {}).mode, 'banner', '"Come in" holds no flag at 50 stage px with these widths');
    assert.equal(rigFor(sceneFor(7, 1), captionsOf('Welcome'), {}).mode, 'pennant', 'a spelled word still does');
  } finally { setMeasure(fakeKit(), { minPx: 0 }); }
});
