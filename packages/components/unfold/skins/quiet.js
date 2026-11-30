// Quiet skin for <sg-unfold>: crisp flat chapter deck, zero WebGL, zero motion.
export function mount(host) {
  host.removeAttribute('data-live3d');
  return {
    update() {},
    restyle() { host.syncPosters?.(); },
    destroy() {},
  };
}
