// Warm: the mark is drawn once, slowly, the way a pen would, at the ink easing. At most 1.2 s, then it stays.
export const PROFILE = { total: 1100, easing: 'cubic-bezier(0.45, 0.05, 0.25, 1)' };
export function mount(host) {
  return { update() { host.reveal(PROFILE); }, destroy() {} };
}
