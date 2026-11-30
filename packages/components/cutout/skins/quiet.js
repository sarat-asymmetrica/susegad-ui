// Quiet skin for <sg-cutout>: calm editorial flat mode with no tilt or pop-up flap.
export default {
  mount(host) {
    host.setTilt?.(0, 0);
    host.sync?.();
    return {
      update() { host.sync?.(); },
      restyle() { host.sync?.(); },
      destroy() {},
    };
  },
};
