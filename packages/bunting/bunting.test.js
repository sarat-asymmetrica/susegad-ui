import test from 'node:test';
import assert from 'node:assert/strict';
import { makeScene, poseOf, tieOn, catenary, makeRig, phaseOf, pennantFrame, bannerFrame, pennantAt, layoutBanner, beatsOf, flagsOfWord, lettersOf, pennantSuits, layoutPennants, pennantTextAt, koelVisit, perchDip, billowOf, shadowOf, SP, SLOTS, PLACES, TIES, bannerGlyphs, pennantGlyphs } from './bunting.js';
import { fakeKit, captionsOf } from './kit.js';

const kit = fakeKit();
const posesAt = (scene, t, still = false) => [poseOf(scene, 0, t, { still }), poseOf(scene, 1, t, { still })];
const arcLen = (cat, n = 400) => { let s = 0, px = cat.ax, py = cat.ay; for (let i = 1; i <= n; i++) { const x = cat.ax + ((cat.bx - cat.ax) * i) / n, y = cat.y(x); s += Math.hypot(x - px, y - py); px = x; py = y; } return s; };

test('catenary: through both ends, exactly the length asked for, hangs below the chord', () => {
  for (const [ax, ay, bx, by, L] of [[0, 0, 900, 0, 930], [100, 480, 1000, 470, 940], [0, 300, 800, 380, 850], [0, 0, 500, 0, 500.2], [0, 0, 500, 200, 600]]) {
    const c = catenary(ax, ay, bx, by, L);
    assert.ok(Math.abs(c.y(ax) - ay) < 1e-6 && Math.abs(c.y(bx) - by) < 1e-6, 'ends');
    assert.ok(Math.abs(arcLen(c) - L) < 0.1, `length ${arcLen(c)} vs ${L}`);
    assert.ok(c.y((ax + bx) / 2) >= (ay + by) / 2 - 1e-6, 'sags');
    const s = 0.37 * L; assert.ok(Math.abs(c.sOf(c.xOf(s)) - s) < 1e-6, 'arc length parameter round-trips');
  }
});

test('catenary: slack makes sag, pulling the ends apart takes it out; a too-short cord is pulled straight', () => {
  const sag = d => catenary(0, 0, d, 0, 930).sag;
  assert.ok(sag(880) > sag(900) && sag(900) > sag(920) && sag(920) > 0);
  const taut = catenary(0, 0, 1000, 0, 950);
  assert.ok(taut.sag < 3, 'inextensible: the chord is the shortest it can be');
  const c = catenary(0, 0, 900, 0, 927); assert.ok(Math.abs(c.sag - Math.sqrt((3 * 900 * 27) / 8)) / c.sag < 0.05);
});

test('tieOn: the point is on the trunk, the edge is half a trunk away', () => {
  const sc = makeScene({ seed: 3 });
  for (const t of [0, 9, 23.4, 61]) {
    const pose = poseOf(sc, 0, t);
    for (const s of [0.3, 0.66, 0.72]) {
      const a = tieOn(pose, PLACES[0], s, +1), b = tieOn(pose, PLACES[0], s, -1);
      assert.ok(Math.abs(Math.hypot(a.ex - a.x, a.ey - a.y) - a.hw) < 1e-9);
      assert.ok(b.ex < a.ex, 'left edge left of right edge');
      assert.ok(a.hw > 2 && a.hw < 30, `half width ${a.hw}`);
      const pts = pose.trunk.map(p => [PLACES[0].x + p[0] * PLACES[0].S, PLACES[0].base + p[1] * PLACES[0].S]);
      const near = Math.min(...pts.map(p => Math.hypot(p[0] - a.x, p[1] - a.y)));
      assert.ok(near < 12, `tie ${near}px from a trunk sample`);
    }
  }
});

test('tieOn: the tie rides the trunk as the palm sways (it moves when the palm does)', () => {
  const sc = makeScene({ seed: 5, wind: 1.4 });
  let lo = Infinity, hi = -Infinity;
  for (let t = 5; t < 90; t += 0.5) { const x = tieOn(poseOf(sc, 0, t), PLACES[0], TIES.cord, 1).ex; lo = Math.min(lo, x); hi = Math.max(hi, x); }
  assert.ok(hi - lo > 3, `the tie travels ${(hi - lo).toFixed(1)}px over 85 s of wind`);
});

test('the cord answers the palms: the span changes the sag, the cord length held fixed', () => {
  const sc = makeScene({ seed: 5, wind: 1.4 }), rig = makeRig(sc, { mode: 'pennant', captions: captionsOf(), measure: kit });
  const sags = [], spans = [];
  for (let t = 5; t < 80; t += 0.7) { const f = pennantFrame(rig, sc, posesAt(sc, t), t, { phase: { ...phaseOf(rig, 20), lull: 0 } }); sags.push(f.cat.sag); spans.push(f.cat.bx - f.cat.ax); }
  const r = (a, b) => { const ma = a.reduce((x, y) => x + y) / a.length, mb = b.reduce((x, y) => x + y) / b.length; let n = 0, da = 0, db = 0; for (let i = 0; i < a.length; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; } return n / Math.sqrt(da * db); };
  assert.ok(r(sags, spans) < -0.9, `sag falls as the span widens (r = ${r(sags, spans).toFixed(2)})`);
  assert.ok(Math.max(...sags) - Math.min(...sags) > 3, `and it moves enough to see: ${(Math.max(...sags) - Math.min(...sags)).toFixed(1)} px`);
});

test('pure: same (scene, t) gives the same frame whatever was asked before', () => {
  const sc = makeScene({ seed: 4 }), rig = makeRig(sc, { mode: 'pennant', captions: captionsOf(), measure: kit });
  const a = pennantFrame(rig, sc, posesAt(sc, 33.3), 33.3);
  for (const t of [1, 80, 12]) pennantFrame(rig, sc, posesAt(sc, t), t);
  const b = pennantFrame(rig, sc, posesAt(sc, 33.3), 33.3);
  assert.deepEqual(a.cord, b.cord); assert.deepEqual(a.pennants.map(p => [p.phi, p.psi, p.A]), b.pennants.map(p => [p.phi, p.psi, p.A]));
  const rb = makeRig(sc, { mode: 'banner', captions: captionsOf(), measure: kit });
  const c = bannerFrame(rb, sc, posesAt(sc, 33.3), 33.3), d = bannerFrame(rb, sc, posesAt(sc, 33.3), 33.3);
  assert.deepEqual(Array.from(c.mesh.Z), Array.from(d.mesh.Z));
});

test('the playlist: lull is 0 in the gap, rises through the unfurl, is 1 for the whole reading, lets go at the leave', () => {
  const sc = makeScene(), rig = makeRig(sc, { mode: 'banner', captions: captionsOf(), measure: kit });
  const e = rig.plan[1];
  assert.equal(phaseOf(rig, e.enterAt - 0.2).lull, 0);
  const mid = phaseOf(rig, (e.enterAt + e.t0) / 2).lull;
  assert.ok(mid > 0 && mid < 1);
  for (let t = e.t0; t < e.t1; t += 0.25) assert.equal(phaseOf(rig, t).lull, 1);
  assert.ok(phaseOf(rig, e.t1 + 1.2).lull < 0.2);
  assert.ok(e.t1 - e.t0 >= 6, 'a proper dwell');
});

test('the lull eases the cloth in the reading region but never freezes it', () => {
  const sc = makeScene({ seed: 5, wind: 1.3 }), rig = makeRig(sc, { mode: 'banner', captions: captionsOf(), measure: kit });
  const spread = lull => {
    let sum = 0, n = 0;
    for (let t = 20; t < 80; t += 0.2) {
      const f = bannerFrame(rig, sc, posesAt(sc, t), t, { phase: { ...phaseOf(rig, rig.plan[0].t0 + 1), lull, phase: 'hold', entry: { ...rig.plan[0], enterAt: -100 } } });
      const mid = f.mesh.Z[10 * 29 + 14] - (f.mesh.Z[10 * 29 + 0] + f.mesh.Z[10 * 29 + 28]) / 2;
      sum += mid * mid; n++;
    }
    return Math.sqrt(sum / n);
  };
  const free = spread(0), held = spread(1);
  assert.ok(held < 0.75 * free, `held ${held.toFixed(1)} vs free ${free.toFixed(1)}`);
  assert.ok(held > 0.1 * free, 'but it is not frozen');
});

test('pennants lie flat between phrases and the word changes only then', () => {
  const sc = makeScene({ seed: 6 }), rig = makeRig(sc, { mode: 'pennant', captions: captionsOf(), measure: kit });
  const e = rig.plan[1];
  const seen = new Map();
  for (let t = e.t1 - 0.5; t < e.leaveEnd + 2.6; t += 0.05) {
    const f = pennantFrame(rig, sc, posesAt(sc, t), t);
    for (const p of f.pennants) {
      const prev = seen.get(p.slot);
      if (prev && prev.phraseIndex !== p.phraseIndex) assert.ok(Math.abs(p.psiEv) > 1.3 && Math.abs(prev.psiEv) > 1.3, `slot ${p.slot} changed its word at psi ${prev.psiEv.toFixed(2)}`);
      seen.set(p.slot, p);
    }
  }
  assert.ok([...seen.values()].every(p => p.phraseIndex === 2));
});

test('text in UV: banner lines sit inside the cloth, glyph boxes are ordered and inside', () => {
  for (const c of captionsOf('en', 'short').concat(captionsOf('en', 'full'))) {
    const lay = layoutBanner(kit, c.text, { w: 740, h: 176, sizes: [50, 46, 42, 38, 34, 30, 26, 22] });
    assert.ok(lay.lines.length >= 1);
    for (const g of lay.glyphs) assert.ok(g.x0 >= 0 && g.x1 <= 740 && g.y0 >= 0 && g.y1 <= 176, `${c.text}: ${g.ch} ${g.x0},${g.y0}`);
    for (const l of lay.lines) for (let i = 1; i < l.glyphs.length; i++) assert.ok(l.glyphs[i].x0 >= l.glyphs[i - 1].x0);
  }
});

test('pennants carry whole words or single letters, never a broken word; a caption is cut into beats of at most seven', () => {
  assert.deepEqual(flagsOfWord('ten,'), ['ten,']);
  assert.deepEqual(flagsOfWord('Registration'), ['Registration'], 'no syllable splits');
  assert.deepEqual(beatsOf('Welcome')[0].words[0].flags, ['W', 'e', 'l', 'c', 'o', 'm', 'e'], 'one short word is spelled, a letter to a flag');
  assert.ok(beatsOf('Welcome')[0].spelled && !beatsOf('Welcome to Goa')[0].spelled);
  assert.deepEqual(lettersOf('येवकार.'), ['ये', 'व', 'का', 'र.'], 'Devanagari: a letter with its vowel sign is one unit');
  assert.ok(lettersOf('कॉन्क्लेव्हांत').every(u => !u.startsWith('्')), 'no unit starts with a virama (a broken conjunct)');
  for (const lang of ['en', 'kok', 'rom']) for (const c of captionsOf(lang, 'short').concat(captionsOf(lang, 'full'))) {
    const beats = beatsOf(c.text);
    assert.equal(beats.map(b => b.text).join(' '), c.text.trim().replace(/\s+/g, ' '), 'the beats say the whole caption, in order');
    for (const b of beats) {
      const n = b.words.reduce((a, w) => a + w.flags.length, 0); assert.ok(n >= 1 && n <= SLOTS, `${lang} "${b.text}": ${n} pennants`);
      if (!b.spelled) for (const w of b.words) assert.deepEqual(w.flags, [w.w], 'a whole word to a flag');
    }
  }
  for (const c of captionsOf('en', 'short')) {
    const lay = layoutPennants(kit, beatsOf(c.text)[0], { slotW: 109, slotH: 122 });
    assert.ok(lay.size >= 11, `${c.text}: ${lay.size}px`);
    for (const t of lay.tokens) assert.ok(t.glyphs.every(g => g.x0 >= 0 && g.x1 <= 109 + 1e-9), c.text);
  }
  assert.ok(pennantSuits('Welcome', { width: kit.width, slotW: 109 }) && pennantSuits('Hello all', { width: kit.width, slotW: 109 }));
  assert.ok(!pennantSuits('First session at ten, in the hall by the water.', { width: kit.width, slotW: 109 }), 'a long sentence goes to the banner');
});

test('banner: a long caption gets a taller cloth, not smaller type', () => {
  const sizes = [62, 58, 54, 50, 46, 42, 38, 34, 30];
  const short = layoutBanner(kit, 'Welcome', { w: 732, h: 176, hMax: 264, sizes }), long = layoutBanner(kit, 'First session at ten, in the hall by the water.', { w: 732, h: 176, hMax: 264, sizes });
  const flat = layoutBanner(kit, 'First session at ten, in the hall by the water.', { w: 732, h: 176, sizes });
  assert.ok(long.size > flat.size, `taller ${long.size} vs fixed ${flat.size}`);
  assert.ok(long.h > 176 && long.h <= 264 && short.h === 176, `heights ${short.h}, ${long.h}`);
  for (const g of long.glyphs) assert.ok(g.y1 <= long.h && g.x1 <= 732);
});

test('banner: the cloth keeps its width when the palms lean together (the ropes go slack, not the cloth)', () => {
  const sc = makeScene({ seed: 11, wind: 1.3 }), rb = makeRig(sc, { mode: 'banner', captions: captionsOf(), measure: kit });
  let low = 9;
  for (let t = 20; t < 100; t += 0.5) {
    const f = bannerFrame(rb, sc, posesAt(sc, t), t, { phase: { phase: 'hold', index: 0, next: 0, lull: 0, u: 0.5, cycle: 0, entry: { ...rb.plan[0], enterAt: t - 50, t0: t - 40, t1: t + 50 } } });
    const { cols, rows, X, Y } = f.mesh, N1 = cols + 1;
    low = Math.min(low, Math.hypot(X[cols] - X[0], Y[cols] - Y[0]) / rb.banner.w, Math.hypot(X[rows * N1 + cols] - X[rows * N1], Y[rows * N1 + cols] - Y[rows * N1]) / rb.banner.w);
  }
  assert.ok(low >= 0.97, `narrowest ${low.toFixed(3)} of the cloth's width`);
});

test('still: the cloth is printed as laid (scale 1, no shear)', () => {
  const sc = makeScene(), rb = makeRig(sc, { mode: 'banner', captions: captionsOf(), measure: kit });
  const f = bannerFrame(rb, sc, posesAt(sc, 0, true), 0, { still: true });
  const J = bannerGlyphs(rb, f);
  assert.ok(J.length > 20);
  const worst = Math.min(...J.map(j => j.smin)), best = Math.max(...J.map(j => j.smax));
  assert.ok(worst > 0.9 && best < 1.1, `rest scale ${worst.toFixed(3)}..${best.toFixed(3)}`);
  assert.ok(J.every(j => Math.abs(j.tilt) < 0.12), 'baseline within 7 degrees at rest');
  const rp = makeRig(sc, { mode: 'pennant', captions: captionsOf(), measure: kit });
  const g = pennantGlyphs(rp, pennantFrame(rp, sc, posesAt(sc, 0, true), 0, { still: true }));
  assert.ok(g.length > 15 && Math.min(...g.map(j => j.smin)) > 0.85);
});

test('legibility while a phrase is read: the printed words keep their size and shape (banner)', () => {
  let worstScale = 9, worstCond = 0, worstTilt = 0, n = 0;
  for (const seed of [3, 7, 11]) {
    const sc = makeScene({ seed, wind: 1.3 }), rb = makeRig(sc, { mode: 'banner', captions: captionsOf(), measure: kit });
    rb.plan.forEach(e => {
      for (let t = e.t0 + 0.2; t < e.t1; t += 0.4) {
        const f = bannerFrame(rb, sc, posesAt(sc, t + 40), t + 40, { phase: phaseOf(rb, t) });
        for (const j of bannerGlyphs(rb, f)) { worstScale = Math.min(worstScale, j.smin); worstCond = Math.max(worstCond, j.cond); worstTilt = Math.max(worstTilt, Math.abs(j.tilt)); n++; }
      }
    });
  }
  assert.ok(n > 1000);
  assert.ok(worstScale > 0.7, `min scale ${worstScale.toFixed(3)}`);
  assert.ok(worstCond < 1.5, `max cond ${worstCond.toFixed(3)}`);
  assert.ok(worstTilt < 0.35, `max tilt ${worstTilt.toFixed(3)} rad`);
});

test('pennantAt maps the cloth the way the glyph patch expects (a to the right, b down)', () => {
  const sc = makeScene(), rp = makeRig(sc, { mode: 'pennant', captions: captionsOf(), measure: kit });
  const f = pennantFrame(rp, sc, posesAt(sc, 0, true), 0, { still: true });
  const p = f.pennants[2], a = pennantAt(p, 0.2, 0.1), b = pennantAt(p, 0.8, 0.1), c = pennantAt(p, 0.5, 0.6);
  assert.ok(b[0] > a[0] && c[1] > a[1] + 20);
});

test('koel: a rare visit, only inside a reading, never while a phrase changes; the cord dips under her weight and springs back', () => {
  const sc = makeScene({ seed: 7 }), rig = makeRig(sc, { mode: 'pennant', captions: captionsOf(), measure: kit });
  const per = rig.plan.at(-1).leaveEnd + 0.5;
  let visits = 0, last = null, inAir = 0, total = 0;
  for (let t = 0; t < per * 8; t += 0.05) {
    total++;
    const v = koelVisit(rig, t);
    if (!v) { last = null; continue; }
    inAir++;
    const e = rig.plan.find(p => t >= p.t0 + Math.floor(t / per) * per - 1e-9 && t <= p.t1 + Math.floor(t / per) * per + 1e-9);
    assert.ok(e, `koel at ${t.toFixed(2)} s is inside a reading`);
    if (!last || last.tIn !== v.tIn) visits++;
    last = v;
  }
  assert.ok(visits >= 1 && visits <= 8, `${visits} visits in 8 cycles`);
  assert.ok(inAir / total < 0.12, `she is about for ${(100 * inAir / total).toFixed(1)} per cent of the time`);
  // the point load: dip under her follows F L xi (1 - xi) / T, so a slacker cord (smaller tension) dips more
  const v = { xi: 0.5, xi2: 0.5, on: 1, shift: 99, off: 99 };
  const slack = perchDip(v, 4, 800, 900)(0.5), taut = perchDip(v, 4, 3000, 900)(0.5);
  assert.ok(slack > taut && taut > 0, `slack ${slack.toFixed(1)} taut ${taut.toFixed(1)}`);
  // it settles to the static dip while she sits, and after she leaves it springs back past rest and comes to rest
  const w = { xi: 0.5, xi2: 0.5, on: 1, shift: 99, off: 6 };
  const d = t => perchDip(w, t, 1500, 900)?.(0.5) ?? 0;
  assert.ok(Math.abs(d(5.9) - d(5.5)) < 0.15 * d(5.9), 'steady while she sits');
  let minAfter = 0; for (let t = 6; t < 8; t += 0.02) minAfter = Math.min(minAfter, d(t));
  assert.ok(minAfter < -0.5, `it springs back past rest (${minAfter.toFixed(2)} px)`);
  assert.ok(Math.abs(d(12)) < 0.3, 'and settles');
});

test('pennant words read level: the turn within the cloth takes the tilt out, within what the cloth allows', () => {
  const sc = makeScene({ seed: 3, wind: 1.4 }), rp = makeRig(sc, { mode: 'pennant', captions: captionsOf(), measure: kit });
  let worst = 0, n = 0;
  for (const e of rp.plan) for (let t = e.t0 + 0.3; t < e.t1; t += 0.5) {
    const tt = t + 3 * (rp.plan.at(-1).leaveEnd + 0.5);
    const f = pennantFrame(rp, sc, posesAt(sc, tt), tt, { phase: phaseOf(rp, tt) });
    for (const p of f.pennants) if (p.token) { assert.ok(Math.abs(p.level) <= 0.46 + 1e-9); for (const j of pennantGlyphs(rp, { pennants: [p] })) { worst = Math.max(worst, Math.abs(j.tilt)); n++; } }
  }
  assert.ok(n > 500 && worst < 15 * Math.PI / 180, `worst baseline tilt ${(worst * 180 / Math.PI).toFixed(1)} deg over ${n} glyphs`);
});

test('billow: the cloth breathes in a gust and settles for reading (banner)', () => {
  const sc = makeScene({ seed: 5, wind: 1 }), rb = makeRig(sc, { mode: 'banner', captions: captionsOf(), measure: kit });
  const at = (t, lull) => billowOf(bannerFrame(rb, sc, posesAt(sc, t), t, { phase: { ...phaseOf(rb, 0), phase: 'hold', lull, entry: { ...rb.plan[0], enterAt: t - 50, t1: t + 50 } } }));
  let free = 0, held = 0, n = 0;
  for (let t = 20; t < 140; t += 0.5) { free += at(t, 0); held += at(t, 1); n++; }
  assert.ok(free / held > 3, `free ${(free / n).toFixed(1)} px, held ${(held / n).toFixed(1)} px`);
});

test('sea-sweep: during leave/gap the banner sweeps into -z while keeping physical arc length H0 and tapering in screen space', () => {
  const sc = makeScene({ seed: 5, wind: 1 }), rb = makeRig(sc, { mode: 'banner', captions: captionsOf(), measure: kit });
  const e = rb.plan[0];
  for (const t of [e.t1 + 0.85 * (e.leaveEnd - e.t1), e.leaveEnd + 0.2]) {
    const f = bannerFrame(rb, sc, posesAt(sc, t), t);
    assert.ok(f.blow > 0.5, `blow ${f.blow.toFixed(2)} > 0.5 at t=${t.toFixed(2)}`);
    const { cols, rows, X, Y, Z, rawX, rawY, h: H0 } = f.mesh, N1 = cols + 1;
    let botZ = 0;
    for (let i = 0; i <= cols; i++) botZ += Z[rows * N1 + i] / N1;
    assert.ok(botZ < -0.5 * H0, `lower edge sweeps into -z (mean Z ${botZ.toFixed(1)} vs -H0/2 ${(-0.5 * H0).toFixed(1)})`);
    for (const i of [0, cols >> 1, cols]) {
      let arc = 0;
      for (let j = 1; j <= rows; j++) {
        const a = (j - 1) * N1 + i, b = j * N1 + i;
        arc += Math.hypot(rawX[b] - rawX[a], rawY[b] - rawY[a], Z[b] - Z[a]);
      }
      assert.ok(arc >= 0.96 * H0 && arc <= 1.25 * H0, `col ${i} pre-perspective arc ${arc.toFixed(1)} preserves H0 ${H0}`);
    }
    const topW = Math.hypot(X[cols] - X[0], Y[cols] + SP * Z[cols] - Y[0] - SP * Z[0]);
    const botW = Math.hypot(X[rows * N1 + cols] - X[rows * N1], Y[rows * N1 + cols] + SP * Z[rows * N1 + cols] - Y[rows * N1] - SP * Z[rows * N1]);
    assert.ok(topW > botW * 1.05, `screen-space perspective taper: top ${topW.toFixed(1)} > bot ${botW.toFixed(1)}`);
  }
});

test('sea-sweep: during reading hold dwell, blow decays to ~0 so the banner hangs cleanly legible', () => {
  const sc = makeScene({ seed: 5, wind: 1.2 }), rb = makeRig(sc, { mode: 'banner', captions: captionsOf(), measure: kit });
  for (const e of rb.plan) {
    const mid = (e.t0 + e.t1) / 2;
    const f0 = bannerFrame(rb, sc, posesAt(sc, e.t0), e.t0);
    const fm = bannerFrame(rb, sc, posesAt(sc, mid), mid);
    assert.ok(f0.blow < 0.01, `at hold start t0, blow=${f0.blow.toFixed(4)} < 0.01`);
    assert.ok(fm.blow < 1e-4, `at mid hold, blow=${fm.blow.toExponential(2)} ~ 0`);
    assert.ok(fm.c > 0.999, `cloth stays ungathered (c=${fm.c.toFixed(4)})`);
  }
});

test('shadowOf: finite, coherent ground polygons at rest and mid-sea-sweep without perspective shrinkage', () => {
  const sc = makeScene({ seed: 5, wind: 1 }), rb = makeRig(sc, { mode: 'banner', captions: captionsOf(), measure: kit });
  const restFr = bannerFrame(rb, sc, posesAt(sc, 0, true), 0, { still: true });
  const sweepT = rb.plan[0].leaveEnd + 0.2;
  const sweepFr = bannerFrame(rb, sc, posesAt(sc, sweepT), sweepT);
  assert.equal(restFr.blow, 0);
  assert.ok(sweepFr.blow > 0.5);
  const stats = fr => {
    const sh = shadowOf(fr);
    assert.equal(sh.ground.length, 1);
    const poly = sh.ground[0];
    assert.ok(poly.length >= 4);
    let area2 = 0, minX = Infinity, maxX = -Infinity, sumY = 0;
    for (let i = 0; i < poly.length; i++) {
      const [x, y] = poly[i], [nx, ny] = poly[(i + 1) % poly.length];
      assert.ok(Number.isFinite(x) && Number.isFinite(y), 'finite ground point');
      area2 += x * ny - nx * y;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); sumY += y;
    }
    assert.ok(sh.trunk && Number.isFinite(sh.trunk.s0) && Number.isFinite(sh.trunk.s1) && Number.isFinite(sh.trunk.reach));
    return { area: Math.abs(area2) / 2, spanX: maxX - minX, meanY: sumY / poly.length };
  };
  const r = stats(restFr), sw = stats(sweepFr);
  assert.ok(r.area > 5000 && sw.area > 1000, `coherent shadow areas: rest ${r.area.toFixed(0)}, sweep ${sw.area.toFixed(0)}`);
  assert.ok(sw.spanX > 0.9 * rb.banner.w, `pre-perspective shadow keeps full span (${sw.spanX.toFixed(1)} vs W0 ${rb.banner.w.toFixed(1)})`);
  assert.ok(sw.meanY < r.meanY, `sea-sweep shadow shifts back toward the sea (${sw.meanY.toFixed(1)} < ${r.meanY.toFixed(1)})`);
});
