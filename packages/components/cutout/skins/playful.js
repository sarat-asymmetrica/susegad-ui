// Playful skin for <sg-cutout>: lively springy tilt (+/- 9 deg) with dynamic cast shadow shift.
export default {
  mount(host, ctx) {
    host.sync?.();
    if (ctx.motion === 'still' || ctx.register === 'quiet') {
      return {
        update() { host.sync?.(); },
        restyle() { host.sync?.(); },
        destroy() {},
      };
    }

    const stage = host.stageEl;
    if (!stage) {
      return {
        update() { host.sync?.(); },
        restyle() { host.sync?.(); },
        destroy() {},
      };
    }

    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let vx = 0;
    let vy = 0;
    let raf = 0;
    let lastTs = 0;
    let destroyed = false;

    const stiffness = 260;
    const damping = 21;

    const step = now => {
      raf = 0;
      if (destroyed) return;
      if (ctx.motion === 'still' || ctx.register === 'quiet' || host.folded) {
        curX = 0;
        curY = 0;
        vx = 0;
        vy = 0;
        targetX = 0;
        targetY = 0;
        host.setTilt(0, 0);
        return;
      }

      const dt = Math.min(0.1, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        vx += (stiffness * (targetX - curX) - damping * vx) * h;
        vy += (stiffness * (targetY - curY) - damping * vy) * h;
        curX += vx * h;
        curY += vy * h;
      }

      const settled =
        Math.abs(targetX - curX) < 0.02 &&
        Math.abs(targetY - curY) < 0.02 &&
        Math.abs(vx) < 0.08 &&
        Math.abs(vy) < 0.08;

      if (settled) {
        curX = targetX;
        curY = targetY;
        vx = 0;
        vy = 0;
        host.setTilt(curX, curY);
        return;
      }

      host.setTilt(curX, curY, { immediate: true });
      raf = requestAnimationFrame(step);
    };

    const kick = () => {
      if (!raf && !destroyed) {
        lastTs = performance.now();
        raf = requestAnimationFrame(step);
      }
    };

    const onMove = e => {
      if (host.folded || ctx.motion === 'still') return;
      const r = stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const nx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
      targetX = -ny * 7.5;
      targetY = nx * 9;
      kick();
    };

    const onLeave = () => {
      targetX = 0;
      targetY = 0;
      kick();
    };

    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerleave', onLeave);

    return {
      update() { host.sync?.(); },
      restyle() { host.sync?.(); },
      destroy() {
        destroyed = true;
        if (raf) cancelAnimationFrame(raf);
        stage.removeEventListener('pointermove', onMove);
        stage.removeEventListener('pointerleave', onLeave);
        host.setTilt(0, 0);
      },
    };
  },
};
