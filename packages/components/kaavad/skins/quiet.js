export default {
  mount(host) {
    return {
      update() { host.syncView?.(); },
      restyle() { host.syncView?.(); },
      destroy() {},
    };
  },
};
