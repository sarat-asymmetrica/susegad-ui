import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RIGHT_ANGLE,
  pageAngles,
  focusAngle,
  floorApex,
  spreadOpenness,
  tabLift,
  washReveal,
  bookState,
  physicalOf,
  logicalOf,
} from './fold.core.js';
import { kaavadState } from './hinge.core.js';
import { leporelloState } from './pleat.core.js';
import { rollerRadius, pataState } from './roller.core.js';
import { PAPER_SPRING, resolvePaperSpring, stepSpring, flickTarget } from './spring.core.js';

// ── fold.core.js (carousel pop-up book kinematics) ──────────────────────────

test('fold.core: focused spread always opens to 90 degrees and total span stays within 180 degrees', () => {
  for (const count of [2, 3, 4, 6]) {
    for (let f = 0; f < count; f++) {
      const phi = pageAngles(f, 1, count);
      assert.equal(phi.length, count + 1);
      assert.equal(phi[0], 0);
      assert.ok(Math.abs(phi[count] - Math.PI) < 1e-6, `total span should be pi for count=${count}`);
      const spanFocused = phi[f + 1] - phi[f];
      assert.ok(Math.abs(spanFocused - RIGHT_ANGLE) < 1e-4, `focused spread ${f}/${count} should be 90 deg, got ${spanFocused}`);
      // Monotonically increasing angles
      for (let i = 1; i < phi.length; i++) assert.ok(phi[i] > phi[i - 1]);
    }
  }
});

test('fold.core: shut book (open=0) collapses all pages to 0', () => {
  const phi = pageAngles(1, 0, 4);
  assert.deepEqual(phi, [0, 0, 0, 0, 0]);
});

test('fold.core: diagonal creased floor lies flat at 90 deg and rises to height L when shut', () => {
  const L = 1.5;
  const flat = floorApex(0, RIGHT_ANGLE, L);
  assert.ok(Math.abs(flat[1]) < 1e-6, `floor apex y at 90 deg should be 0, got ${flat[1]}`);
  const distFlat = Math.hypot(flat[0], flat[2]);
  assert.ok(Math.abs(distFlat - L * Math.SQRT2) < 1e-6, 'flat floor diagonal equals L*sqrt(2)');

  const shut = floorApex(0, 0, L);
  assert.ok(Math.abs(shut[1] - L) < 1e-6, `shut floor apex y should equal L (${L}), got ${shut[1]}`);
  // Distance from wall edge endpoints (L*dirA, L*dirB) stays exactly L at every intermediate angle
  for (const deg of [10, 30, 45, 60, 75, 90]) {
    const a = 0.2;
    const b = a + (deg * Math.PI) / 180;
    const [px, py, pz] = floorApex(a, b, L);
    const da = Math.hypot(px - L * Math.cos(a), py, pz - L * Math.sin(a));
    const db = Math.hypot(px - L * Math.cos(b), py, pz - L * Math.sin(b));
    assert.ok(Math.abs(da - L) < 1e-5, `distance to wall A stays L at ${deg} deg`);
    assert.ok(Math.abs(db - L) < 1e-5, `distance to wall B stays L at ${deg} deg`);
  }
});

test('fold.core: bookState maps logical/physical spreads, wakes only focused spread, and lifts tabs past 72%', () => {
  assert.equal(logicalOf(physicalOf(2, 4), 4), 2);
  const st = bookState({ focus: 1, open: 1, count: 4 });
  assert.equal(st.spreads.length, 4);
  assert.equal(st.spreads[1].active, true);
  assert.ok(st.spreads[1].reveal > 0.99);
  assert.ok(st.spreads[1].tabLift > 0.99);
  assert.equal(st.spreads[3].active, false);
  assert.equal(st.spreads[3].tabLift, 0);
  assert.equal(tabLift(0.5), 0);
  assert.equal(tabLift(1), 1);
  assert.equal(washReveal(0.2), 0);
  assert.equal(washReveal(1), 1);
  assert.ok(Number.isFinite(focusAngle(st.phi, 1.5)));
  assert.equal(spreadOpenness(st.phi, st.spreads[1].physical), 1);
});

// ── hinge.core.js (Kaavad nested-door cabinet kinematics) ───────────────────

test('hinge.core: doors open sequentially from outer shutters to central sanctum', () => {
  const closed = kaavadState({ layers: 2, progress: 0 });
  assert.equal(closed.pairs[0].open, 0);
  assert.equal(closed.pairs[1].open, 0);
  assert.equal(closed.sanctum.active, false);

  const mid = kaavadState({ layers: 2, progress: 1 });
  assert.equal(mid.pairs[0].open, 1);
  assert.equal(mid.pairs[1].open, 0);
  assert.equal(mid.pairs[0].leftDeg, -148);
  assert.equal(mid.pairs[0].rightDeg, 148);

  const open = kaavadState({ layers: 2, progress: 2 });
  assert.equal(open.pairs[1].open, 1);
  assert.equal(open.sanctum.active, true);
  assert.equal(open.sanctum.reveal, 1);
});

// ── pleat.core.js (Leporello concertina map kinematics) ─────────────────────

test('pleat.core: concertina alternates mountain/valley angles and expands width monotonically', () => {
  const tucked = leporelloState({ panels: 4, open: 0, panelW: 250 });
  const half = leporelloState({ panels: 4, open: 0.5, panelW: 250 });
  const flat = leporelloState({ panels: 4, open: 1, panelW: 250 });

  assert.ok(tucked.totalWidth < half.totalWidth);
  assert.ok(half.totalWidth < flat.totalWidth);
  assert.ok(Math.abs(flat.totalWidth - 1000) < 1e-5);
  assert.equal(tucked.items[0].fold, 'mountain');
  assert.equal(tucked.items[1].fold, 'valley');
  assert.ok(tucked.items[0].angleDeg > 0 && tucked.items[1].angleDeg < 0);
  assert.equal(flat.items[0].angleDeg, 0);
  assert.equal(flat.items[3].u1, 1);
});

// ── roller.core.js (Pata painted scroll kinematics) ─────────────────────────

test('roller.core: paper conservation transfers radius from right roller to left roller', () => {
  const start = pataState({ progress: 0, length: 3000, viewport: 1000, landmarks: [{ id: 'a', at: 0.1 }, { id: 'b', at: 0.9 }] });
  const end = pataState({ progress: 1, length: 3000, viewport: 1000, landmarks: [{ id: 'a', at: 0.1 }, { id: 'b', at: 0.9 }] });

  assert.ok(start.rightRoller.radius > start.leftRoller.radius);
  assert.ok(end.leftRoller.radius > end.rightRoller.radius);
  assert.ok(Math.abs(start.rightRoller.radius - end.leftRoller.radius) < 1e-6);
  assert.ok(rollerRadius(500) > rollerRadius(100));
  assert.equal(start.landmarks[0].active, true);
  assert.equal(end.landmarks[1].active, true);
});

// ── spring.core.js (tactile spring-damper & flick momentum kinematics) ───────

test('spring.core: quiet preset snaps instantly with zero velocity or bounce', () => {
  const res = stepSpring({ value: 0.1, velocity: 4.5 }, 1, 1 / 60, PAPER_SPRING.quiet);
  assert.deepEqual(res, { value: 1, velocity: 0, settled: true });
  assert.equal(resolvePaperSpring('warm', true).instant, true);
  assert.equal(resolvePaperSpring('quiet', false).instant, true);
});

test('spring.core: warm preset is deterministic, critically damped, and converges without overshoot', () => {
  let a = { value: 0, velocity: 0 };
  let b = { value: 0, velocity: 0 };
  for (let i = 0; i < 60; i++) {
    a = stepSpring(a, 1, 1 / 60, PAPER_SPRING.warm);
    b = stepSpring(b, 1, 1 / 60, PAPER_SPRING.warm);
    assert.equal(a.value, b.value);
    assert.equal(a.velocity, b.velocity);
    assert.ok(a.value >= 0 && a.value <= 1.0001, `warm should not overshoot: ${a.value}`);
  }
  assert.equal(a.settled, true);
  assert.equal(a.value, 1);
  assert.equal(a.velocity, 0);
});

test('spring.core: playful preset exhibits gentle overshoot and settles cleanly', () => {
  let s = { value: 0, velocity: 0 };
  let peak = 0;
  for (let i = 0; i < 90; i++) {
    s = stepSpring(s, 1, 1 / 60, PAPER_SPRING.playful);
    if (s.value > peak) peak = s.value;
  }
  assert.ok(peak > 1.02 && peak < 1.15, `playful should gently overshoot, got peak=${peak}`);
  assert.equal(s.settled, true);
  assert.equal(s.value, 1);
  assert.equal(s.velocity, 0);
});

test('spring.core: sub-stepping keeps large dt steps stable and matches finer steps closely', () => {
  let coarse = { value: 0, velocity: 0 };
  let fine = { value: 0, velocity: 0 };
  for (let i = 0; i < 10; i++) coarse = stepSpring(coarse, 1, 1 / 20, PAPER_SPRING.warm);
  for (let i = 0; i < 30; i++) fine = stepSpring(fine, 1, 1 / 60, PAPER_SPRING.warm);
  assert.ok(Math.abs(coarse.value - fine.value) < 0.015, `sub-stepping divergence too large: ${coarse.value} vs ${fine.value}`);
});

test('spring.core: flickTarget coasts with friction, clamps bounds, and snaps to detents with bias', () => {
  // Continuous coasting & min/max clamping
  const coast = flickTarget(0.2, 2.2, { friction: 5.5, min: 0, max: 1 });
  assert.ok(Math.abs(coast - 0.6) < 1e-6);
  assert.equal(flickTarget(0.8, 5, { friction: 4, min: 0, max: 1 }), 1);
  assert.equal(flickTarget(0.2, -5, { friction: 4, min: 0, max: 1 }), 0);

  // Detent snapping with directional bias
  const detents = [0, 1, 2, 3];
  // Moderate forward flick carries across biased threshold (~0.3775) to spread 1
  assert.equal(flickTarget(0, 2.2, { friction: 5.5, min: 0, max: 3, detents, detentBias: 0.35 }), 1);
  // Zero bias uses pure nearest midpoint
  assert.equal(flickTarget(0, 2.2, { friction: 5.5, min: 0, max: 3, detents, detentBias: 0 }), 0);
  // Reverse flick from spread 2 settles onto spread 1
  assert.equal(flickTarget(2, -2.5, { friction: 5.5, min: 0, max: 3, detents, detentBias: 0.35 }), 1);
  // Stationary value snaps to nearest detent
  assert.equal(flickTarget(1.2, 0, { friction: 5.5, min: 0, max: 3, detents }), 1);
});
